# AGENTS.md

> **Primary Direction & Source of Truth**: All domain rules, functional requirements (FR01–FR05), non-functional requirements (NFR01–NFR05), and business scope MUST strictly align with `SPEC.md`.

---

## 1. Technology Stack

- TypeScript;
- React;
- Node.js;
- NestJS;
- Next.js;
- Dexie.js;
- Tailwind CSS;
- Prisma ORM;
- Leaflet.js + `h3-js`;
- PostgreSQL + PostGIS.

---

## 2. Project Structure

The repository follows a clean Full-Stack TypeScript monorepo workspace:

```text
sume/
 ├── apps/
 │    ├── api/                    # NestJS Monolithic Backend
 │    │    ├── src/
 │    │    │    ├── modules/      # Vertical Slices (Feature Modules)
 │    │    │    │    ├── samples/ # FR01 & Audit (Controller, Service, DTOs, Tests; planned)
 │    │    │    │    ├── farmers/ # FR02 & PII Management (Controller, Service, DTOs, Tests; planned)
 │    │    │    │    ├── observatory/ # FR04/FR05 H3 Aggregation (Controller, Service, Tests; planned)
 │    │    │    │    ├── auth/    # NFR03 dual-token auth, User/RefreshToken (planned)
 │    │    │    │    └── health/  # Public liveness + DB/PostGIS check
 │    │    │    ├── common/       # Guards (RBAC), Prisma service, Interceptors, Filters, Middleware
 │    │    │    └── main.ts
 │    │    └── tests/              # Integration & E2E Tests
 │    └── web/                    # Next.js Frontend (PWA - pt-BR UI)
 │         ├── src/
 │         │    ├── app/          # Next.js App Router
 │         │    ├── components/   # UI Components & Map Controls
 │         │    ├── lib/          # Dexie.js DB, Sync Engine, H3 Utilities
 │         │    └── services/     # API Client & Axios/Fetch Interceptors
 ├── packages/
 │    └── database/               # Shared Prisma schema, config & migrations
 │         └── prisma/
 │              ├── schema.prisma
 │              └── seed.ts        # planned
 ├── docker-compose.yml           # PostgreSQL + PostGIS container config
 └── SPEC.md                      # Public Technical Specification (Source of Truth)
```

> **Repository status**: `apps/web` currently contains a Vite + React scaffold.
> The target remains Next.js (see `SPEC.md`); migrating it is a separate,
> tracked task. Do not assume App Router files exist until that migration lands.

When auth lands, the `User` and `RefreshToken` models belong in
`packages/database`, not in the API slice.

---

## 3. Architecture Rules

1. **Vertical Slice Architecture (VSA)**:
   - Organize backend features inside `apps/api/src/modules/{feature_name}/`.
   - Each slice MUST contain its own Controllers, Services, DTOs, Repository interactions, and Unit/Integration tests.
   - Cross-module dependencies are forbidden unless explicitly shared via injectable NestJS modules or shared utilities in `src/common/`.
2. **Mandatory Test-Driven Development (TDD)**:
   - **TDD is strictly required** for all backend business logic and frontend utility engines.
   - **Workflow**:
     1. Write a failing test (RED) defining the expected behavior, edge cases, and failure modes.
     2. Write the minimum code required to pass the test (GREEN).
     3. Refactor the code for clean OOP, readability, and performance while keeping tests passing (REFACTOR).
   - Pull requests or completed tasks without accompanying unit/integration tests WILL BE REJECTED.
3. **Object-Oriented Programming (OOP) Principles**:
   - Enforce strong typing, encapsulation, explicit DTOs (`class-validator` / `class-transformer`), and Dependency Injection.
   - Controllers MUST stay thin (routing & validation only); business logic MUST reside in Services.
4. **Offline-First Synchronization**:
   - Frontend mutations MUST write to local Dexie.js (IndexedDB) first when offline.
   - Background sync logic MUST handle batch retries idempotently (`POST /api/v1/samples/batch`).

---

## 4. Security Requirements

1. **Password Hashing**:
   - MUST use **`argon2id`** via the `argon2` package.
   - Plain MD5, SHA-1, SHA-256, or raw bcrypt without memory-hard parameters are STRICTLY PROHIBITED.
