# Local development

## Prerequisites

- Node.js 24
- pnpm 10 through Corepack
- Docker with Compose

Copy `.env.example` to `.env`. Generate `BETTER_AUTH_SECRET` with at least 32 random characters. Local values are examples only and must never be reused in production.

```text
corepack enable
pnpm install
pnpm infra:up
pnpm dev
```

Web runs on port 3000, API on 3001, worker on 3002, MongoDB on 27017, Redis on 6379, SMTP on 1025, and Mailpit UI on 8025.

Register through `/register`, open the verification message in Mailpit, then sign in. Configure Google with a Web OAuth client whose callback is `http://localhost:3000/api/auth/callback/google`. Use Resend in deployed environments by setting `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, and a verified `EMAIL_FROM`.

Run `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration`, `pnpm test:e2e`, and `pnpm build` before completing relevant work. `pnpm infra:down` stops local dependencies without deleting volumes.

Playwright expects the web and API applications plus Docker dependencies to already be running.

After signing in, open `/organizations` to create a workspace. Run `pnpm --filter @resolveai/api db:indexes` explicitly when provisioning a database; indexes are not created implicitly during application startup.

Open an organization's **Tickets** link to create a ticket, view the tenant inbox, add public replies or internal notes, and update its status. Customer memberships see only tickets they created; support users and administrators see the organization inbox according to API permissions.

## Knowledge base

Set `OPENAI_API_KEY` for extraction and retrieval. The embedding model and dimensions must match the Atlas index. Provision knowledge indexes explicitly; they never run at startup:

```text
pnpm --filter @resolveai/api db:knowledge-indexes
```

Redis must be available for the BullMQ worker. Open `/org/<organization-id>/knowledge` to upload and manage documents or inspect test-retrieval citations. Administrators manage documents; support roles can retrieve permitted support-scoped sources. Provider failures are intentionally exposed only as generic processing failures, and logs must not include document content or credentials.
