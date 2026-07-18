import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { KnowledgeCitation, KnowledgeDocument } from '@resolveai/contracts';
import { GridFSBucket, ObjectId, type Collection, type Db, type Filter } from 'mongodb';
import { database } from '../runtime.js';
import type { OrganizationContext } from '../organizations/organization.repository.js';
import type { UploadMetadata } from './knowledge.schemas.js';
import { buildVectorSearchPipeline } from './retrieval.js';

export type KnowledgeJob = {
  organizationId: string;
  documentId: string;
  versionId: string;
  fileId: string;
  mediaType: 'application/pdf' | 'text/plain';
};
type DocumentRecord = Omit<KnowledgeDocument, 'id' | 'createdAt' | 'updatedAt'> & {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
  createdByUserId: string;
};
type VersionRecord = {
  _id: string;
  organizationId: string;
  documentId: string;
  version: number;
  fileId: ObjectId;
  checksum: string;
  byteSize: number;
  status: string;
  createdAt: Date;
};
type ChunkRecord = {
  _id: string;
  organizationId: string;
  documentId: string;
  versionId: string;
  version: number;
  title: string;
  accessScope: 'support' | 'administrators';
  active: boolean;
  deletedAt: Date | null;
  ordinal: number;
  page: number | null;
  text: string;
  embedding: number[];
};
type KnowledgeAuditRecord = {
  _id: string;
  actorId: string;
  organizationId: string;
  eventType: string;
  resource: string;
  outcome: 'succeeded';
  correlationId: string;
  metadata: Record<string, string>;
  createdAt: Date;
};

