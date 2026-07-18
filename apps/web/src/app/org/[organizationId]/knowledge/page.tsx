'use client';
import { use, useCallback, useEffect, useState, type FormEvent } from 'react';
import { authClient } from '../../../../lib/auth-client';

type Document = {
  id: string;
  title: string;
  category: string | null;
  accessScope: string;
  status: string;
  active: boolean;
  currentVersion: number;
  originalFilename: string;
};
type Citation = {
  documentId: string;
  versionId: string;
  chunkId: string;
  title: string;
  page: number | null;
  text: string;
  score: number;
};
type Version = { id: string; version: number; status: string; byteSize: number; createdAt: string };

export default function KnowledgePage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = use(params);
  const { data: session, isPending } = authClient.useSession();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [citations, setCitations] = useState<Citation[]>([]);
  const [message, setMessage] = useState('');
  const [versions, setVersions] = useState<Record<string, Version[]>>({});
  const base = `/api/backend/v1/organizations/${organizationId}/knowledge`;
  const load = useCallback(async () => {
    const response = await fetch(base);
    if (!response.ok) throw new Error();
    setDocuments((await response.json()) as Document[]);
  }, [base]);
  useEffect(() => {
    if (!isPending && !session) window.location.assign('/login?next=%2Forganizations');
    if (session)
      void fetch(base)
        .then(async (response) => {
          if (!response.ok) throw new Error();
          return response.json() as Promise<Document[]>;
        })
        .then(setDocuments)
        .catch(() => setMessage('Knowledge documents could not be loaded.'));
  }, [session, isPending, base]);
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch(base, { method: 'POST', body: new FormData(event.currentTarget) });
    setMessage(
      response.ok
        ? 'Document queued for processing.'
        : response.status === 403
          ? 'Administrator permission is required.'
          : 'Upload failed. Check the file type and size.',
    );
    if (response.ok) {
      event.currentTarget.reset();
      await load();
    }
  }
  async function replace(event: FormEvent<HTMLFormElement>, document: Document) {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    body.set('title', document.title);
    body.set('category', document.category ?? '');
    body.set('accessScope', document.accessScope);
    const response = await fetch(`${base}/${document.id}/replace`, { method: 'POST', body });
    setMessage(response.ok ? 'New document version queued.' : 'Replacement upload failed.');
    if (response.ok) {
      event.currentTarget.reset();
      await load();
    }
  }
  async function action(id: string, kind: 'active' | 'reprocess' | 'delete', active?: boolean) {
    const response = await fetch(
      `${base}/${id}${kind === 'reprocess' ? '/reprocess' : ''}`,
      kind === 'delete'
        ? { method: 'DELETE' }
        : kind === 'reprocess'
          ? { method: 'POST' }
          : {
              method: 'PATCH',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ active }),
            },
    );
    setMessage(response.ok ? 'Document updated.' : 'Document update failed.');
    if (response.ok) await load();
  }
  async function loadVersions(documentId: string) {
    const response = await fetch(`${base}/${documentId}/versions`);
    if (!response.ok) {
      setMessage('Document versions could not be loaded.');
      return;
    }
    const items = (await response.json()) as Version[];
    setVersions((current) => ({
      ...current,
      [documentId]: items,
    }));
  }
  async function retrieve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get('query'));
    const response = await fetch(`${base}/retrieve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query, limit: 5 }),
    });
    if (!response.ok) {
      setMessage('Retrieval test failed or is not configured.');
      return;
    }
    const body = (await response.json()) as { citations: Citation[] };
    setCitations(body.citations);
    setMessage(`Found ${String(body.citations.length)} citation(s).`);
  }
  if (isPending || !session)
    return (
      <main className="shell">
        <p>Checking session…</p>
      </main>
    );
  return (
    <main className="shell">
      <section className="card stack">
        <h1>Knowledge base</h1>
        <p className="muted">
          Uploaded content is treated as untrusted evidence. It is not connected to automated
          response generation.
        </p>
        <form className="stack" onSubmit={upload}>
          <h2>Upload document</h2>
          <label>
            Title
            <input name="title" maxLength={200} required />
          </label>
          <label>
            Category
            <input name="category" maxLength={80} />
          </label>
          <label>
            Access
            <select name="accessScope" defaultValue="support">
              <option value="support">Support team</option>
              <option value="administrators">Administrators only</option>
            </select>
          </label>
          <label>
            PDF or text file
            <input name="file" type="file" accept="application/pdf,text/plain" required />
          </label>
          <button>Upload</button>
        </form>
        <h2>Documents</h2>
        {documents.map((document) => (
          <article key={document.id}>
            <strong>{document.title}</strong> — version {document.currentVersion}, {document.status}
            , {document.active ? 'active' : 'inactive'}
            <div>
              <button onClick={() => void action(document.id, 'active', !document.active)}>
                {document.active ? 'Deactivate' : 'Activate'}
              </button>{' '}
              <button onClick={() => void action(document.id, 'reprocess')}>Reprocess</button>{' '}
              <button onClick={() => void action(document.id, 'delete')}>Delete</button>
              <button onClick={() => void loadVersions(document.id)}>Version history</button>
            </div>
            {versions[document.id]?.map((version) => (
              <small key={version.id}>
                Version {String(version.version)} — {version.status}, {String(version.byteSize)}{' '}
                bytes,
                {new Date(version.createdAt).toLocaleString()}
                <br />
              </small>
            ))}
            <form onSubmit={(event) => void replace(event, document)}>
              <label>
                Replacement PDF or text file
                <input name="file" type="file" accept="application/pdf,text/plain" required />
              </label>{' '}
              <button>Upload new version</button>
            </form>
          </article>
        ))}
        <form className="stack" onSubmit={retrieve}>
          <h2>Test retrieval</h2>
          <label>
            Question
            <input name="query" minLength={2} required />
          </label>
          <button>Inspect citations</button>
        </form>
        {citations.map((citation) => (
          <article key={citation.chunkId}>
            <strong>
              {citation.title}
              {citation.page ? `, page ${String(citation.page)}` : ''}
            </strong>
            <p>{citation.text}</p>
            <small>
              Similarity {citation.score.toFixed(3)} · source {citation.chunkId}
            </small>
          </article>
        ))}
        {message && <p role="status">{message}</p>}
        <a href="/organizations">Back to organizations</a>
      </section>
    </main>
  );
}
