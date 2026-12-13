# Product defense

These cases frame a product direction, not a claim that this prototype already integrates with a retailer or proves fraud. All sample locations, serials, inventory, and activity are synthetic.

## 1. Gray market visibility

**Problem.** A distributor can divert product across territory, but sell-in reports alone show shipment—not where a pack appears in consumers' hands.

**Approach.** Keep distributor and allocated region on the serial lineage from pallet down to unit. A consumer scan outside that allocation creates a region-mismatch signal that operations can group by distributor and investigate against shipment records. The prototype exposes the anomaly and lineage; it does not identify the person who diverted the stock.

**Data used.** Serial parentage, allocated_partner_id, allocated_region, scan region, and scan time.

**Trade-off.** Visibility depends on a scan and the reported region can be spoofed. A real rollout needs trusted location signals, distributor shipment reconciliation, privacy limits, and a human review before enforcement.

**Metric.** Out-of-region scan rate by distributor = unique serials scanned outside allocation / unique serials scanned for that distributor, tracked weekly. Segment by market and scan coverage so low participation is not mistaken for low diversion.

## 2. CRM and loyalty integrity

**Problem.** An outer QR can be copied and repeatedly used to collect loyalty value.

**Approach.** Separate public authenticity verification from a hidden in-pack claim code. Store only the claim-code hash and atomically set claimed_at under a row lock. The prototype awards a fixed 100 points once per serial.

**Data used.** Serial, claim-code hash, claim timestamp, and claim scan event.

**Trade-off.** The lite prototype has no account identity, daily account cap, points ledger, or real rewards. In production, bind claims to an authenticated account, apply per-account velocity limits, and retain a reversible points ledger; avoid treating one device or household as one person.

**Metric.** Valid claims per confirmed sale, alongside invalid/repeated claim attempts per 1,000 packs. Track both to catch friction as well as abuse.

## 3. Indomaret campaign attribution

**Problem.** A scan after purchase is correlated with exposure but does not show whether advertising caused incremental sell-through.

**Approach.** Use campaign-specific dynamic vouchers and an opt-in post-purchase scan incentive, then compare sell-through in matched rayon clusters with campaign exposure versus geo holdout. The prototype provides the scan and inventory event foundation; voucher issuance, retailer POS integration, and campaign assignment are design proposals only.

**Data used.** Campaign and voucher redemption, POS sell-through by store/rayon, dates, media exposure, and scan participation—aggregated to minimize personal data.

**Trade-off.** Geo experiments can be contaminated by cross-region shopping, uneven distribution, and concurrent promotions. Results support incremental lift estimates, not proof that a particular person saw an ad.

**Metric.** Incremental units per store-week in treatment versus matched holdout, with confidence intervals and a pre-registered test period. Report voucher redemption separately from lift.

## 4. POS split-brain

**Problem.** A store can sell a unit while offline even though an online order reserved the same SKU.

**Approach.** The physical offline sale wins during reconciliation. The prototype consumes the unit once, marks the overlapping online order needs_reallocation, releases that order's reservation, and records the serial, POS transaction, and resolution in sync_conflicts. Operations can then source another location or contact the customer.

**Data used.** Client transaction ID, store, serial/SKU, sale time, order lines, and reservations.

**Trade-off.** Customer impact remains possible; automatically rejecting an offline sale would contradict what already happened at the till. Reserve a per-channel store buffer and keep reallocation visible to an operator. The demo has no customer notification or alternate-location allocator.

**Metric.** Conflicts per 10,000 offline sales, plus median time from sync to successful reallocation and the share resolved before the promised delivery date.
