import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import {
  changePasswordSchema,
  profileFormSchema,
} from '../src/components/citizen/profileSchemas.ts';
import { ApiError, apiRequest } from '../src/lib/api.ts';

test('profileFormSchema validates fullName, phone bounds, and optional address fields', () => {
  assert.equal(
    profileFormSchema.safeParse({
      fullName: 'Siddhi Vinayak',
      phone: '+919876543210',
      addressLine: 'BMSIT&M Campus, Yelahanka',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560064',
    }).success,
    true,
  );

  // Empty optional fields allowed
  assert.equal(
    profileFormSchema.safeParse({
      fullName: 'Siddhi Vinayak',
      phone: '',
      addressLine: '',
      city: '',
      state: '',
      postalCode: '',
    }).success,
    true,
  );

  // Too short fullName rejected
  assert.equal(
    profileFormSchema.safeParse({
      fullName: 'S',
      phone: '',
      addressLine: '',
      city: '',
      state: '',
      postalCode: '',
    }).success,
    false,
  );

  // Too short phone rejected when non-empty
  assert.equal(
    profileFormSchema.safeParse({
      fullName: 'Siddhi Vinayak',
      phone: '123',
      addressLine: '',
      city: '',
      state: '',
      postalCode: '',
    }).success,
    false,
  );
});

test('changePasswordSchema enforces minimum length and matching confirmation', () => {
  assert.equal(
    changePasswordSchema.safeParse({
      newPassword: 'StrongPassword123',
      confirmPassword: 'StrongPassword123',
    }).success,
    true,
  );
  assert.equal(
    changePasswordSchema.safeParse({
      newPassword: 'short',
      confirmPassword: 'short',
    }).success,
    false,
  );
  assert.equal(
    changePasswordSchema.safeParse({
      newPassword: 'StrongPassword123',
      confirmPassword: 'DifferentPassword123',
    }).success,
    false,
  );
});

test('profile update, AuthContext refresh (/auth/me), and role escalation protection work as expected', async () => {
  const currentProfile = {
    id: 'prof-1',
    userId: 'u-1',
    fullName: 'Initial Name',
    phone: null as string | null,
    addressLine: null as string | null,
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: null as string | null,
    latitude: null,
    longitude: null,
  };

  const server = http.createServer((req, res) => {
    if (req.url === '/api/v1/auth/profile' && req.method === 'PATCH') {
      if (req.headers.authorization === 'Bearer expired') {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Token expired' } }));
        return;
      }

      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
      });
      req.on('end', () => {
        const body = JSON.parse(raw) as Record<string, unknown>;
        if ('role' in body) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              error: { code: 'FORBIDDEN', message: 'Cannot modify privileged account fields (role).' },
            }),
          );
          return;
        }
        currentProfile.fullName = String(body.fullName ?? currentProfile.fullName);
        currentProfile.city = String(body.city ?? currentProfile.city);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ profile: currentProfile }));
      });
      return;
    }

    if (req.url === '/api/v1/auth/me' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          user: {
            id: 'u-1',
            email: 'citizen@ecycle.test',
            role: 'CITIZEN',
            isActive: true,
            isDemo: false,
            profile: currentProfile,
            partner: null,
          },
        }),
      );
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Bind failed');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Update profile
    const updated = await apiRequest<{ profile: { fullName: string; city: string } }>(
      `${baseUrl}/api/v1/auth/profile`,
      {
        method: 'PATCH',
        accessToken: 'valid',
        body: JSON.stringify({ fullName: 'Siddhi Vinayak', city: 'Yelahanka' }),
      },
    );
    assert.equal(updated.profile.fullName, 'Siddhi Vinayak');
    assert.equal(updated.profile.city, 'Yelahanka');

    // 2. Refresh /auth/me reflects persisted profile and CITIZEN role
    const me = await apiRequest<{ user: { role: string; profile: { fullName: string } } }>(
      `${baseUrl}/api/v1/auth/me`,
      { method: 'GET', accessToken: 'valid' },
    );
    assert.equal(me.user.role, 'CITIZEN');
    assert.equal(me.user.profile.fullName, 'Siddhi Vinayak');

    // 3. Expired token returns 401
    await assert.rejects(
      () =>
        apiRequest(`${baseUrl}/api/v1/auth/profile`, {
          method: 'PATCH',
          accessToken: 'expired',
          body: JSON.stringify({ fullName: 'Test' }),
        }),
      (err: unknown) => err instanceof ApiError && err.status === 401,
    );

    // 4. Role escalation attempt returns 403
    await assert.rejects(
      () =>
        apiRequest(`${baseUrl}/api/v1/auth/profile`, {
          method: 'PATCH',
          accessToken: 'valid',
          body: JSON.stringify({ fullName: 'Test', role: 'ADMIN' }),
        }),
      (err: unknown) => err instanceof ApiError && err.status === 403,
    );
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
