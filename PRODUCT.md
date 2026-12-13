# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Node.js 24, TypeScript, Fastify, PostgreSQL 16, Vite, and Tailwind CSS v4, as specified in the approved assignment plan.

## Users

- Consumers checking whether an MGMI supplement pack is authentic and whether its serial has already been scanned.
- Operations staff monitoring stock availability, scan anomalies, and offline/online sales conflicts across locations.
- Store cashiers recording sales while offline and synchronizing them when connectivity returns.

The plan treats all three user jobs as part of the demonstration; no single job was specified as the exclusive priority.

## Product Purpose

Demonstrate an omnichannel supplement operations workflow that ties product traceability to inventory safety and offline store sales. Success means a reviewer can run the prototype, see suspicious serial activity, reserve no more units than available under concurrent requests, and replay POS sync without consuming stock twice.

## Positioning

The prototype connects pack-level serial lineage, atomic location-level inventory reservations, and idempotent offline POS reconciliation in one reviewable flow. This is an assignment demonstration, not a claim of production capability or verified business results.

## Operating Context

The demo moves between a consumer verification screen, an operations command center, and a cashier POS screen. Sample records cover a warehouse, hub, two stores, one distributor, two SKUs, and one pallet → two cartons → ten units. A cashier may queue a transaction offline and retry synchronization.

## Capabilities and Constraints

- Verify a serial and record scan history; flag travel above 900 km/h, region mismatch, or repeated scans as anomalies.
- Claim loyalty points using a hidden in-pack code, once per serial. The prototype awards a fixed 100 points and has no user account or daily account cap.
- Reserve order stock atomically, support pay/fulfill/cancel transitions, and use an idempotency key for order creation.
- Synchronize offline POS transactions idempotently. An already completed offline sale wins a conflict; the overlapping online order is marked for reallocation.
- Inspect stock, days-of-inventory estimates, flagged scans, and sync conflicts in one command-center endpoint.
- No authentication, ORM, frontend framework, real payment, retailer integration, geocoding, alternate-location allocator, customer messaging, or production-grade fraud adjudication.
- All demo business data and outcomes are synthetic. Scan coordinates and regions are caller-supplied signals, not proof of identity or location.

## Evidence on Hand

The assignment plan is the only product brief. No real customer, retailer, health outcome, sales benchmark, regulatory approval, or brand asset was supplied. Any records shown in this prototype are illustrative and synthetic.

## Product Principles

1. Never reserve more sellable stock than the database says is available.
2. Preserve pack-level provenance so every anomaly can be investigated against a trace.
3. Treat fraud signals as review inputs, not as proof or an automatic accusation.
4. A sale already completed offline must be reconciled and made visible rather than silently discarded.
