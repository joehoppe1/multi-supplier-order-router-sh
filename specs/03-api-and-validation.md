# Plan 03 — API & Validation Layer

> Part 3 of 4 implementation plans for the Multi-Supplier Order Router.
> Stack: Node + TypeScript + Express. Depends on Plan 01 (data) and Plan 02 (routing engine).

## Goal

Expose the routing engine over HTTP exactly as the spec requires: a single `POST /api/route`
endpoint that validates input, calls the pure `route()` function, and serializes the result.

## Scope (in spec)

- One endpoint: `POST /api/route`.
- Accept an order with multiple line items.
- Validate the request and return `{ feasible: false, errors: [...] }` on bad input.
- **Always return HTTP 200**, even on validation failure or infeasible routing — `feasible` is the
  success signal, never the HTTP status code.

No auth, no rate limiting, no other endpoints (out of spec). A trivial health check (`GET /health`)
is *optional* and would be additional scope — not added unless requested.

## Request shape (per spec)

```json
{
  "order_id": "ORD-EXAMPLE",
  "customer_zip": "10015",
  "mail_order": false,
  "items": [
    { "product_code": "WC-STD-001", "quantity": 1 },
    { "product_code": "OX-PORT-024", "quantity": 1 }
  ]
}
```

## Validation rules

Collect **all** failures into the `errors` array (don't stop at the first). Checks:

- At least one line item present.
- `customer_zip` present and exactly 5 digits (`^\d{5}$`, leading zeros preserved).
- `mail_order` present and boolean.
- Each item has a `product_code` that resolves to a known product/category, and a positive integer
  `quantity`.
- `order_id` is **not** validated and **not** echoed in the response. If present, use it as the
  correlation id in log lines; if omitted, log a warning.

### Error strings → match spec verbatim

Reuse the spec's exact wording where shown, e.g.:

- `"Order must include at least one line item."`
- `"Order must include a valid customer_zip."`

For error cases not shown in the spec (e.g. unknown product code, non-boolean `mail_order`), write
new strings in the same style. Centralize all strings in one module so wording is consistent and easy
to review.

### Always-200 contract

Both the success and failure examples return HTTP 200. Make sure Express's default error handling
does not turn a thrown validation error into a 4xx/5xx. Validation should produce the `errors`
response directly, not throw.

> Note: the always-200 contract depends on validation running **before** `route()`. The routing
> engine resolves a product code with a non-null assertion (`productsByCode.get(code)!`), so calling
> `route()` with an unknown code would throw (→ 500). The "known product/category" validation rule
> above guards this path, so the throw is unreachable in the wired flow. (Unrated suppliers do **not**
> throw — Plan 02 scores them as `5` and logs a warning, returning a normal `feasible: true` result.)

## Responses

- **Success:** `{ feasible: true, routing: [...] }` (shape owned by Plan 02).
- **Validation failure:** `{ feasible: false, errors: [...] }`.
- **Infeasible routing (all-or-nothing):** `{ feasible: false, errors: [...] }` where the message
  **explicitly states the correct behavior must be discussed** (per decision record). 5-hour
  fallback: implement "route what's possible" next iteration.
  `route()` stays pure and returns `{ feasible: false, routing: [] }` (no message). The **handler**
  detects `feasible === false` with empty `routing` and builds the `errors` response from the
  centralized string in `errors.ts`.

## Structure

- `src/server.ts` — Express app, JSON body parsing, route registration, start on `PORT` (env,
  default documented). Calls `loadData()` and reads config (`RATING_SIMILARITY_THRESHOLD`) **once at
  boot**, then injects `productsByCode` into `validate()` and `{ suppliers, productsByCode, config }`
  into `route()` per request — keeping both functions pure.
- `src/validate.ts` — pure validation `(body, productsByCode) -> string[]` of errors.
- `src/errors.ts` — centralized error-string constants (including the infeasible-routing message).
- Wire `route()` from Plan 02; the handler's only logic beyond glue is the infeasible-detection
  described under Responses.

## Definition of done

- `POST /api/route` returns 200 for valid, invalid, and infeasible inputs.
- Integration tests assert: a valid order returns `feasible: true` with routing; an empty-items +
  missing-zip order returns `feasible: false` with both verbatim error strings; an unknown product
  code returns a feasible:false error.