const mapDocument = (record: DocumentRecord): KnowledgeDocument => ({
  id: record._id,
  organizationId: record.organizationId,
  title: record.title,
  category: record.category,
  accessScope: record.accessScope,
  status: record.status,
  active: record.active,
  deletedAt: record.deletedAt,
  currentVersion: record.currentVersion,
  originalFilename: record.originalFilename,
  mediaType: record.mediaType,
  createdAt: record.createdAt.toISOString(),
  updatedAt: record.updatedAt.toISOString(),
});
@Injectable()
export class KnowledgeRepository {
  private readonly documents: Collection<DocumentRecord>;
  private readonly versions: Collection<VersionRecord>;
  private readonly chunks: Collection<ChunkRecord>;
  private readonly auditEvents: Collection<KnowledgeAuditRecord>;
  private readonly files: GridFSBucket;
  constructor(db: Db = database.db) {
    this.documents = db.collection('knowledgeDocuments');
    this.versions = db.collection('knowledgeVersions');
    this.chunks = db.collection('knowledgeChunks');
    this.auditEvents = db.collection('auditEvents');
    this.files = new GridFSBucket(db, { bucketName: 'knowledgeFiles' });
  }
  async recordAudit(
    context: OrganizationContext,
    eventType: string,
    resource: string,
    metadata: Record<string, string> = {},
  ): Promise<void> {
    await this.auditEvents.insertOne({
      _id: randomUUID(),
      actorId: context.userId,
      organizationId: context.organizationId,
      eventType,
      resource,
      outcome: 'succeeded',
      correlationId: randomUUID(),
      metadata,
      createdAt: new Date(),
    });
  }
  async create(
    context: OrganizationContext,
    metadata: UploadMetadata,
    file: Express.Multer.File,
    checksum: string,
  ) {
    const result = await this.createVersion(context, null, metadata, file, checksum);
    if (!result) throw new Error('Knowledge document was not created');
    return result;
  }
  async createVersion(
    context: OrganizationContext,
    documentId: string | null,
    metadata: UploadMetadata,
    file: Express.Multer.File,
    checksum: string,
  ) {
    const now = new Date();
    const existing = documentId
      ? await this.documents.findOne({
          _id: documentId,
          organizationId: context.organizationId,
          deletedAt: null,
        })
      : null;
    if (documentId && !existing) return null;
    const id = existing?._id ?? randomUUID();
    const version = (existing?.currentVersion ?? 0) + 1;
    const fileId = await new Promise<ObjectId>((resolve, reject) => {
      const stream = this.files.openUploadStream(file.originalname, {
        metadata: {
          organizationId: context.organizationId,
          documentId: id,
          mediaType: file.mimetype,
        },
      });
      stream.once('error', reject);
      stream.once('finish', () => resolve(stream.id));
      stream.end(file.buffer);
    });
    const versionId = randomUUID();
    await this.versions.insertOne({
      _id: versionId,
      organizationId: context.organizationId,
      documentId: id,
      version,
      fileId,
      checksum,
      byteSize: file.size,
      status: 'queued',
      createdAt: now,
    });
    const base = {
      title: metadata.title,
      category: metadata.category ?? null,
      accessScope: metadata.accessScope,
      status: 'queued' as const,
      active: true,
      deletedAt: null,
      currentVersion: version,
      originalFilename: file.originalname,
      mediaType: file.mimetype as 'application/pdf' | 'text/plain',
      updatedAt: now,
    };
    if (existing)
      await this.documents.updateOne(
        {
          _id: id,
          organizationId: context.organizationId,
          currentVersion: existing.currentVersion,
        },
        { $set: base },
      );
    else
      await this.documents.insertOne({
        _id: id,
        organizationId: context.organizationId,
        ...base,
        createdAt: now,
        createdByUserId: context.userId,
      });
    return {
      document: mapDocument({
        ...(existing ?? {
          _id: id,
          organizationId: context.organizationId,
          createdAt: now,
          createdByUserId: context.userId,
        }),
        ...base,
      }),
      job: {
        organizationId: context.organizationId,
        documentId: id,
        versionId,
        fileId: fileId.toHexString(),
        mediaType: base.mediaType,
      } satisfies KnowledgeJob,
    };
  }
  async list(context: OrganizationContext) {
    return (
      await this.documents
        .find({ organizationId: context.organizationId, deletedAt: null })
        .sort({ updatedAt: -1 })
        .toArray()
    ).map(mapDocument);
  }
  async find(context: OrganizationContext, documentId: string) {
    const item = await this.documents.findOne({
      _id: documentId,
      organizationId: context.organizationId,
      deletedAt: null,
    });
    return item ? mapDocument(item) : null;
  }
  async listVersions(context: OrganizationContext, documentId: string) {
    const document = await this.documents.findOne({
      _id: documentId,
      organizationId: context.organizationId,
      deletedAt: null,
    });
    if (!document) return null;
    return (
      await this.versions
        .find({ organizationId: context.organizationId, documentId })
        .sort({ version: -1 })
        .toArray()
    ).map((version) => ({
      id: version._id,
      version: version.version,
      status: version.status,
      byteSize: version.byteSize,
      createdAt: version.createdAt.toISOString(),
    }));
  }
  async setActive(context: OrganizationContext, documentId: string, active: boolean) {
    const updatedAt = new Date();
    const result = await this.documents.findOneAndUpdate(
      { _id: documentId, organizationId: context.organizationId, deletedAt: null },
      { $set: { active, updatedAt } },
      { returnDocument: 'after' },
    );
    if (result)
      await this.chunks.updateMany(
        { organizationId: context.organizationId, documentId, deletedAt: null },
        { $set: { active } },
      );
    return result ? mapDocument(result) : null;
  }
  async remove(context: OrganizationContext, documentId: string) {
    const deletedAt = new Date();
    const result = await this.documents.updateOne(
      { _id: documentId, organizationId: context.organizationId, deletedAt: null },
      { $set: { deletedAt: deletedAt.toISOString(), active: false, updatedAt: deletedAt } },
    );
    if (result.modifiedCount)
      await this.chunks.updateMany(
        { organizationId: context.organizationId, documentId },
        { $set: { deletedAt, active: false } },
      );
    return result.modifiedCount === 1;
  }
  async currentJob(context: OrganizationContext, documentId: string): Promise<KnowledgeJob | null> {
    const doc = await this.documents.findOne({
      _id: documentId,
      organizationId: context.organizationId,
      deletedAt: null,
    });
    if (!doc) return null;
    const version = await this.versions.findOne({
      organizationId: context.organizationId,
      documentId,
      version: doc.currentVersion,
    });
    if (!version) return null;
    await Promise.all([
      this.documents.updateOne(
        { _id: documentId, organizationId: context.organizationId },
        { $set: { status: 'queued', updatedAt: new Date() } },
      ),
      this.versions.updateOne(
        { _id: version._id, organizationId: context.organizationId },
        { $set: { status: 'queued' } },
      ),
    ]);
    return {
      organizationId: context.organizationId,
      documentId,
      versionId: version._id,
      fileId: version.fileId.toHexString(),
      mediaType: doc.mediaType,
    };
  }
  async vectorSearch(
    context: OrganizationContext,
    vector: number[],
    limit: number,
  ): Promise<KnowledgeCitation[]> {
    const access =
      context.role === 'organization_admin' ? ['support', 'administrators'] : ['support'];
    const pipeline = buildVectorSearchPipeline(
      context.organizationId,
      access.includes('administrators'),
      vector,
      limit,
    );
    const results = await this.chunks
      .aggregate<ChunkRecord & { score: number }>(pipeline)
      .toArray();
    return results.map((item) => ({
      documentId: item.documentId,
      versionId: item.versionId,
      chunkId: item._id,
      title: item.title,
      page: item.page,
      text: item.text,
      score: item.score,
    }));
  }
  async citation(
    context: OrganizationContext,
    documentId: string,
    versionId: string,
    chunkId: string,
  ) {
    const filter: Filter<ChunkRecord> = {
      _id: chunkId,
      organizationId: context.organizationId,
      documentId,
      versionId,
      active: true,
      deletedAt: null,
      ...(context.role === 'organization_admin' ? {} : { accessScope: 'support' }),
    };
    const item = await this.chunks.findOne(filter);
    return item
      ? ({
          documentId: item.documentId,
          versionId: item.versionId,
          chunkId: item._id,
          title: item.title,
          page: item.page,
          text: item.text,
          score: 1,
        } satisfies KnowledgeCitation)
      : null;
  }
}
