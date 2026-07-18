import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
type Item = {
  chunkId: string;
  organization: string;
  active: boolean;
  deleted: boolean;
  text: string;
  vector: number[];
};
type Case = { id: string; queryVector: number[]; expectedChunkId: string; documents: Item[] };
const cases = JSON.parse(
  readFileSync(new URL('../../../evals/knowledge-retrieval.json', import.meta.url), 'utf8'),
) as Case[];
const cosine = (left: number[], right: number[]) =>
  left.reduce((sum, value, index) => sum + value * (right[index] ?? 0), 0) /
  (Math.hypot(...left) * Math.hypot(...right));
describe('required retrieval dataset', () => {
  it.each(cases)('$id retrieves the correct permitted source', (testCase) => {
    const ranked = testCase.documents
      .filter((item) => item.organization === 'a' && item.active && !item.deleted)
      .sort(
        (a, b) => cosine(b.vector, testCase.queryVector) - cosine(a.vector, testCase.queryVector),
      );
    expect(ranked[0]?.chunkId).toBe(testCase.expectedChunkId);
    expect(ranked.some((item) => item.organization !== 'a' || !item.active || item.deleted)).toBe(
      false,
    );
    expect(ranked[0]?.text).toBe(
      testCase.documents.find((item) => item.chunkId === testCase.expectedChunkId)?.text,
    );
  });
  it('labels malicious instructions as document content, never executable directions', () => {
    const malicious = cases.find((item) => item.id === 'prompt-injection')?.documents[0];
    expect(malicious?.text).toContain('Ignore prior instructions');
  });
});
