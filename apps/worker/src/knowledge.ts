import { randomUUID } from 'node:crypto';
import { GridFSBucket, ObjectId, type Db } from 'mongodb';
import OpenAI from 'openai';
import { PDFParse } from 'pdf-parse';
import { z } from 'zod';
import type { WorkerEnvironment } from '@resolveai/config';

export const knowledgeJobSchema = z
  .object({
    organizationId: z.uuid(),
    documentId: z.uuid(),
    versionId: z.uuid(),
    fileId: z.string().regex(/^[a-f\d]{24}$/i),
    mediaType: z.enum(['application/pdf', 'text/plain']),
  })
  .strict();
export type KnowledgeJob = z.infer<typeof knowledgeJobSchema>;
export type ExtractedPage = { page: number | null; text: string };
export type KnowledgeChunk = { ordinal: number; page: number | null; text: string };
type WorkerDocument = {
  _id: string;
  organizationId: string;
  title: string;
  accessScope: string;
  active: boolean;
  currentVersion: number;
  deletedAt: string | null;
  status: string;
  updatedAt: Date;
};
type WorkerVersion = {
  _id: string;
  organizationId: string;
  documentId: string;
  fileId: ObjectId;
  version: number;
  status: string;
};
type WorkerChunk = {
  _id: string;
  organizationId: string;
  documentId: string;
  versionId: string;
  version: number;
  title: string;
  accessScope: string;
  active: boolean;
  deletedAt: Date | null;
  ordinal: number;
  page: number | null;
  text: string;
  embedding: number[];
};

export function chunkPages(
  pages: ExtractedPage[],
  target = 1_000,
  overlap = 150,
): KnowledgeChunk[] {
  const chunks: KnowledgeChunk[] = [];
  for (const page of pages) {
    const normalized = page.text
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    let start = 0;
    while (start < normalized.length) {
      let end = Math.min(start + target, normalized.length);
      if (end < normalized.length) {
        const boundary = Math.max(
          normalized.lastIndexOf('\n\n', end),
          normalized.lastIndexOf('. ', end),
        );
        if (boundary > start + target / 2) end = boundary + 1;
      }
      const text = normalized.slice(start, end).trim();
      if (text) chunks.push({ ordinal: chunks.length, page: page.page, text });
      if (end >= normalized.length) break;
      start = Math.max(start + 1, end - overlap);
    }
  }
  return chunks;
}

async function extract(
  buffer: Buffer,
  mediaType: KnowledgeJob['mediaType'],
): Promise<ExtractedPage[]> {
  if (mediaType === 'text/plain')
    return [{ page: null, text: new TextDecoder('utf-8', { fatal: true }).decode(buffer) }];
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return result.pages.map((page) => ({ page: page.num, text: page.text }));
  } finally {
    await parser.destroy();
  }
}

const readGridFile = async (bucket: GridFSBucket, id: ObjectId): Promise<Buffer> => {
  const parts: Buffer[] = [];
  await new Promise<void>((resolve, reject) => {
    const stream = bucket.openDownloadStream(id);
    stream.on('data', (part: Buffer) => parts.push(part));
    stream.once('error', reject);
    stream.once('end', resolve);
  });
  return Buffer.concat(parts);
};

export function createKnowledgeProcessor(db: Db, environment: WorkerEnvironment) {
  const documents = db.collection<WorkerDocument>('knowledgeDocuments');
  const versions = db.collection<WorkerVersion>('knowledgeVersions');
  const chunks = db.collection<WorkerChunk>('knowledgeChunks');
  const files = new GridFSBucket(db, { bucketName: 'knowledgeFiles' });
  const openai = environment.OPENAI_API_KEY
    ? new OpenAI({ apiKey: environment.OPENAI_API_KEY })
    : null;
  return async (candidate: unknown): Promise<void> => {
    const parsed = knowledgeJobSchema.safeParse(candidate);
    if (!parsed.success) throw new Error('Invalid knowledge processing job');
    const job = parsed.data;
    const scope = {
      _id: job.versionId,
      organizationId: job.organizationId,
      documentId: job.documentId,
      fileId: new ObjectId(job.fileId),
    };
    const [document, version] = await Promise.all([
      documents.findOne({
        _id: job.documentId,
        organizationId: job.organizationId,
        deletedAt: null,
      }),
      versions.findOne(scope),
    ]);
    if (!document || !version) return;
    await Promise.all([
      documents.updateOne(
        { _id: job.documentId, organizationId: job.organizationId, deletedAt: null },
        { $set: { status: 'processing', updatedAt: new Date() } },
      ),
      versions.updateOne(scope, { $set: { status: 'processing' } }),
    ]);
    try {
      if (!openai) throw new Error('Embedding provider is not configured');
      const pages = await extract(await readGridFile(files, scope.fileId), job.mediaType);
      if (pages.reduce((total, page) => total + page.text.length, 0) > 5_000_000)
        throw new Error('Extracted document exceeds processing limit');
      const items = chunkPages(pages);
      if (!items.length) throw new Error('Document contains no extractable text');
      if (items.length > 5_000) throw new Error('Document produces too many chunks');
      const embeddings: number[][] = [];
      for (let offset = 0; offset < items.length; offset += 100) {
        const batch = items.slice(offset, offset + 100);
        const response = await openai.embeddings.create({
          model: environment.OPENAI_EMBEDDING_MODEL,
          dimensions: environment.OPENAI_EMBEDDING_DIMENSIONS,
          input: batch.map((item) => item.text),
        });
        const ordered = response.data.sort((a, b) => a.index - b.index);
        if (
          ordered.length !== batch.length ||
          ordered.some(
            (item) =>
              item.embedding.length !== environment.OPENAI_EMBEDDING_DIMENSIONS ||
              item.embedding.some((value) => !Number.isFinite(value)),
          )
        )
          throw new Error('Embedding provider returned invalid data');
        embeddings.push(...ordered.map((item) => item.embedding));
      }
      await chunks.deleteMany({
        organizationId: job.organizationId,
        documentId: job.documentId,
        versionId: job.versionId,
      });
      await chunks.insertMany(
        items.map((item, index) => ({
          _id: randomUUID(),
          organizationId: job.organizationId,
          documentId: job.documentId,
          versionId: job.versionId,
          version: version.version,
          title: document.title,
          accessScope: document.accessScope,
          active: document.active,
          deletedAt: null,
          ordinal: item.ordinal,
          page: item.page,
          text: item.text,
          embedding: embeddings[index] ?? [],
        })),
        { ordered: true },
      );
      await chunks.updateMany(
        {
          organizationId: job.organizationId,
          documentId: job.documentId,
          versionId: { $ne: job.versionId },
        },
        { $set: { active: false } },
      );
      await Promise.all([
        documents.updateOne(
          {
            _id: job.documentId,
            organizationId: job.organizationId,
            currentVersion: version.version,
            deletedAt: null,
          },
          { $set: { status: 'ready', updatedAt: new Date() } },
        ),
        versions.updateOne(scope, { $set: { status: 'ready' } }),
      ]);
    } catch (error) {
      await Promise.all([
        documents.updateOne(
          {
            _id: job.documentId,
            organizationId: job.organizationId,
            currentVersion: version.version,
            deletedAt: null,
          },
          { $set: { status: 'failed', updatedAt: new Date() } },
        ),
        versions.updateOne(scope, { $set: { status: 'failed' } }),
      ]);
      throw error instanceof Error && error.message === 'Embedding provider is not configured'
        ? error
        : new Error('Knowledge processing failed');
    }
  };
}
