# Architecture

ResolveAI uses a pnpm/Turborepo monorepo. `apps/web` is the browser-facing Next.js application, `apps/api` is the NestJS security and data boundary, and `apps/worker` hosts background work. Shared packages expose configuration, contracts, MongoDB, Redis, lint, and TypeScript primitives; dependencies flow from applications to packages only.

Better Auth is mounted in the API and uses its MongoDB adapter for users, accounts, sessions, verifications, and TOTP records. The web app proxies `/api/auth/*` to the API so session cookies remain HTTP-only and host-only. Protected application endpoints validate the database-backed session in NestJS; client hooks are convenience state, not authorization.

MongoDB and Redis are external managed services in production and Docker services locally. Liveness indicates that a process can serve traffic. Readiness checks MongoDB and Redis and returns 503 without exposing connection details. The worker currently provides health endpoints only.

Organizations, roles, tickets, knowledge retrieval, AI agents, approvals, and business workflows are deliberately absent.
