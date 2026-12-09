# Public Technical Specification — Sumé Project

## 1. System Overview and Purpose

**Sumé** is a Progressive Web App (PWA) engineered for agricultural data governance and spatial management of soil quality in the Carajás region (Pará, Brazil). The platform structures, standardizes, and provides public transparency regarding soil acidity, fertility, and chemical composition across rural properties. It supports public policy decision-making for agricultural input distribution (such as limestone) and technical assistance provided by municipal authorities and EMATER.

The platform is founded upon three operational pillars:

- **Resilient Field Data Ingestion**: Operates under an **Offline-First** architecture enabling extension agents to collect data in rural areas with low or zero network connectivity.
- **Technical Governance and Auditing**: Enforces data validation by professional agronomists before public consolidation.
- **Anonymized Territorial Observatory**: Provides a public spatial visualization aggregated by hexagonal cells (Uber H3), guaranteeing full compliance with Brazilian Data Protection Law (LGPD — Law No. 13,709/2018).

---

## 2. Overall System Architecture (Three-Tier Monolith)

The system follows a classical Three-Tier Architecture implemented as a high-cohesion, low-coupling monolithic service, organized as a full-stack TypeScript monorepo workspace (`apps/api`, `apps/web`, `packages/database`):

- **Presentation Layer (Client / Frontend PWA)**: Executes directly on the user's device (web browser or installed PWA on smartphones/tablets). Located in `apps/web` and built with Next.js/React (TypeScript) and Tailwind CSS, presenting a responsive pt-BR user interface. The frontend code is organized as `src/app` (App Router), `src/components` (UI and map controls), `src/lib` (Dexie database, sync engine, and H3 utilities), and `src/services` (API client and interceptors). Handles field data capture, temporary local storage via browser-native _IndexedDB_ (using Dexie.js), and spatial map rendering.
- **Application Layer (Server / Backend API)**: A monolithic REST API located in `apps/api`, developed in Node.js using NestJS (TypeScript). Encapsulates business rules, DTO validation, user authentication/authorization, and geographic coordinate conversion to the Uber H3 hexagonal system. The client interacts with this layer exclusively via secure HTTPS endpoints.
- **Data Layer (Persistent Database)**: Relational PostgreSQL database extended with PostGIS for spatial operations, provisioned through the PostgreSQL + PostGIS container defined in `docker-compose.yml` and accessed through the Prisma ORM (shared schema, migrations, and seeds in `packages/database/prisma`). Enforces physical isolation between personally identifiable information (PII) and technical agronomic data. Accepts connections exclusively from the Application Layer, and all credentials and connection strings are supplied via environment variables (`process.env`) and never committed to the repository.

---

## 3. Functional Requirements (FRs)

### FR01 — Soil Sample & Management Ingestion

- **Description**: Allows extension agents to record chemical soil analysis data (pH levels, acidity, aluminum, and nutrient concentrations), attach technical reports, and capture GPS geographic coordinates at the sampling location.
- **Actors**: Extension Agents, Field Technicians, and Agronomists.
- **Acceptance Criteria**: The form must allow data submission and local storage even when the device is disconnected from the internet.

### FR02 — Farmer & Property Registration

- **Description**: Enables authenticated users to register and update farmer profile information (Full Name, Tax ID / CPF/CNPJ, Contact Info, and Property Name).
- **Actors**: Extension Agents and System Administrators.
- **Acceptance Criteria**: Personal identifying data (`Farmers`) must be stored in tables physically segregated from technical soil data (`SoilSamples`), with access restricted to authorized administrative roles.

### FR03 — Technical Audit & Sample Approval

- **Description**: Provides a management dashboard for agronomists to review pending soil samples and transition their audit state (`PENDING_VALIDATION`, `APPROVED`, or `REJECTED`).
- **Actors**: Agronomists and Technical Auditors.
- **Acceptance Criteria**: Only samples with an `APPROVED` status can be aggregated into statistical calculations and displayed on the public map.

### FR04 — Territorial Observatory Visualization (H3 Map)

- **Description**: Displays an interactive public map rendering the H3 hexagonal grid, showcasing regional averages for soil acidity and fertility indicators.
- **Actors**: General Public, Farmers, Public Managers, and Researchers.
- **Acceptance Criteria**: Public observatory endpoints must never join or return `Farmers` (PII) fields, and no exact GPS coordinates, property boundaries, or individual farmer identities shall be exposed on the public map.

### FR05 — Agronomic Indicator Filtering

- **Description**: Allows users to filter the Territorial Observatory by pH range, sampling date intervals, and validation status.
- **Actors**: All user profiles.
- **Acceptance Criteria**: The map must dynamically update hexagonal aggregations in real-time based on the applied filter parameters.

---

## 4. Non-Functional Requirements (NFRs)

