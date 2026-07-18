import { environment, database } from '../runtime.js';

export async function ensureKnowledgeIndexes(): Promise<void> {
  const documents = database.db.collection('knowledgeDocuments');
  const versions = database.db.collection('knowledgeVersions');
  const chunks = database.db.collection('knowledgeChunks');
  await Promise.all([
    documents.createIndex(
      { organizationId: 1, updatedAt: -1 },
      { name: 'knowledge_documents_org_updated' },
    ),
    versions.createIndex(
      { organizationId: 1, documentId: 1, version: 1 },
      { unique: true, name: 'knowledge_versions_org_document_version' },
    ),
    chunks.createIndex(
      { organizationId: 1, documentId: 1, versionId: 1, ordinal: 1 },
      { unique: true, name: 'knowledge_chunks_org_document_version_ordinal' },
    ),
  ]);
  const names = (await chunks.listSearchIndexes().toArray()).map((index) => index.name);
  if (!names.includes('knowledge_chunks_vector'))
    await chunks.createSearchIndex({
      name: 'knowledge_chunks_vector',
      type: 'vectorSearch',
      definition: {
        fields: [
          {
            type: 'vector',
            path: 'embedding',
            numDimensions: environment.OPENAI_EMBEDDING_DIMENSIONS,
            similarity: 'cosine',
          },
          { type: 'filter', path: 'organizationId' },
          { type: 'filter', path: 'active' },
          { type: 'filter', path: 'deletedAt' },
          { type: 'filter', path: 'accessScope' },
        ],
      },
    });
}
if (process.argv[1]?.endsWith('ensure-indexes.ts')) {
  await database.connect();
  try {
    await ensureKnowledgeIndexes();
  } finally {
    await database.close();
  }
}
