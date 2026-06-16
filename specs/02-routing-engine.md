# Plan 02 — Routing Engine

> Part 2 of 4 implementation plans for the Multi-Supplier Order Router.
> Stack: Node + TypeScript + Express. Depends on Plan 01 (normalized data).

## Goal

A **pure function** that takes a normalized order, the supplier list, and the product lookup, and
returns a routing decision. No Express, no file I/O, no globals — this is what makes the routing
logic unit-testable in isolation and is the highest-value part of the exercise.

```typescript
route(order, { suppliers, productsByCode, config }) -> RoutingDecision
```

## Scope (in spec)

Implement routing that considers, and optimizes in this exact priority order:

1. **Feasibility** — only route to suppliers who can actually fulfill the item.
2. **Customer experience** — fewest shipments (consolidate onto one supplier when possible).
3. **Quality** — prefer higher customer-satisfaction rating.
4. **Geographic preference** — prefer local over mail-order when ratings are similar.

Output: which items go to which suppliers, each item carrying its resolved `category` and a
`fulfillment_mode` of `local` or `mail`.

## Eligibility (per item)

An item maps to a category via the product lookup. A supplier is **eligible** for that item when:

- the supplier handles the item's (normalized) category, **AND**
- geographic/mail rule passes:
  - `mail_order === false` → supplier must `servesZip(customer_zip)`.
  - `mail_order === true` → eligible = `servesZip(customer_zip)` **OR** `canMail` (see the resolved
    mail-order-scope decision below).

If **any** item has zero eligible suppliers, the order is infeasible (see "All-or-nothing").

## Consolidation algorithm (priority 2 → 3 → 4)

Greedy set-cover tuned to the priority order:

1. Among suppliers eligible for at least one still-unassigned item, score each by:
   1. number of unassigned items it can cover (more is better → fewest shipments),
   2. then rating (higher is better),
   3. then locality preference (local over mail) **only when ratings are "similar"**,
   4. then the final deterministic tiebreaker.
2. Pick the top supplier, assign every unassigned item it can cover, remove them, repeat until all
   items are assigned.

This naturally minimizes supplier count first, then quality, then locality — matching the spec.

## Resolved decisions baked into this plan

- **Priority order is strict.** Always minimize shipment count first; rating only differentiates
  among equal-count options. **Code comment (open question):** "discuss if it is intended that fewer
  shipments may force a much lower-rated supplier."
- **"Ratings are similar" threshold → configurable via env variable** (e.g.
  `RATING_SIMILARITY_THRESHOLD`, default to a documented value). Two ratings within the threshold are
  "similar," and local wins the tiebreak. Unrated suppliers participate using their assumed score of
  `5` (see the unrated decision below).
- **Final deterministic tiebreaker → input/file order.** When feasibility, shipment count, rating,
  and locality are all equal, keep the order suppliers appear in the source CSV. **Code comment
  (open question):** this needs to be addressed for the next iteration (file order is incidental).
- **Quantity → pass-through only.** `quantity` is echoed on each routed item; no stock/capacity is
  modeled (no capacity data exists in the inputs). **Log a warning** when routing so it is visible,
  and document that capacity must be addressed in a future iteration.
- **Mail-order scope (`mail_order === true`) → national + local (decided).** Eligible = supplier
  `servesZip(customer_zip)` **OR** `canMail`. Label each routed item `local` if the chosen supplier
  serves the ZIP, else `mail`. Chosen because it is the only reading under which priority 4 (prefer
  local over mail when ratings are similar) is implementable, and it matches the `local`/`mail`
  labeling. **Code comment required at the eligibility site:** document *both* interpretations so the
  alternative stays visible for stakeholder discussion —
  - *National only* — eligible = `canMail` suppliers only; everything labeled `mail`; local-only
    suppliers (serve the ZIP but `canMail === false`) are dropped.
  - *National + local* (**implemented**) — eligible = `servesZip` OR `canMail`; label `local` when the
    supplier serves the ZIP, else `mail`.

## Open questions captured here

- **Unrated suppliers (`"no ratings yet"`) → assume a score of `5` and log a warning.** Treat an
  unrated supplier as rating `5` for all scoring/tiebreak comparisons, and **log a warning** whenever
  an unrated supplier is considered so the assumption is visible. Add a code comment that **this must
  be discussed with stakeholders: how unrated suppliers are handled may unfairly favor or disfavor new
  suppliers** (excluding them protects customers from unknown quality but penalizing them does the
  reverse; assuming a mid score is a neutral placeholder). This keeps every sample order producing a
  routing decision rather than erroring; the assumed value must be revisited once stakeholders respond.

## Output shape (per spec)

```json
{
  "feasible": true,
  "routing": [
    {
      "supplier_id": "SUP-005",
      "supplier_name": "Respiratory Care Co Co",
      "items": [
        { "product_code": "WC-STD-001", "quantity": 1, "category": "wheelchair", "fulfillment_mode": "local" }
      ]
    }
  ]
}
```

Infeasible case is owned by Plan 03 (validation) and the "All-or-nothing" rule:

- **All-or-nothing.** If any item cannot be routed, return `feasible: false` and route nothing. The
  error message must **explicitly state that the correct behavior needs to be discussed**.
  **Documented fallback:** if no response within 5 hours, implement "route what's possible" in the
  next iteration.

## Definition of done

- Pure `route()` function with no I/O dependencies.
- Unit tests: single-supplier consolidation; forced two-supplier split; rating tiebreak; local-vs-mail
  tiebreak at/above threshold; infeasible item → all-or-nothing; unrated supplier scored as `5` with a
  logged warning.
- All three `sample_orders.json` orders produce deterministic, explainable output.
