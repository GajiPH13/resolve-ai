# Architecture

ResolveAI uses a pnpm/Turborepo monorepo. `apps/web` is the browser-facing Next.js application, `apps/api` is the NestJS security and data boundary, and `apps/worker` hosts background work. Shared packages expose configuration, contracts, MongoDB, Redis, lint, and TypeScript primitives; dependencies flow from applications to packages only.

Better Auth is mounted in the API and uses its MongoDB adapter for users, accounts, sessions, verifications, and TOTP records. The web app proxies `/api/auth/*` to the API so session cookies remain HTTP-only and host-only. Protected application endpoints validate the database-backed session in NestJS; client hooks are convenience state, not authorization.

MongoDB and Redis are external managed services in production and Docker services locally. Liveness indicates that a process can serve traffic. Readiness checks MongoDB and Redis and returns 503 without exposing connection details. The worker currently provides health endpoints only.

Invitations, teams, knowledge retrieval, AI agents, approvals, and other business workflows are deliberately absent.

## Organizations and authorization

Organization memberships use fixed roles: customer, support agent, team lead, and organization administrator. The API resolves organization context by combining the requested resource identifier with the verified session user and an active membership. Only that resolved context is passed into tenant repositories. Organization administrators may update settings and member roles; other roles currently have read-only organization access. Tenant resources and member mutations always include `organizationId` in their MongoDB filters. Role changes create an audit event and revoke the affected user's sessions.

## Tickets

Tickets, messages, counters, and transition events are tenant-owned and always filtered by the verified organization context. Customers see only tickets they created and never receive internal notes. Support roles can use the organization inbox, respond, add internal notes, and update status; assignment is restricted to team leads and organization administrators. Status writes use optimistic concurrency and every successful state change creates a ticket event. This slice intentionally excludes AI processing, attachments, satisfaction ratings, and advanced reopen policies.
