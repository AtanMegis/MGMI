# MGMI product-engineering prototype

Prototype for serial verification and anti-fraud signals, concurrency-safe stock reservations, and idempotent offline POS reconciliation. All bundled data is synthetic.

## Run locally

Requirements: Node.js 24+, npm, and Docker Desktop (or Docker Engine) with Compose.

Install dependencies once, then start the database, API, and web UI together:

~~~sh
npm install
npm run dev
~~~

Open http://localhost:5173. The API is at http://localhost:3000; Vite proxies /api requests to it. The app uses the mgmi database and the tests use mgmi_test, so running tests leaves the demo data alone. If you need custom values, copy .env.example to .env before starting. If ports 3000 or 5173 are already taken, run `PORT=3100 VITE_PORT=5300 API_PROXY_TARGET=http://127.0.0.1:3100 npm run dev` and open http://localhost:5300. To reset both databases and re-run schema/seed scripts on a fresh volume:

~~~sh
docker compose down -v
docker compose up -d
~~~

The down -v command deletes the local prototype database volume. To inspect it:

~~~sh
docker compose ps
docker compose logs -f db
docker compose exec db psql -U mgmi -d mgmi
~~~

## Verify

~~~sh
npm test
npm run build
~~~

Integration tests use the real mgmi_test PostgreSQL database. They cover 50 concurrent orders against stock 10, serial status cascades, Jakarta–Medan anomaly detection, POS transaction replay, and offline/online conflict handling.

## Demo paths

- **Cek Keaslian:** MGMI-BAL-0001 is authentic on the first scan and previously verified on the second. MGMI-BAL-0004 scanned from Sumatera Utara is flagged as out of region.
- **Klaim loyalty:** serial MGMI-BAL-0001, hidden demo code MGMI-CLAIM-001. The claim is refused until the unit is sold through Kasir POS, then accepted once.
- **Command Center:** review ATP, low-stock rows, scan anomalies, and sync conflicts; the stock simulation sends 50 concurrent reservations against the store's free stock and releases them afterwards.
- **Kasir POS:** while offline, press "Habiskan stok lewat order online" and queue a sale; go online and sync. The sale is kept and the latest web order appears in the conflict list. "Sync ulang" shows an idempotent replay.

## API outline

- GET /verify/:code?lat=&lng=&region=
- POST /claims with { code, claim_code }
- POST /orders with Idempotency-Key and { location_id, lines }
- POST /orders/:id/pay, /fulfill, /cancel
- POST /serials/:code/transition with { to, actor }
- POST /pos/sync with { transactions }
- GET /command-center/stock

See ARCHITECTURE.md for the data model and concurrency decisions, and PRODUCT_DEFENSE.md for the four product cases and their measurable trade-offs.