2. **Dual-Token Authentication (AuthN)**:
   - **Access Token**: Short-lived JWT (15–30 minutes expiration) sent in `Authorization: Bearer <token>` header.
   - **Refresh Token**: Long-lived token (7 days) stored securely in `HttpOnly`, `SameSite`, `Secure` cookies or encrypted payload.
   - **Revocation**: Refresh Tokens MUST be recorded in the `RefreshToken` database table. Logging out or revoking a session MUST delete the database record.
3. **Role-Based Access Control (RBAC - AuthZ)**:
   - All non-public endpoints MUST be protected by NestJS `JwtAuthGuard` and `RolesGuard` (`@Roles('AGRONOMIST', 'ADMIN')`).
4. **LGPD & PII Isolation**:
   - The `Farmers` table (containing Name, Tax ID/CPF, Contact) MUST be physically separated from `SoilSamples`.
   - Public Observatory endpoints (`/api/v1/observatory/h3`) MUST NEVER join or return fields from the `Farmers` table or expose exact GPS coordinates.
5. **Zero Secrets in Repository**:
   - `.env` files MUST NEVER be committed to Git. All secrets MUST be loaded via environment variables (`process.env`).

---

## 5. Prohibitions

AI Agents operating on this codebase **MUST NOT**:

- Do not commit `.env`, credentials, API keys, or database connection strings to Git.
- Do not join `Farmers` (PII) data into public Observatory endpoints or expose exact lat/long on public maps.
- Do not write code without writing unit/integration tests first (Violates mandatory TDD).
- Do not use `bcrypt`, `md5`, or plain text for password hashing — use `argon2id` exclusively.
- Do not use single long-lived JWTs without a Refresh Token mechanism.
- Do not bypass NestJS DTO validation or use `any` type in TypeScript (`strict: true` is enforced).
- Do not write raw SQL strings when Prisma ORM models and type-safe queries can be used.
- Do not place business logic inside NestJS Controllers or Next.js Page components.
- Do not modify core architecture decisions in `SPEC.md` without explicit human authorization.
- Do not implement without explicit authorization (e.g. yes, proceed).

Git operations are governed by §6 (Commit Discipline).

---

## 6. Commit Discipline

- `develop` must exist on `origin`. If it does not, stop and ask the user to create it. Never create or push a remote branch.

The agent may run read-only inspection (git status, git diff, git log, git branch, git remote -v), synchronization (git fetch, git pull), and branch work (git checkout, git switch, git checkout -b).

Commits are the user's responsibility. The agent never runs git commit, git push, git merge, git rebase on shared branches, or any command that opens or edits a PR. Instead, the agent proposes a commit message and the exact list of files to stage.

A single task may require multiple atomic commits. Split the work in dependency order — normalization, dependencies/lockfile, schema/migrations, seeds, shared primitives, guards, services + unit tests, bootstrap/module wiring, controllers + e2e, docs, CI — with one concern per commit, tests in the commit they cover, and `package.json` together with `package-lock.json`. Keep every diff reviewable and split it further when it mixes unrelated areas or exceeds roughly 300 meaningful lines (excluding lockfiles and generated code). For each commit, state the ordinal, subject/body, exact file paths and verification command, then confirm with `git show --stat HEAD` after it lands.

## 7. Completion Report Requirements

Upon finishing any assigned feature, refactoring, or bug fix, agents MUST output a standardized **Completion Report** summarizing their work:

```markdown
### 📋 Agent Completion Report

1. **Task Summary**: Concise summary of what feature/fix was implemented.
2. **TDD Cycle Verification**:
   - RED: Failing test written & verified.
   - GREEN: Implementation written & passed.
   - REFACTOR: Code cleaned & verified.
3. **Modified & Created Files**: List of exact relative file paths changed or added.
4. **Test Results**: Output summary of test suite execution (e.g., `npm run test` status, pass counts).
5. **Security & LGPD Audit**: Confirmation that no secrets were exposed, PII isolation remains intact, and argon2id / dual-token auth was maintained.
6. **Next Steps / Hand-off**: Recommended follow-up tasks for human review or subsequent agents.
```
