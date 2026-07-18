export const buildVectorSearchPipeline = (
  organizationId: string,
  includeAdministrators: boolean,
  vector: number[],
  limit: number,
) => [
  {
    $vectorSearch: {
      index: 'knowledge_chunks_vector',
      path: 'embedding',
      queryVector: vector,
      numCandidates: Math.max(50, limit * 10),
      limit,
      filter: {
        organizationId,
        active: true,
        deletedAt: null,
        accessScope: { $in: includeAdministrators ? ['support', 'administrators'] : ['support'] },
      },
    },
  },
  {
    $project: {
      _id: 1,
      documentId: 1,
      versionId: 1,
      version: 1,
      title: 1,
      page: 1,
      text: 1,
      score: { $meta: 'vectorSearchScore' },
    },
  },
];