- **NFR01 — Offline Availability & Resilience (Offline-First)**: The PWA must support continuous form entry in zero-connectivity environments, utilizing IndexedDB via Dexie.js to manage local synchronization queues with idempotent batch retries to `POST /api/v1/samples/batch`.
- **NFR02 — Privacy & Data Protection (LGPD Compliance)**: The system enforces Privacy by Design, maintaining structural decoupling between personally identifiable information (PII, `Farmers`) and publicly visible soil quality data (`SoilSamples`).
- **NFR03 — Access Control & Governance (RBAC)**: Authentication uses a dual-token scheme: short-lived JWT access tokens (15–30 minutes) sent via the `Authorization: Bearer` header, plus long-lived refresh tokens (7 days) stored in `HttpOnly`, `SameSite`, `Secure` cookies and recorded in the `RefreshToken` table for revocation. Passwords are hashed exclusively with `argon2id`. All creation, modification, and audit endpoints are protected by NestJS `JwtAuthGuard` and `RolesGuard` (e.g., `@Roles('AGRONOMIST', 'ADMIN')`).
- **NFR04 — Performance & Resource Efficiency**: The backend API container must maintain a lightweight memory footprint (under 128 MB RAM per instance) and deliver responses under 200 ms latency for public observatory queries.
- **NFR05 — Portability & Cross-Platform**: The frontend interface must be fully responsive, operating seamlessly across modern web browsers on Android, iOS, Windows, and Linux devices.

---

## 5. Internal Server Architecture (Vertical Slice Architecture)

The backend API is structured using **Vertical Slice Architecture (VSA)** within a modular NestJS monolith. Code is organized around distinct domain use-cases (slices) rather than technical layers:

- `apps/api/src/modules/samples/`: Vertical slice handling soil sample ingestion, idempotent batch sync, and technical audit workflows.
- `apps/api/src/modules/farmers/`: Vertical slice dedicated to the secure management of farmer profile data (PII).
- `apps/api/src/modules/observatory/`: Vertical slice focused on spatial data aggregation and public H3 hexagonal index generation.
- `apps/api/src/common/`: Cross-cutting concerns including authentication guards (`JwtAuthGuard`, `RolesGuard`), response interceptors, exception filters, and middleware.
- `apps/api/tests/`: Integration and end-to-end tests covering the vertical slices.
- `packages/database/`: Shared Prisma schema, migrations, and seeds consumed by the API.

All slices follow mandatory test-driven development (unit and integration tests), enforce TypeScript `strict: true`, and keep controllers thin with business logic residing in services.

---

## 6. Data Flow & API Integration

### Field Ingestion & Synchronization Flow (FR01)

1. **Field Capture**: The extension agent submits the form on the PWA. If offline, the application persists the payload in local _IndexedDB_.
2. **Sync Trigger**: Upon network restoration (`window.ononline`), the sync engine dispatches an idempotent batch request to `POST /api/v1/samples/batch`.
3. **API Processing**: The backend validates the access token, computes the corresponding H3 index string from the coordinates, and persists the record via Prisma with `PENDING_VALIDATION` status.

### Public Observatory Query Flow (FR04 / FR05)

1. **Client Request**: The browser requests the public spatial layer via `GET /api/v1/observatory/h3`.
2. **Spatial Processing**: The API executes an aggregated, type-safe Prisma query over PostGIS, filtering exclusively for `status = APPROVED` and grouping average acidity values by `h3_index`; the `Farmers` table is never joined and exact coordinates are never returned.
3. **Polygon Rendering**: The client receives a JSON payload containing H3 index keys and average metrics, converting them into visual hexagonal polygons on Leaflet.js via the `h3-js` library.

---

## 7. Technology Stack

| Layer             | Technology / Library          | System Role                               |
| :---------------- | :---------------------------- | :---------------------------------------- |
| **Frontend UI**   | Next.js / React (TypeScript)  | Responsive user interface & PWA           |
| **Styling**       | Tailwind CSS                  | Utility-first responsive styling          |
| **Local Storage** | Dexie.js (IndexedDB)          | Client-side persistence for Offline-First |
| **Maps & H3**     | Leaflet.js + `h3-js`          | Interactive map rendering & H3 indexing   |
| **Backend API**   | Node.js + NestJS (TypeScript) | Monolithic REST API & business logic      |
| **ORM**           | Prisma                        | Type-safe data access, migrations & seeds |
| **Database**      | PostgreSQL + PostGIS          | Relational & spatial data storage         |

---

## 9. Scope (MVP)

| Feature              | MVP Scope                                                  |
| :------------------- | :--------------------------------------------------------- |
| **Field Collection** | PWA with Offline-First support via IndexedDB & auto-sync   |
| **Agronomic Audit**  | Manual approval dashboard for certified agronomists (RBAC) |
| **Privacy & LGPD**   | Structural database table segregation for PII              |
| **Spatial Mapping**  | Aggregated H3 hexagonal layer rendering via Leaflet.js     |
