import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';

const DATA_DIR = path.join(__dirname, '..', 'data');

export interface Product {
  code: string;
  name: string;
  category: string;
  categoryNormalized: string;
}

export interface Supplier {
  id: string;
  name: string;
  categories: Set<string>;
  rating: number | null;
  canMail: boolean;
  servesZip: (zip: string) => boolean;
}

// Category matching is normalized to lowercase + trim on both product and supplier
// sides so Plan 02 compares apples to apples.
// Use toLowerCase instead of localeCompare because this is a data normalization step, not a user-facing display step, and we want to avoid locale-specific edge cases (e.g. Turkish dotted/dotless i).
// DEFERRED: exact category-matching rules (fuzzy/synonym matching) need to be
// clarified for the next iteration.
const normalizeCategory = (c: string): string => c.toLowerCase().trim();

function readCsv(file: string): Record<string, string>[] {
  const text = fs.readFileSync(path.join(DATA_DIR, file), 'utf8');
  return parse(text, { columns: true, skip_empty_lines: true });
}

function padZip(zip: string): string {
  if (zip.length < 5) {
    console.warn(`ZIP "${zip}" has fewer than 5 digits; padding with leading zeros.`);
    return zip.padStart(5, '0');
  }
  return zip;
}

function makeServesZip(serviceZips: string): (zip: string) => boolean {
  // service_zips is a comma-separated list of tokens; each token is either a single
  // ZIP or a "lo-hi" range. Parse each token independently so mixed and multi-range
  // fields (e.g. "2164-2213, 2143-2193, 90117") are handled, not just a lone range/list.
  const tokens = serviceZips.split(',').map((t) => t.trim());
  const ranges = tokens.map((t) => {
    const [lo, hi] = t.split('-').map((z) => Number(padZip(z.trim())));
    return hi === undefined ? { lo, hi: lo } : { lo, hi };
  });
  return (zip) => {
    const n = Number(padZip(zip));
    return ranges.some((r) => n >= r.lo && n <= r.hi);
  };
}

export function loadData(): {
  productsByCode: Map<string, Product>;
  suppliers: Supplier[];
} {
  const productsByCode = new Map<string, Product>();
  for (const row of readCsv('products.csv')) {
    productsByCode.set(row.product_code, {
      code: row.product_code,
      name: row.product_name,
      category: row.category,
      categoryNormalized: normalizeCategory(row.category),
    });
  }

  const suppliers: Supplier[] = readCsv('suppliers.csv').map((row) => {
    const score = row.customer_satisfaction_score;
    return {
      id: row.supplier_id,
      // Header is misspelled "suplier_name" in the source CSV; read whichever
      // spelling is present so the loader survives the column being corrected.
      name: row.supplier_name ?? row.suplier_name,
      categories: new Set(
        row.product_categories.split(',').map(normalizeCategory)
      ),
      rating: score === 'no ratings yet' ? null : Number(score),
      canMail: row['can_mail_order?'] === 'y',
      servesZip: makeServesZip(row.service_zips),
    };
  });

  return { productsByCode, suppliers };
}
