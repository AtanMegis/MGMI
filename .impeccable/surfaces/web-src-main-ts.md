---
version: 1
slug: "web-src-main-ts"
primary_target: "web/src/main.ts"
related_targets: ["web/src/views/verify.ts","web/src/views/pos.ts"]
---

# MGMI operations prototype

Scope: one responsive web application with three linked jobs. The Command Center is the primary operations surface; verification and cashier POS are sibling routes in the same shell.

Audience and task: consumers inspect authenticity and trace history; operations staff compare location inventory, act on scan anomalies, and resolve sync conflicts; cashiers queue a completed sale offline and synchronize it safely.

Proof and constraints: synthetic data only. The UI must show physical, reserved, quarantined, ATP, days of inventory, low-stock state, serial trace, fraud signals, and sync conflicts. Keep controls standard, content legible, status named as well as colored, and motion restrained. No authentication, unverified health claims, or real customer/retailer evidence.

## Direction contract

THESIS: Make inventory and provenance read as one connected operational record, not a stack of detached hero cards.

OWN-WORLD: White specimen paper (#FAFAF8), ink black (#0D0D0D), cobalt accent (#1E40AF), soft neutral surface (#F0F0EE), and hairline dividers (#D8D8D6). Use a genuine variable sans for prominent values, tabular numerals, strict baselines, and small monospace labels. The single signature move is a live weight-axis control that adjusts the hierarchy of data values and shows its numeric axis readout.

STORY: Operators see which stock can be promised, where the serial came from, and which signal needs human review. Consumers can inspect an authentic or suspicious serial. Cashiers can sync a sale twice without duplicating its inventory effect.

FIRST VIEWPORT: A conventional left navigation rail and familiar top header frame a Command Center title. Place compact operational counts above a dense, aligned stock table; place the latest scan signals in a separate adjacent region. Show one labeled trace path only where provenance is relevant. Put the weight-axis slider with its live numeric readout in the header controls; it changes emphasis for large data values without changing status meaning or body-copy legibility.

FORM: Catalog challenger Variable Type Specimen, adopted explicitly via “Adopt anyway”; first of six fresh challenger cards in this round; seed:d43bbe316ce543e2.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
