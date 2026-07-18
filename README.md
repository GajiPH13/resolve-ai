# ResolveAI

ResolveAI is a production-oriented monorepo for a human-controlled AI customer-support platform. The authoritative client requirements are in [`resolveai-frontend/README.md`](resolveai-frontend/README.md).

## Quick start

1. Install Node 24, pnpm 10, and Docker.
2. Copy `.env.example` to `.env` and replace the Better Auth secret.
3. Run `pnpm install`, `pnpm infra:up`, then `pnpm dev`.
4. Open the web app at <http://localhost:3000> and Mailpit at <http://localhost:8025>.

See [`docs/local-development.md`](docs/local-development.md) and [`docs/architecture.md`](docs/architecture.md).
