// Centralized error strings so wording stays consistent and easy to review.
export const NO_LINE_ITEMS = 'Order must include at least one line item.';
export const INVALID_ZIP = 'Order must include a valid customer_zip.';
export const INVALID_MAIL_ORDER = 'Order must include a boolean mail_order.';
export const UNKNOWN_PRODUCT = (code: string): string =>
  `Order includes an unknown product_code: ${code}.`;
export const INVALID_QUANTITY = (code: string): string =>
  `Order includes a non-positive-integer quantity for product_code: ${code}.`;
// All-or-nothing infeasible routing. The correct behavior must be discussed with stakeholders.
export const INFEASIBLE =
  'Order cannot be fully routed; the correct behavior (all-or-nothing vs. partial routing) must be discussed.';
