# Plan 01 — Data Ingestion & Normalization

> Part 1 of 4 implementation plans for the Multi-Supplier Order Router.
> Target repo root: `D:\GitHub\[redacted]\multi-supplier-order-router`. Final location of this folder: `<repo-root>/specs/`.
> Stack: Node 24 + TypeScript + Express + Jest (ts-jest) + npm.


## Approach

1. Create a unit test that fails
1. Create the minimal amount of code required for the test to pass
1. Keep code that improves readability. Remove Remove unnecessary code

## Goal

Load `suppliers.csv` and `products.csv` once at process startup and turn the deliberately
messy source data into clean, query-friendly in-memory structures that the routing engine
(Plan 02) can rely on without re-parsing or re-cleaning anything.

## Scope (in spec)

- Read the two provided CSV files from disk at boot.
- Normalize the known data-quality issues (listed below).
- Expose simple lookups: product code → category, and a supplier list with eligibility helpers.

Nothing here makes routing decisions — that is Plan 02. No persistence layer, no database, no
caching beyond the in-memory load (none in spec).

## Inputs

- `products.csv` — columns `product_code, product_name, category`. ~1,200 rows.
- `suppliers.csv` — columns `supplier_id, suplier_name, service_zips, product_categories, customer_satisfaction_score, can_mail_order?`. ~1,100 rows.

## Known data-quality issues to handle

1. **Misspelled header.** The supplier name column is `suplier_name` (note the missing `p`), not
   `supplier_name`. Do **not** hardcode the misspelling — read whichever of `supplier_name` /
   `suplier_name` is present so the loader survives the column being corrected later.
   A code comment will also highlight th misspelling.
2. **`service_zips` has two formats.** Either an explicit comma-separated list
   (`"11410, 11419, 11438"`) or a range (`"00100-99999"`). A range must be interpreted as an
   inclusive numeric ZIP range; `00100-99999` is effectively national.
3. **`customer_satisfaction_score` may be `"no ratings yet"`** instead of a 1–10 number. Parse the
   numeric case to a number; represent the unrated case explicitly (e.g. `rating: null`). See the
   open question below — the routing engine, not the loader, decides what to *do* with an unrated
   supplier.
4. **`can_mail_order?`** is the string `"y"` / `"n"`. Normalize to a boolean.
5. **`product_categories`** is a comma-separated list with inconsistent spacing. Split on comma and
   trim each entry.
6. **Category string casing/whitespace is inconsistent** between the two files.

## Normalization decisions (from resolved decision record)

- **Category matching → normalize.** Lowercase + trim category strings on both the product side and
  the supplier side before any comparison. Store a normalized form so Plan 02 compares apples to
  apples. **Code comment required:** exact category-matching rules need to be clarified for the next
  iteration (e.g. whether fuzzy/synonym matching is ever expected).
- **CSV parsing.** Use a real CSV parser (`csv-parse`) rather than `split(',')` — `product_categories`
  and `service_zips` contain quoted commas.

## Proposed in-memory structures

- `productsByCode: Map<string, { code, name, category, categoryNormalized }>`
- `suppliers: Array<Supplier>` where each `Supplier` exposes:
  - `id`, `name`
  - `categories: Set<string>` (normalized)
  - `rating: number | null` (`null` == "no ratings yet")
  - `canMail: boolean`
  - `servesZip(zip: string): boolean` — handles both explicit-list and range forms

`servesZip` parses ZIPs as integers for range comparison and falls back to exact string membership
for explicit lists. Decide and document handling of malformed ZIPs in source data (log + skip).

ZIPs shorter than 5 digits are logged as a warning and left-padded with zeros to a length of 5
before any comparison or storage.

## Validation / robustness

- If a CSV file is missing or unreadable at boot, fail fast with a clear startup error.
- Skipped/garbled rows should be logged (count + reason) rather than crashing the load, except where
  noted above.

## Open questions captured here

- **Unrated suppliers (`"no ratings yet"`).** The loader only records `rating: null`. Per the
  decision record, the routing engine **throws an uncaught error** when an unrated supplier would be
  selected, with a code comment that this must be discussed. **Documented fallback:** if no response
  within 5 hours, rank unrated suppliers as `5` in the next iteration. (Implemented in Plan 02, noted
  here because it originates in this data field.)

## Definition of done

- Both files load at startup into the structures above.
- A unit test loads the real provided CSVs and asserts: known misspelled-header name resolves, a
  range supplier and a list supplier each answer `servesZip` correctly, an unrated supplier yields
  `rating: null`, and a product code resolves to its normalized category.
