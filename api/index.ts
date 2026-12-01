import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from '../server/app.ts';

const app = createApiApp();

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  if (req.url) {
    const parsed = new URL(req.url, 'http://localhost');
    if (
      (parsed.pathname === '/api/index' || parsed.pathname === '/api') &&
      parsed.searchParams.has('__path')
    ) {
      const subPath = parsed.searchParams.get('__path') || '';
      parsed.searchParams.delete('__path');
      const queryStr = parsed.searchParams.toString();
      const cleanSubPath = subPath.replace(/^\/+/, '');
      req.url = `/api/${cleanSubPath}${queryStr ? `?${queryStr}` : ''}`;
    }
  }

  app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
