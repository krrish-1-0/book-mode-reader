import { createApiMiddleware } from '../server-api.mjs';

const handler = createApiMiddleware();

export default async function apiExtract(req, res) {
  if (!req.url?.startsWith('/api/extract')) {
    const qs = req.url?.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    req.url = `/api/extract${qs}`;
  }
  await handler(req, res, () => {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, message: 'Not found' }));
  });
}
