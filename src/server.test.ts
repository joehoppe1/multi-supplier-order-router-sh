import request from 'supertest';
import { loadData } from './data';
import { createApp } from './server';

const { suppliers, productsByCode } = loadData();
const app = createApp({ suppliers, productsByCode, config: { ratingSimilarityThreshold: 1 } });

test('a valid order returns 200 with feasible:true and a routing', async () => {
  const res = await request(app)
    .post('/api/route')
    .send({
      order_id: 'ORD-001',
      customer_zip: '10015',
      mail_order: false,
      items: [
        { product_code: 'WC-STD-001', quantity: 1 },
        { product_code: 'OX-PORT-024', quantity: 1 },
      ],
    });
  expect(res.status).toBe(200);
  expect(res.body.feasible).toBe(true);
  expect(res.body.routing.length).toBeGreaterThan(0);
});

test('empty items + missing customer_zip returns 200 with both verbatim errors', async () => {
  const res = await request(app)
    .post('/api/route')
    .send({ mail_order: false, items: [] });
  expect(res.status).toBe(200);
  expect(res.body.feasible).toBe(false);
  expect(res.body.errors).toContain('Order must include at least one line item.');
  expect(res.body.errors).toContain('Order must include a valid customer_zip.');
});

test('an unknown product code returns 200 with feasible:false and an error', async () => {
  const res = await request(app)
    .post('/api/route')
    .send({
      order_id: 'ORD-X',
      customer_zip: '10015',
      mail_order: false,
      items: [{ product_code: 'NOPE-999', quantity: 1 }],
    });
  expect(res.status).toBe(200);
  expect(res.body.feasible).toBe(false);
  expect(res.body.errors.length).toBeGreaterThan(0);
});
