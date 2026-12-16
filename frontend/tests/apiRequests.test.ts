import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';

// Ensure import.meta.env fallback points to our ephemeral test server via absolute URL or test helper
import { ApiError, apiRequest } from '../src/lib/api.ts';

async function withMockServer(
  handler: (req: http.IncomingMessage, res: http.ServerResponse) => void,
  run: (baseUrl: string) => Promise<void>,
) {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Bind failed');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

test('apiRequest attaches Bearer token, supports FormData, and throws structured ApiError', async () => {
  await withMockServer(
    (req, res) => {
      if (req.url === '/api/v1/requests' && req.method === 'POST') {
        assert.equal(req.headers.authorization, 'Bearer test-jwt');
        assert.equal(req.headers['content-type'], 'application/json');
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            request: { id: 'req-1', requestNumber: 'ECY-2026-AAAAAA', status: 'SUBMITTED' },
          }),
        );
        return;
      }

      if (req.url === '/api/v1/uploads/item-image' && req.method === 'POST') {
        assert.equal(req.headers.authorization, 'Bearer test-jwt');
        assert.ok(String(req.headers['content-type']).startsWith('multipart/form-data'));
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ imagePath: 'items/u/f.png', imageUrl: 'https://signed/f.png' }));
        return;
      }

      if (req.url === '/api/v1/requests/fail' && req.method === 'POST') {
        res.writeHead(422, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: {
              code: 'PARTNER_NOT_VERIFIED',
              message: 'Partner is not verified.',
            },
          }),
        );
        return;
      }

      res.writeHead(404);
      res.end();
    },
    async (baseUrl) => {
      const created = await apiRequest<{ request: { requestNumber: string; status: string } }>(
        `${baseUrl}/api/v1/requests`,
        {
          method: 'POST',
          accessToken: 'test-jwt',
          body: JSON.stringify({ itemId: 'i1', partnerId: 'p1' }),
        },
      );
      assert.equal(created.request.requestNumber, 'ECY-2026-AAAAAA');
      assert.equal(created.request.status, 'SUBMITTED');

      const form = new FormData();
      form.append('image', new Blob(['png']), 'photo.png');
      const uploaded = await apiRequest<{ imagePath: string }>(
        `${baseUrl}/api/v1/uploads/item-image`,
        {
          method: 'POST',
          accessToken: 'test-jwt',
          body: form,
        },
      );
      assert.equal(uploaded.imagePath, 'items/u/f.png');

      await assert.rejects(
        () =>
          apiRequest(`${baseUrl}/api/v1/requests/fail`, {
            method: 'POST',
            accessToken: 'test-jwt',
          }),
        (err: unknown) =>
          err instanceof ApiError &&
          err.status === 422 &&
          err.code === 'PARTNER_NOT_VERIFIED',
      );
    },
  );
});
