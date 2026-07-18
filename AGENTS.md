# ResolveAI repository guidance

`resolveai-frontend/README.md` is the authoritative client specification.

## Boundaries

- `apps/web` owns Next.js UI and browser integration. It must not access MongoDB, Redis, provider credentials, or OpenAI directly.
- `apps/api` owns HTTP APIs, Better Auth, validation, authorization, and business orchestration.
- `apps/worker` owns asynchronous and scheduled work.
- `packages/*` contains reusable contracts and infrastructure. Packages must not import applications.

Use pnpm and Turbo through the root scripts: `pnpm dev`, `build`, `lint`, `typecheck`, `test`, `test:integration`, and `test:e2e`.

## Code and data

- Keep TypeScript strict. Avoid `any`, ignored errors, unsafe casts, and secrets in logs.
- Use camelCase for values, PascalCase for types/components, UPPER_SNAKE_CASE for constants, and kebab-case files unless a framework requires otherwise.
- Validate external input and environment variables with Zod. Keep domain logic out of controllers, components, and queue handlers.
- Use the MongoDB native driver through shared repositories. Every future tenant-owned record and query must include a server-derived `organizationId`.
- Migrations must be forward-only, idempotent, reviewed, and never run implicitly at application startup.

## Security

- Better Auth in the API is the authentication authority. UI state is never authorization.
- Every protected API operation must check its server-side session. Never trust tenant, role, or permission context from request data.
- Return safe Problem Details errors; never expose stacks, provider errors, credentials, or private AI reasoning.
- Treat tickets, files, and retrieved knowledge as untrusted. Agents may use only narrow typed tools. Consequential actions require recorded human approval and idempotency.

## Completion gate

A change is incomplete until relevant formatting, lint, type checks, unit tests, integration tests, authorization tests, and Playwright tests pass, followed by `pnpm build`. Review the final diff and report every skipped or blocked check.

Do not modify the client requirements, authentication/session schema, cookie policy, permission model, existing migrations, retention rules, public API contracts, platform security prompts, AI evaluation fixtures, CI/deployment policy, production data, or secrets without explicit approval. Change lockfiles only for intentional dependency changes.
