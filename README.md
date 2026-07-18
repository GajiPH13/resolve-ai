# ResolveAI

## Agentic AI Customer Support Platform — Client Requirements

ResolveAI is a production-ready, multi-tenant customer support platform enhanced with agentic AI. It helps businesses receive, investigate, and resolve support tickets by combining controlled AI workflows with human oversight.

AI agents classify tickets, retrieve approved organizational knowledge, evaluate business policies, draft responses, recommend actions, and perform quality checks. Sensitive actions, including refunds and account changes, must require explicit human approval.

> This document defines product and client requirements. It does not contain implementation code.

## 1. Business objectives

The platform must:

- Reduce ticket investigation and resolution time.
- Help support teams produce accurate and consistent responses.
- Ground AI-generated answers in approved organizational knowledge.
- Reduce repetitive manual work while preserving human control.
- Provide clear visibility into AI recommendations and actions.
- Protect every organization's customers, tickets, documents, and settings.
- Measure operational performance, AI quality, usage, latency, and cost.
- Provide an extensible foundation for future billing, CRM, email, and messaging integrations.

## 2. Target users and roles

### Customer

Customers must be able to:

- Create support tickets.
- Add messages and attachments.
- View ticket status and conversation history.
- Receive support responses.
- Reopen eligible resolved tickets.
- Rate their support experience.

### Support agent

Support agents must be able to:

- View assigned and unassigned tickets.
- Search, sort, and filter the inbox.
- Review AI investigation results and citations.
- Edit AI-generated responses.
- Send normal responses.
- Escalate tickets.
- Submit sensitive actions for approval.
- Provide feedback on AI output.

### Team lead

Team leads must be able to:

- Access team tickets.
- Assign, reassign, and escalate tickets.
- Approve or reject sensitive actions.
- Review AI failures and escalations.
- Monitor team performance and AI quality.
- Review relevant audit history.

### Organization administrator

Organization administrators must be able to:

- Manage organization settings and branding.
- Invite, suspend, and remove members.
- Assign roles and permissions.
- Manage the knowledge base and business policies.
- Define approval rules and thresholds.
- Configure permitted AI behavior and usage limits.
- Review organization usage, cost, and audit events.

### Platform administrator

Platform administrators must be able to:

- Manage organizations and platform status.
- Review aggregate usage and system health.
- Investigate operational failures.
- Suspend abusive accounts or organizations.
- Manage platform-wide limits.

Platform administrators must not automatically receive unrestricted access to private organization content.

## 3. Authentication requirements

The application must use **Better Auth** with MongoDB-backed sessions.

It must support:

- Email and password registration.
- Email verification.
- Secure login and logout.
- Password recovery and reset.
- Google social login.
- Database-backed session creation and revocation.
- Viewing and terminating active sessions.
- Optional two-factor authentication.
- Secure, HTTP-only production cookies.
- Configurable session expiration and renewal.
- Recent-authentication checks for sensitive operations.
- Protection against CSRF, session fixation, brute force, and account enumeration.

## 4. Authorization and tenant isolation

The system must implement role-based access control. Authorization must be enforced by the backend for every protected operation; hiding controls in the interface is not sufficient.

The system must:

- Associate users with one or more organizations.
- Assign roles and permissions within each organization.
- Restrict all tenant-owned data by organization.
- Prevent cross-organization ticket, customer, document, and agent-run access.
- Require elevated permissions for policy and membership changes.
- Require approval authority for sensitive actions.
- Record meaningful authorization failures.
- Revoke affected sessions following critical security changes.
- Derive trusted organization context from the authenticated server session.

## 5. Organization management

Authorized users must be able to:

- Create and configure an organization.
- Configure name, branding, timezone, and support settings.
- Invite members by email.
- Accept or reject invitations.
- Assign and modify roles.
- Create support teams.
- Suspend or remove members.
- Configure ticket categories and escalation rules.
- Define approval policies and AI usage limits.
- View organization-level usage.

## 6. Ticket management

The platform must provide:

