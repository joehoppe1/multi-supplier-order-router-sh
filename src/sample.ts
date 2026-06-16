// Sample-order harness: POSTs each order in data/sample_orders.json to a running
// instance and prints the routing decision. Start the service first (npm start or
// docker run), then run `npm run sample`.
import { readFileSync } from 'fs';

const baseUrl = process.env.SAMPLE_URL ?? 'http://localhost:3000';

async function main() {
  const orders = JSON.parse(readFileSync('data/sample_orders.json', 'utf8'));
  for (const order of orders) {
    const res = await fetch(`${baseUrl}/api/route`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order),
    });
    const decision = await res.json();
    console.log(`\n=== ${order.order_id} (HTTP ${res.status}) ===`);
    console.log(JSON.stringify(decision, null, 2));
  }
}

main();
