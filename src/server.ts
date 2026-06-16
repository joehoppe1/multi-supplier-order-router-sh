import express from 'express';
import { Supplier, Product, loadData } from './data';
import { route, RoutingConfig } from './routing';
import { validate } from './validate';
import * as E from './errors';

export interface Deps {
  suppliers: Supplier[];
  productsByCode: Map<string, Product>;
  config: RoutingConfig;
}

export function createApp(deps: Deps) {
  const app = express();
  app.use(express.json());

  app.post('/api/route', (req, res) => {
    const body = req.body;
    // order_id is used only as a log-correlation id; warn when it is omitted.
    if (body.order_id) console.log(`[order ${body.order_id}] POST /api/route`);
    else console.warn('POST /api/route received with no order_id for log correlation.');

    const errors = validate(body, deps.productsByCode);
    if (errors.length > 0) {
      res.json({ feasible: false, errors });
      return;
    }

    const decision = route(body, deps);
    if (!decision.feasible) {
      res.json({ feasible: false, errors: [E.INFEASIBLE] });
      return;
    }
    res.json(decision);
  });

  return app;
}

// Boot: load data and read config once, then inject per request.
if (require.main === module) {
  const { suppliers, productsByCode } = loadData();
  const config: RoutingConfig = {
    ratingSimilarityThreshold: Number(process.env.RATING_SIMILARITY_THRESHOLD ?? 1),
  };
  const port = Number(process.env.PORT ?? 3000);
  createApp({ suppliers, productsByCode, config }).listen(port, () =>
    console.log(`Order router listening on ${port}`)
  );
}