- Customer ticket submission.
- Unique ticket references.
- Subject, description, category, tags, priority, and status.
- Customer and assigned-agent information.
- Public responses and private internal notes.
- File attachments.
- Assignment and reassignment.
- Escalation.
- Search, sorting, filtering, and pagination.
- Complete ticket history.
- Resolution, closure, and eligible reopening.
- Customer satisfaction ratings.

Required ticket states:

1. New
2. Triaged
3. Investigating
4. Awaiting agent review
5. Awaiting customer
6. Awaiting approval
7. Escalated
8. Resolved
9. Closed

Every state transition must be recorded.

## 7. Knowledge base and retrieval

Organization administrators must be able to:

- Upload PDF and text-based documents.
- Assign titles, categories, and access scopes.
- View extraction, chunking, and indexing status.
- Replace documents while preserving version history.
- Activate, deactivate, reprocess, and delete documents.
- Test knowledge retrieval.
- Identify responses and tickets that cite a document.

The system must:

- Store source files in secure object storage.
- Extract and normalize document text asynchronously.
- Split content into meaningful chunks.
- Generate and store vector embeddings.
- Use MongoDB Atlas Vector Search for semantic retrieval.
- Preserve document, version, and chunk provenance.
- Filter retrieval by organization and access scope.
- Exclude inactive or deleted content.
- Link citations to the exact supporting passages.

## 8. Agent workflow

The application must use a supervisor-controlled, durable workflow:

`Triage → Investigation → Knowledge Retrieval → Policy Check → Response Draft → Quality Review → Human Approval → Action Execution`

### Triage agent

Determines ticket category, intent, urgency, sentiment, language, risk, and recommended routing. It cannot contact customers or perform external actions.

### Investigation agent

Identifies the information required for resolution, reviews authorized context, requests permitted read-only tools, and produces a structured investigation summary.

### Knowledge agent

Retrieves organization-authorized passages, ranks evidence, produces source references, and avoids presenting unsupported claims as facts.

### Policy agent

Compares the proposed resolution with organization policies, identifies relevant conditions, determines whether an action is permitted, and states whether human approval is required.

### Response agent

Drafts a clear customer-facing response using the organization's tone. It must use verified information, attach internal citations for review, and never expose private data or internal instructions.

### Quality agent

Checks factual grounding, citation support, completeness, policy compliance, privacy, tone, hallucination risk, and escalation requirements.

### Supervisor agent

Controls state transitions, selects permitted steps, enforces retry and cost limits, prevents unauthorized tool use, stops unsafe workflows, and routes sensitive decisions to human approval.

## 9. Human approval

Human approval must be required for:

- Refunds and financial credits.
- Subscription cancellation.
- Account access changes.
- Customer-data modification.
- Destructive operations.
- Legally or reputationally sensitive responses.
- Any action configured as approval-required by the organization.

The approval interface must show:

- Proposed action and expected consequences.
- Concise AI decision summary.
- Supporting evidence and applicable policy.
- Requesting workflow.
- Approval deadline, if applicable.
- Approve and reject controls.
- Reviewer comments.

The system must record the reviewer, decision, reason, timestamp, and resulting action.

## 10. Controlled tool execution

AI agents must never receive unrestricted database or third-party-system access. Every tool must:

- Have a narrow, documented purpose.
- Validate all inputs.
- Enforce organization and permission checks.
- Return structured results.
- Keep credentials hidden from the model.
- Record its invocation and outcome.
- Apply timeouts and controlled retries.
- Use idempotency protection for consequential operations.

The MVP will use a simulated refund tool. Real financial integrations are deferred until the approval workflow is validated.

## 11. AI transparency and prompt management

Authorized support users must be able to inspect:

- Workflow status and completed steps.
- The agent responsible for each step.
- Retrieved knowledge and citations.
- Recommended actions.
- Quality-review results.
- Approval status.
- Tool results, errors, and retries.

Private chain-of-thought must not be displayed. The interface should show concise decision summaries and supporting evidence.

The platform must also:

- Store versioned prompts and workflow configurations.
- Record the model and prompt version used for each result.
- Separate trusted instructions from customer content and retrieved documents.
- Treat tickets, attachments, and knowledge documents as untrusted input.
- Use structured outputs for routing and policy decisions.
- Support prompt testing, activation, and rollback.
- Prevent organization users from modifying platform security instructions.

