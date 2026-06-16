import { Product } from './data';
import * as E from './errors';

// Pure validation: collect every failure rather than stopping at the first.
export function validate(body: any, productsByCode: Map<string, Product>): string[] {
  const errors: string[] = [];

  if (!Array.isArray(body.items) || body.items.length === 0) {
    errors.push(E.NO_LINE_ITEMS);
  }
  if (typeof body.customer_zip !== 'string' || !/^\d{5}$/.test(body.customer_zip)) {
    errors.push(E.INVALID_ZIP);
  }
  if (typeof body.mail_order !== 'boolean') {
    errors.push(E.INVALID_MAIL_ORDER);
  }
  if (Array.isArray(body.items)) {
    for (const item of body.items) {
      if (!productsByCode.has(item.product_code)) {
        errors.push(E.UNKNOWN_PRODUCT(item.product_code));
      }
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        errors.push(E.INVALID_QUANTITY(item.product_code));
      }
    }
  }
  return errors;
}
