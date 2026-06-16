# multi-supplier-order-router

An HTTP service that routes a multi-item order to the supplier(s) that can fulfill it, balancing feasibility, fewer shipments, supplier quality, and local-vs-mail-order preference. Supplier and product data are loaded once at startup from the CSV files in `data/`.

## Build

```sh
docker build -t order-router .
```

(Local alternative: `npm ci && npm run build`.)

## Run

```sh
docker run -p 3000:3000 order-router
```

(Local alternative: `npm start`.) The service listens on `PORT` (default `3000`).

## Test

- Unit/integration tests: `npm test`
- Sample orders: with the service running, `npm run sample` POSTs the three `data/sample_orders.json` orders and prints each routing decision. Orders routed to an unrated supplier log a warning and route with an assumed score of 5 — this is intentional (see Deferred Questions), not a failure.
- `curl` example:

```sh
curl -X POST http://localhost:3000/api/route \
  -H "Content-Type: application/json" \
  -d '{"order_id":"ORD-EXAMPLE","customer_zip":"10015","mail_order":false,"items":[{"product_code":"WC-STD-001","quantity":1},{"product_code":"OX-PORT-024","quantity":1}]}'
```

`POST /api/route` always returns HTTP 200; the `feasible` field signals whether routing succeeded.

## Implementation Process

1. Create implementation plan
1. When the requirements are unclear, make decisions to get to an MVP.

## Configuration

The service reads two environment variables at boot (defaults documented here):

- `PORT` — HTTP port to listen on. Default: `3000`.
- `RATING_SIMILARITY_THRESHOLD` — two ratings within this many points are "similar," so a local supplier wins the tiebreak over a mail-order one. Default: `1`.

## Deferred Questions

- Exact category-matching rules (fuzzy/synonym matching) need to be clarified for the next iteration. Implemented lowercase and trim to unblock the current iteration
- Final deterministic tiebreaker → supplier file order (position in `suppliers.csv`). Implemented for simplicity; should be revisited with stakeholders.
- Discuss if it is intended that fewer shipments may force a much lower-rated supplier
- What value should the "Ratings are similar" threshold be configured as (e.g. RATING_SIMILARITY_THRESHOLD, default to a documented value). Two ratings within the threshold are "similar," and local wins the tiebreak. Unrated suppliers participate using their assumed score of 5 (see the unrated decision below).
- How unrated suppliers are handled may unfairly favor or disfavor new suppliers; the assumed value must be revisited with stakeholders. To unblock for now, setting UNRATED_ASSUMED_SCORE = 5
- The `priority` and `notes` fields present on the sample orders are not utilized by the router. Discuss with stakeholders whether they should be (e.g. should a `rush` priority change routing behavior).

## Future State

1. Implement an LLM
1. Set configureable confidence thresholds
1. If the order processing confidence level exceeds the threshold, process the order
1. Else, send for further review