## 12. Analytics and reporting

The dashboard must provide authorized views of:

- Ticket volume and backlog.
- First-response and resolution times.
- Ticket volume by category and priority.
- Escalation and approval rates.
- AI response acceptance and edit rates.
- Customer satisfaction.
- Agent workflow success and failure rates.
- Model usage, latency, and estimated cost.
- Frequently cited knowledge documents.

## 13. Audit requirements

Audit events must cover:

- Authentication and session events.
- Invitations, membership, and role changes.
- Ticket access and modification.
- Knowledge-document and policy changes.
- Agent runs and tool invocations.
- Approval decisions and sensitive actions.
- Administrative operations.
- Data exports and deletions.

Each event must include the actor, organization, event type, resource, timestamp, outcome, correlation identifier, and safe metadata. Audit records must never contain passwords, credentials, or unnecessary sensitive content.

## 14. UI and UX requirements

The product must:

- Use a polished, consistent SaaS visual design.
- Be responsive across desktop, tablet, and mobile.
- Target WCAG 2.1 AA accessibility.
- Support keyboard navigation.
- Provide clear loading, empty, failure, and permission-denied states.
- Stream understandable AI workflow progress.
- Clearly distinguish suggestions, approvals, and completed actions.
- Warn users before consequential operations.
- Support light and dark themes.
- Avoid exposing technical AI errors to customers.

Required interfaces:

- Marketing landing page.
- Registration, login, verification, and recovery.
- Organization onboarding.
- Customer portal.
- Ticket inbox and ticket workspace.
- Approval queue.
- Knowledge manager.
- Team and role management.
- Policy configuration.
- Analytics dashboard.
- Audit log.
- User profile and security settings.

## 15. Initial technology stack

| Layer | Technology |
| --- | --- |
| Language | TypeScript |
| Frontend | Next.js and React |
| UI | Tailwind CSS, shadcn/ui, and Radix UI |
| Forms and validation | React Hook Form and Zod |
| Server state | TanStack Query |
| Backend API | NestJS with REST and OpenAPI documentation |
| Authentication | Better Auth |
| Primary database | MongoDB Atlas |
| Database access | MongoDB native driver or Mongoose |
| Vector retrieval | MongoDB Atlas Vector Search |
| LLM integration | OpenAI API |
| Agent orchestration | OpenAI Agents SDK or LangGraph |
| Background processing | BullMQ workers |
| Queue, cache, and rate limits | Redis |
| Object storage | Google Cloud Storage or Amazon S3 |
| Observability | OpenTelemetry and Sentry |
| Testing | Vitest/Jest, Supertest, and Playwright |
| Packaging | Docker |
| CI/CD | GitHub Actions |

Recommended deployment:

- Next.js frontend on Vercel.
- NestJS API on Google Cloud Run.
- Worker service on Google Cloud Run.
- MongoDB Atlas for operational and vector data.
- Managed Redis through Upstash or Google Cloud Memorystore.
- Google Cloud Storage or Amazon S3 for attachments and knowledge sources.

## 16. Core data domains

The data model must cover:

- Authentication users, accounts, sessions, and verification records.
- Organizations, memberships, invitations, roles, and permissions.
- Customers, tickets, messages, notes, and attachments.
- Knowledge sources, documents, versions, chunks, and embeddings.
- Business policies and approval rules.
- Agent runs, steps, citations, and tool invocations.
- Suggested actions and approval requests.
- Prompt versions, feedback, audit events, and usage records.

All tenant-owned documents must include an indexed organization identifier. Collections must have appropriate validation, indexes, timestamps, and retention rules.

## 17. Security requirements

The platform must include:

- HTTPS encryption.
- Secure session cookies and session revocation.
- Backend authorization on every protected operation.
- Schema validation and input sanitization.
- API and authentication rate limiting.
- XSS, CSRF, brute-force, and injection protections.
- Secure HTTP headers and restricted cross-origin access.
- File type, size, and malware checks.
- Signed file access.
- External secret management.
- Sensitive-data redaction in logs.
- Prompt-injection defenses and tool allowlists.
- Tenant-isolation and privilege-escalation tests.
- Dependency and container vulnerability scanning.
- Backup, restoration, export, retention, and deletion procedures.

