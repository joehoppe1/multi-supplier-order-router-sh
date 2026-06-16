import { Supplier, Product } from './data';

export interface OrderItem {
  product_code: string;
  quantity: number;
}

export interface Order {
  order_id: string;
  customer_zip: string;
  mail_order: boolean;
  items: OrderItem[];
}

export interface RoutedItem {
  product_code: string;
  quantity: number;
  category: string;
  fulfillment_mode: 'local' | 'mail';
}

export interface RoutedSupplier {
  supplier_id: string;
  supplier_name: string;
  items: RoutedItem[];
}

export interface RoutingDecision {
  feasible: boolean;
  routing: RoutedSupplier[];
}

export interface RoutingConfig {
  ratingSimilarityThreshold: number;
}

// Unrated suppliers ("no ratings yet") are scored with this placeholder so the order
// still routes. OPEN QUESTION: how unrated suppliers are handled may unfairly favor or
// disfavor new suppliers; the assumed value must be revisited with stakeholders.
const UNRATED_ASSUMED_SCORE = 5;

export function route(
  order: Order,
  { suppliers, productsByCode, config }: {
    suppliers: Supplier[];
    productsByCode: Map<string, Product>;
    config: RoutingConfig;
  }
): RoutingDecision {
  const zip = order.customer_zip;

  // Resolve each item to its category and the suppliers eligible to fulfill it.
  const resolved = order.items.map((item) => {
    const category = productsByCode.get(item.product_code)!.categoryNormalized;
    const eligible = suppliers.filter((s) => {
      if (!s.categories.has(category)) return false;
      // mail_order true => national mailers OR local; false => must serve the ZIP.
      return order.mail_order ? s.servesZip(zip) || s.canMail : s.servesZip(zip);
    });
    return { item, category, eligible };
  });

  // All-or-nothing: if any item has no eligible supplier, route nothing.
  if (resolved.some((r) => r.eligible.length === 0)) {
    return { feasible: false, routing: [] };
  }

  // Capacity is not modeled (no stock data exists); quantity is echoed as-is.
  console.warn(
    'Routing echoes quantity as-is; supplier capacity/stock is not modeled and must be addressed in a future iteration.'
  );

  for (const id of new Set(
    resolved.flatMap((r) => r.eligible.filter((s) => s.rating === null).map((s) => s.id))
  )) {
    console.warn(
      `Supplier ${id} has no rating; assuming ${UNRATED_ASSUMED_SCORE} for routing. This must be revisited with stakeholders.`
    );
  }

  const ratingOf = (s: Supplier): number => s.rating ?? UNRATED_ASSUMED_SCORE;

  // Greedy set-cover tuned to the priority order: fewest shipments, then quality,
  // then locality (only when ratings are similar), then source order.
  const compare = (
    a: { s: Supplier; si: number; cover: number[] },
    b: { s: Supplier; si: number; cover: number[] }
  ): number => {
    if (a.cover.length !== b.cover.length) return b.cover.length - a.cover.length;
    const ra = ratingOf(a.s);
    const rb = ratingOf(b.s);
    if (Math.abs(ra - rb) > config.ratingSimilarityThreshold) return rb - ra;
    const la = a.s.servesZip(zip);
    const lb = b.s.servesZip(zip);
    if (la !== lb) return la ? -1 : 1;
    return a.si - b.si;
  };

  const unassigned = new Set(resolved.map((_, i) => i));
  const routing: RoutedSupplier[] = [];

  while (unassigned.size > 0) {
    const candidates = suppliers
      .map((s, si) => ({
        s,
        si,
        cover: [...unassigned].filter((i) => resolved[i].eligible.includes(s)),
      }))
      .filter((c) => c.cover.length > 0);
    candidates.sort(compare);
    const winner = candidates[0];

    routing.push({
      supplier_id: winner.s.id,
      supplier_name: winner.s.name,
      items: winner.cover.map((i) => ({
        product_code: resolved[i].item.product_code,
        quantity: resolved[i].item.quantity,
        category: resolved[i].category,
        fulfillment_mode: winner.s.servesZip(zip) ? 'local' : 'mail',
      })),
    });
    winner.cover.forEach((i) => unassigned.delete(i));
  }

  return { feasible: true, routing };
}
