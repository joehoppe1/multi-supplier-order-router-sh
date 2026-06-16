import fs from 'fs';
import path from 'path';
import { route, Order, RoutingConfig } from './routing';
import { Supplier, Product, loadData } from './data';

const config: RoutingConfig = { ratingSimilarityThreshold: 1 };

function makeSupplier(o: Partial<Supplier> & { id: string }): Supplier {
  return {
    id: o.id,
    name: o.name ?? o.id,
    categories: o.categories ?? new Set(),
    rating: o.rating ?? null,
    canMail: o.canMail ?? false,
    servesZip: o.servesZip ?? (() => false),
  };
}

function productMap(entries: [string, string][]): Map<string, Product> {
  const m = new Map<string, Product>();
  for (const [code, category] of entries) {
    m.set(code, { code, name: code, category, categoryNormalized: category });
  }
  return m;
}

let warnSpy: jest.SpyInstance;
beforeEach(() => {
  warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warnSpy.mockRestore();
});

test('consolidates all items onto a single eligible supplier', () => {
  const order: Order = {
    order_id: 'O1',
    customer_zip: '10001',
    mail_order: false,
    items: [
      { product_code: 'A', quantity: 1 },
      { product_code: 'B', quantity: 2 },
    ],
  };
  const productsByCode = productMap([['A', 'wheelchair'], ['B', 'oxygen']]);
  const suppliers = [
    makeSupplier({
      id: 'SUP-1',
      categories: new Set(['wheelchair', 'oxygen']),
      rating: 8,
      servesZip: (z) => z === '10001',
    }),
  ];

  const result = route(order, { suppliers, productsByCode, config });

  expect(result.feasible).toBe(true);
  expect(result.routing).toHaveLength(1);
  expect(result.routing[0].supplier_id).toBe('SUP-1');
  expect(result.routing[0].items).toEqual([
    { product_code: 'A', quantity: 1, category: 'wheelchair', fulfillment_mode: 'local' },
    { product_code: 'B', quantity: 2, category: 'oxygen', fulfillment_mode: 'local' },
  ]);
});

test('splits across two suppliers when no single supplier covers both items', () => {
  const order: Order = {
    order_id: 'O2',
    customer_zip: '10001',
    mail_order: false,
    items: [
      { product_code: 'A', quantity: 1 },
      { product_code: 'B', quantity: 1 },
    ],
  };
  const productsByCode = productMap([['A', 'wheelchair'], ['B', 'oxygen']]);
  const local = (z: string) => z === '10001';
  const suppliers = [
    makeSupplier({ id: 'SUP-1', categories: new Set(['wheelchair']), rating: 7, servesZip: local }),
    makeSupplier({ id: 'SUP-2', categories: new Set(['oxygen']), rating: 7, servesZip: local }),
  ];

  const result = route(order, { suppliers, productsByCode, config });

  expect(result.feasible).toBe(true);
  expect(result.routing).toHaveLength(2);
  expect(result.routing[0].supplier_id).toBe('SUP-1');
  expect(result.routing[0].items.map((i) => i.product_code)).toEqual(['A']);
  expect(result.routing[1].supplier_id).toBe('SUP-2');
  expect(result.routing[1].items.map((i) => i.product_code)).toEqual(['B']);
});

test('prefers the higher-rated supplier when ratings differ beyond the threshold', () => {
  const order: Order = {
    order_id: 'O3',
    customer_zip: '10001',
    mail_order: false,
    items: [{ product_code: 'A', quantity: 1 }],
  };
  const productsByCode = productMap([['A', 'wheelchair']]);
  const local = (z: string) => z === '10001';
  const suppliers = [
    makeSupplier({ id: 'SUP-LOW', categories: new Set(['wheelchair']), rating: 5, servesZip: local }),
    makeSupplier({ id: 'SUP-HIGH', categories: new Set(['wheelchair']), rating: 9, servesZip: local }),
  ];

  const result = route(order, { suppliers, productsByCode, config });

  expect(result.routing).toHaveLength(1);
  expect(result.routing[0].supplier_id).toBe('SUP-HIGH');
});

test('prefers local over mail when ratings are within the similarity threshold', () => {
  const order: Order = {
    order_id: 'O4',
    customer_zip: '10001',
    mail_order: true,
    items: [{ product_code: 'A', quantity: 1 }],
  };
  const productsByCode = productMap([['A', 'wheelchair']]);
  const suppliers = [
    // Higher rating but mail-only; loses because ratings are "similar" (|9-8| == threshold).
    makeSupplier({ id: 'SUP-MAIL', categories: new Set(['wheelchair']), rating: 9, canMail: true, servesZip: () => false }),
    makeSupplier({ id: 'SUP-LOCAL', categories: new Set(['wheelchair']), rating: 8, servesZip: (z) => z === '10001' }),
  ];

  const result = route(order, { suppliers, productsByCode, config });

  expect(result.routing).toHaveLength(1);
  expect(result.routing[0].supplier_id).toBe('SUP-LOCAL');
  expect(result.routing[0].items[0].fulfillment_mode).toBe('local');
});

test('returns infeasible and routes nothing when any item has no eligible supplier', () => {
  const order: Order = {
    order_id: 'O5',
    customer_zip: '10001',
    mail_order: false,
    items: [
      { product_code: 'A', quantity: 1 },
      { product_code: 'B', quantity: 1 },
    ],
  };
  const productsByCode = productMap([['A', 'wheelchair'], ['B', 'oxygen']]);
  const suppliers = [
    makeSupplier({ id: 'SUP-1', categories: new Set(['wheelchair']), rating: 7, servesZip: (z) => z === '10001' }),
  ];

  const result = route(order, { suppliers, productsByCode, config });

  expect(result.feasible).toBe(false);
  expect(result.routing).toEqual([]);
});

test('scores an unrated supplier as 5 and logs a warning', () => {
  const order: Order = {
    order_id: 'O6',
    customer_zip: '10001',
    mail_order: false,
    items: [{ product_code: 'A', quantity: 1 }],
  };
  const productsByCode = productMap([['A', 'wheelchair']]);
  const local = (z: string) => z === '10001';
  const suppliers = [
    makeSupplier({ id: 'SUP-RATED', categories: new Set(['wheelchair']), rating: 3, servesZip: local }),
    makeSupplier({ id: 'SUP-UNRATED', categories: new Set(['wheelchair']), rating: null, servesZip: local }),
  ];

  const result = route(order, { suppliers, productsByCode, config });

  // Assumed score 5 beats the rated 3 (|5-3| > threshold), so the unrated supplier wins.
  expect(result.routing[0].supplier_id).toBe('SUP-UNRATED');
  expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('SUP-UNRATED'));
});

describe('sample_orders.json', () => {
  const { suppliers, productsByCode } = loadData();
  const orders: Order[] = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'data', 'sample_orders.json'), 'utf8')
  );
  const byId = (id: string) => orders.find((o) => o.order_id === id)!;

  test('all three sample orders are feasible', () => {
    for (const order of orders) {
      expect(route(order, { suppliers, productsByCode, config }).feasible).toBe(true);
    }
  });

  test('ORD-002 consolidates all four items onto a single supplier', () => {
    const result = route(byId('ORD-002'), { suppliers, productsByCode, config });
    expect(result.routing).toHaveLength(1);
    expect(result.routing[0].supplier_id).toBe('SUP-0928');
    expect(result.routing[0].items).toHaveLength(4);
  });
});