## 18. Reliability and performance

The system must:

- Persist workflow state and resume interrupted runs safely.
- Retry temporary failures within configured limits.
- Prevent duplicate consequential actions.
- Degrade gracefully when LLM or retrieval services are unavailable.
- Provide health checks, structured logs, tracing, and alerts.
- Support database backups and deployment rollback.
- Process documents and long-running AI workflows asynchronously.

Initial performance targets:

- Standard page response under 2 seconds under normal conditions.
- Standard non-AI API response under 500 milliseconds.
- Typical ticket search under 1 second.
- Initial streamed AI feedback within 3 seconds when the provider is available.
- Typical agent workflow completion within 30 seconds.

## 19. Testing and AI evaluation

Required testing includes:

- Unit tests.
- API integration tests.
- Authentication and session tests.
- Authorization and tenant-isolation tests.
- Agent workflow and tool-permission tests.
- Prompt and structured-output tests.
- Retrieval-quality tests.
- End-to-end browser tests.
- Accessibility checks.
- Critical-path load tests.
- Common web-security tests.

A fixed AI evaluation dataset must measure:

- Triage accuracy.
- Retrieval relevance.
- Citation correctness.
- Policy-decision accuracy.
- Response groundedness.
- Unsafe-action prevention.
- Prompt-injection resistance.

## 20. MVP scope

The first release must include:

- Better Auth email/password authentication and Google sign-in.
- MongoDB-backed sessions.
- Organization onboarding and member invitations.
- Customer, support-agent, team-lead, and administrator roles.
- Customer ticket portal.
- Support inbox and ticket workspace.
- PDF and text knowledge ingestion.
- MongoDB Atlas Vector Search.
- Triage, investigation, knowledge, policy, response, quality, and supervisor agents.
- Inspectable citations.
- Human response review.
- Sensitive-action approval workflow.
- Simulated refund tool.
- Agent-run timeline.
- Audit log and basic analytics.
- Responsive and accessible interface.

## 21. Deferred features

The MVP excludes:

- Real payment refunds.
- Live CRM integration.
- Email ticket ingestion.
- Slack, WhatsApp, and social-media support channels.
- Voice support.
- Native mobile applications.
- Advanced multilingual workflows.
- Fully autonomous consequential actions.
- Custom model training.
- Enterprise SSO.
- Usage-based customer billing.

The architecture must allow these capabilities to be introduced later.

## 22. Project deliverables

The completed project must provide:

- Production-ready web application.
- Documented backend API.
- Background worker service.
- MongoDB collections, validation, and indexes.
- Better Auth integration.
- Agent workflow and knowledge-retrieval system.
- Human approval and audit systems.
- Automated application tests and AI evaluations.
- Architecture and security documentation.
- Environment and deployment documentation.
- CI/CD pipeline.
- Administrator and user guides.
- Demo organization and representative sample data.

## 23. Acceptance criteria

The MVP is accepted when:

1. Users can register, verify their email, sign in, sign out, and recover access.
2. Administrators can invite members and assign roles.
3. Automated tests demonstrate that users cannot access another organization's data.
4. Customers can create, review, and respond to support tickets.
5. Support agents can manage tickets through the support workspace.
6. Administrators can upload and manage knowledge documents.
7. The AI workflow can triage a ticket and produce a grounded response draft.
8. Generated responses contain inspectable citations to authorized sources.
9. Unsupported or unsafe responses are rejected or flagged by quality review.
10. Sensitive actions cannot execute without the required human approval.
11. Approved simulated actions execute no more than once.
12. Agent runs, tool invocations, and approval decisions are auditable.
13. Critical product, authorization, and AI-evaluation tests pass.
14. Agreed AI-quality thresholds are achieved on the fixed evaluation dataset.
15. The application is responsive, accessible, monitored, documented, and deployable.

## 24. Guiding principle

> AI may investigate and recommend broadly, but its authority to act must remain narrow, explicit, permission-aware, and observable.
