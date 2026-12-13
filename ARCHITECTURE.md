# Architecture

## Scope

MGMI is a single-process prototype for three operational moments: a consumer verifies a serial, operations staff protect and inspect inventory, and a store reconciles offline POS sales. It uses one PostgreSQL database and deliberately keeps business-critical SQL visible in the API. Authentication, real payment, geocoding, distributor integrations, and production deployment are outside this lite assignment.

## Components and request paths

~~~mermaid
flowchart LR
  Consumer[Consumer browser] -->|GET verify / POST claim| API[Fastify API :3000]
  Ops[Operations browser] -->|GET command-center stock| API
  POS[Cashier browser + localStorage outbox] -->|POST POS sync| API
  API -->|parameterized SQL + transactions| PG[(PostgreSQL 16)]
  Web[Vite + TypeScript + Tailwind v4 :5173] -->|/api proxy| API
  Web --> Consumer
  Web --> Ops
  Web --> POS
~~~

The API is a modular monolith: route modules share a pg pool and transaction helper. Vite serves the browser application and proxies /api to Fastify in development. PostgreSQL is the only container; Node and Vite run directly on the host.

## Serial verification and lineage

~~~mermaid
sequenceDiagram
  participant C as Consumer
  participant A as Fastify
  participant D as PostgreSQL
  C->>A: GET /verify/:code (optional coordinates and region)
  A->>D: Load serial/product + latest verification scan
  A->>A: Check unit status, travel speed (>900 km/h), region
  A->>D: Insert scan_event with flag/reason
  A->>D: Read serial_events history
  A-->>C: authentic / previously_verified / suspected + trace
~~~

serials.parent_code represents pallet → carton → unit lineage. A recursive CTE loads and locks a requested serial and all descendants before a transition. Every row must permit the same transition in the single state map in src/domain/serialStateMachine.ts; status changes and serial_events inserts commit together or roll back together. Claims hash the submitted hidden code with SHA-256 and lock the serial row, so the same serial can be claimed only once. A claim is accepted only after the unit is recorded as sold; an earlier attempt with a valid code is logged as a claim_before_sale anomaly. A unit that is quarantined, flagged or not yet released is never reported authentic, a repeat scan alone is reported as previously_verified, and the first consumer scan of a sold unit moves it to verified. This demo awards a fixed 100 points and has no user account or per-account daily cap.

## Data model

~~~mermaid
erDiagram
  LOCATIONS ||--o{ STOCK : holds
  SKUS ||--o{ STOCK : counts
  SKUS ||--o{ SERIALS : identifies
  LOCATIONS ||--o{ SERIALS : locates
  SERIALS ||--o{ SERIALS : contains
  SERIALS ||--o{ SERIAL_EVENTS : audits
  SERIALS ||--o{ SCAN_EVENTS : observes
  LOCATIONS ||--o{ ORDERS : fulfills
  ORDERS ||--|{ ORDER_LINES : contains
  SKUS ||--o{ ORDER_LINES : sells
  LOCATIONS ||--o{ POS_TRANSACTIONS : receives
  POS_TRANSACTIONS ||--o{ SYNC_CONFLICTS : causes
  SERIALS ||--o{ SYNC_CONFLICTS : identifies
  ORDERS ||--o{ SYNC_CONFLICTS : reallocates
~~~

PostgreSQL constraints enforce non-negative stock and reserved + quarantine <= on_hand. Serial and order statuses are checked at the database boundary as well as in application logic. The seed is synthetic and includes two SKUs, a warehouse, hub, two stores, distributor, and one 1-pallet → 2-carton → 10-unit hierarchy.

## Concurrency and idempotency

- **Order reservation:** one conditional UPDATE stock ... WHERE on_hand - reserved - quarantine >= qty RETURNING ... per SKU. Each order transaction processes SKU IDs in sorted order to reduce deadlock risk. A failed line rolls back the whole order. Reusing an Idempotency-Key with the same line items returns the original order; a changed payload is rejected.
- **Order lifecycle:** pay is a conditional reserved → paid update. Fulfillment atomically decrements both on_hand and reserved. Cancellation locks the order row and releases its reservations; a needs_reallocation order can be cancelled without releasing twice. The database check is a final invariant guard.
- **Serial lifecycle:** conditional updates and the recursive row lock prevent invalid or duplicate transitions. Audit records share the same transaction.
- **POS sync:** each client_txn_id is a unique key. INSERT ... ON CONFLICT DO NOTHING RETURNING detects replay; an existing result is returned without touching inventory again. Each sale runs in its own database transaction, so a rejected one does not block the others.
- **Offline/online conflict:** a store sale that occurred offline is accepted. Online orders are touched only when no free unit is left: the latest unpaid order (then the latest paid one) changes to needs_reallocation, its reservations are released, and a sync_conflicts record is written.
- **Test isolation:** the demo uses the mgmi database; automated tests truncate and use mgmi_test.

## Prototype boundaries

The serial verifier trusts optional coordinates and region supplied by the caller; it does not geocode, authenticate a scan, or prove consumer identity. The 900 km/h rule is an anomaly signal, not a fraud verdict. Region mismatch is also a signal. Production should use trusted location context, rate limits, privacy controls, account-bound claims, channel stock buffers, and an operator-reviewed resolution workflow. The command-center days-of-inventory estimate uses the last seven days of POS-synced units and is null when no sales are observed.
