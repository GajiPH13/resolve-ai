import { createHash } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Queue } from 'bullmq';
import OpenAI from 'openai';
import { environment } from '../runtime.js';
import type { OrganizationContext } from '../organizations/organization.repository.js';
import { KnowledgeRepository, type KnowledgeJob } from './knowledge.repository.js';
import type { RetrievalInput, UploadMetadata } from './knowledge.schemas.js';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const redisConnection = (value: string) => {
  const url = new URL(value);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password || undefined,
    db: url.pathname.length > 1 ? Number(url.pathname.slice(1)) : 0,
    ...(url.protocol === 'rediss:' ? { tls: {} } : {}),
  };
};

export const validateKnowledgeFile = (
  file: Express.Multer.File | undefined,
): Express.Multer.File => {
  if (!file) throw new BadRequestException({ title: 'A file is required', status: 400 });
  if (file.size < 1 || file.size > MAX_FILE_BYTES)
    throw new BadRequestException({ title: 'File must be between 1 byte and 10 MB', status: 400 });
  if (
    file.originalname.includes('/') ||
    file.originalname.includes('\\') ||
    Array.from(file.originalname).some((character) => character.charCodeAt(0) < 32) ||
    file.originalname === '.' ||
    file.originalname === '..'
  )
    throw new BadRequestException({ title: 'Unsafe filename', status: 400 });
  if (file.mimetype === 'application/pdf') {
    if (file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-')
      throw new BadRequestException({ title: 'File content does not match PDF type', status: 400 });
    const sample = file.buffer.toString('latin1');
    if (/\/(JavaScript|JS|OpenAction|Launch)\b/i.test(sample))
      throw new BadRequestException({ title: 'Active PDF content is not accepted', status: 400 });
  } else if (file.mimetype === 'text/plain') {
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(file.buffer);
    } catch {
      throw new BadRequestException({ title: 'Text files must be valid UTF-8', status: 400 });
    }
  } else
    throw new BadRequestException({
      title: 'Only PDF and UTF-8 text files are accepted',
      status: 400,
    });
  return file;
};

@Injectable()
export class KnowledgeService {
  private readonly queue = new Queue<KnowledgeJob>(environment.KNOWLEDGE_QUEUE_NAME, {
    connection: redisConnection(environment.REDIS_URL),
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1_000 },
      removeOnComplete: true,
      removeOnFail: 500,
    },
  });
  private readonly openai = environment.OPENAI_API_KEY
    ? new OpenAI({ apiKey: environment.OPENAI_API_KEY })
    : null;
  constructor(private readonly repository: KnowledgeRepository) {}
  private async enqueue(job: KnowledgeJob) {
    const jobId = `${job.organizationId}-${job.versionId}`;
    const existing = await this.queue.getJob(jobId);
    if (existing) {
      const state = await existing.getState();
      if (state !== 'failed' && state !== 'completed') return;
      await existing.remove();
    }
    await this.queue.add('extract-and-embed', job, { jobId });
  }
  async upload(
    context: OrganizationContext,
    metadata: UploadMetadata,
    candidate: Express.Multer.File | undefined,
  ) {
    const file = validateKnowledgeFile(candidate);
    const result = await this.repository.create(
      context,
      metadata,
      file,
      createHash('sha256').update(file.buffer).digest('hex'),
    );
    await this.enqueue(result.job);
    await this.repository.recordAudit(
      context,
      'knowledge.document_uploaded',
      `knowledge-document:${result.document.id}`,
      { version: String(result.document.currentVersion) },
    );
    return result.document;
  }
  list(context: OrganizationContext) {
    return this.repository.list(context);
  }
  async listVersions(context: OrganizationContext, documentId: string) {
    const versions = await this.repository.listVersions(context, documentId);
    if (!versions) throw new NotFoundException();
    return versions;
  }
  async replace(
    context: OrganizationContext,
    documentId: string,
    metadata: UploadMetadata,
    candidate: Express.Multer.File | undefined,
  ) {
    const file = validateKnowledgeFile(candidate);
    const result = await this.repository.createVersion(
      context,
      documentId,
      metadata,
      file,
      createHash('sha256').update(file.buffer).digest('hex'),
    );
    if (!result) throw new NotFoundException();
    await this.enqueue(result.job);
    await this.repository.recordAudit(
      context,
      'knowledge.document_replaced',
      `knowledge-document:${result.document.id}`,
      { version: String(result.document.currentVersion) },
    );
    return result.document;
  }
  async reprocess(context: OrganizationContext, documentId: string) {
    const job = await this.repository.currentJob(context, documentId);
    if (!job) throw new NotFoundException();
    await this.enqueue(job);
    await this.repository.recordAudit(
      context,
      'knowledge.document_reprocessing_requested',
      `knowledge-document:${documentId}`,
    );
    return { status: 'queued' };
  }
  async setActive(context: OrganizationContext, documentId: string, active: boolean) {
    const result = await this.repository.setActive(context, documentId, active);
    if (!result) throw new NotFoundException();
    await this.repository.recordAudit(
      context,
      active ? 'knowledge.document_activated' : 'knowledge.document_deactivated',
      `knowledge-document:${documentId}`,
    );
    return result;
  }
  async remove(context: OrganizationContext, documentId: string) {
    if (!(await this.repository.remove(context, documentId))) throw new NotFoundException();
    await this.repository.recordAudit(
      context,
      'knowledge.document_deleted',
      `knowledge-document:${documentId}`,
    );
  }
  async retrieve(context: OrganizationContext, input: RetrievalInput) {
    if (!this.openai)
      throw new ServiceUnavailableException({
        title: 'Knowledge retrieval is not configured',
        status: 503,
      });
    const response = await this.openai.embeddings.create({
      model: environment.OPENAI_EMBEDDING_MODEL,
      input: input.query,
      dimensions: environment.OPENAI_EMBEDDING_DIMENSIONS,
    });
    const queryVector = response.data[0]?.embedding;
    if (
      queryVector?.length !== environment.OPENAI_EMBEDDING_DIMENSIONS ||
      queryVector.some((value) => !Number.isFinite(value))
    )
      throw new ServiceUnavailableException({
        title: 'Knowledge retrieval is temporarily unavailable',
        status: 503,
      });
    const citations = await this.repository.vectorSearch(context, queryVector, input.limit);
    await this.repository.recordAudit(context, 'knowledge.retrieval_tested', 'knowledge', {
      citationCount: String(citations.length),
    });
    return { citations, contentClassification: 'untrusted_evidence' as const };
  }
  async citation(
    context: OrganizationContext,
    documentId: string,
    versionId: string,
    chunkId: string,
  ) {
    const result = await this.repository.citation(context, documentId, versionId, chunkId);
    if (!result) throw new NotFoundException();
    return result;
  }
}
