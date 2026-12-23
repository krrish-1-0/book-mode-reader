import { createApiMiddleware } from '../server-api.mjs';

const handler = createApiMiddleware();

export default async function apiHealth(req, res) {
  req.url = '/api/health';
  await handler(req, res, () => {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false }));
  });
}
