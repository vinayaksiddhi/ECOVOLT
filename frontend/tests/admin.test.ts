import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import {
  adminCategoryFormSchema,
  buildCsvDocument,
  inviteAdminFormSchema,
  ONBOARDING_STATE_META,
  provisionRecyclerFormSchema,
  sanitizeCsvCell,
  slugifyCategoryName,
  verifyPartnerFormSchema,
} from '../src/components/admin/adminUtils.ts';
import {
  ApiError,
  apiRequest,
  provisionAdminAccount,
  resendAdminInvite,
} from '../src/lib/api.ts';

test('admin slugifyCategoryName and CSV export helpers sanitize formula-like cells safely', () => {
  assert.equal(slugifyCategoryName('Smart TVs & Displays!'), 'smart-tvs-displays');
  assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), '"\'=SUM(A1:A2)"');
  assert.equal(sanitizeCsvCell('Normal "Text"'), '"Normal ""Text"""');

  const csv = buildCsvDocument(['Name', 'Note'], [['Laptop', '+100']]);
  assert.equal(csv, '"Name","Note"\r\n"Laptop","\'+100"');
});

test('admin Zod schemas validate passwordless admin invite, recycler provisioning, partner verification, and category forms', () => {
  assert.equal(
    inviteAdminFormSchema.safeParse({
      email: 'ops.admin@ecovolt.app',
      fullName: 'Ananya Rao',
      phone: '+919876543210',
      city: 'Bengaluru',
      state: 'Karnataka',
    }).success,
    true,
  );

  assert.equal(
    inviteAdminFormSchema.safeParse({
      email: 'not-an-email',
      fullName: 'A',
    }).success,
    false,
  );

  assert.equal(
    provisionRecyclerFormSchema.safeParse({
      email: 'ops@partner.test',
      fullName: 'Priya Coordinator',
      organizationName: 'CleanCycle Bengaluru',
      registrationNumber: 'KSPCB-2026-01',
      phone: '+918012345678',
      address: 'Plot 21, Yelahanka New Town',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560064',
      operatingHours: '9 AM - 6 PM',
      serviceAreasText: 'Yelahanka, Hebbal',
      supportsPickup: true,
      supportsDropoff: false,
      verificationRemarks: 'Pending KSPCB verification review',
    }).success,
    true,
  );

  assert.equal(ONBOARDING_STATE_META.INVITATION_SENT.label, 'Invitation Sent');
  assert.equal(ONBOARDING_STATE_META.PENDING_EMAIL_CONFIRMATION.label, 'Email Pending Confirmation');
  assert.equal(ONBOARDING_STATE_META.PENDING_ADMIN_APPROVAL.label, 'Email Confirmed • Pending Approval');
  assert.equal(ONBOARDING_STATE_META.APPROVED_ACTIVE.label, 'Approved & Active');
  assert.equal(ONBOARDING_STATE_META.REJECTED_OR_INACTIVE.label, 'Rejected / Inactive');

  // Rejects REJECTED without remarks
  assert.equal(
    verifyPartnerFormSchema.safeParse({
      verificationStatus: 'REJECTED',
      verificationRemarks: 'no',
    }).success,
    false,
  );

  assert.equal(
    verifyPartnerFormSchema.safeParse({
      verificationStatus: 'SUSPENDED',
      verificationRemarks: 'Authorisation expired awaiting renewal',
    }).success,
    true,
  );

  // Rejects non-kebab-case slug
  assert.equal(
    adminCategoryFormSchema.safeParse({
      name: 'Smart TVs',
      slug: 'Smart TVs',
      description: 'Televisions and large monitors',
      isBatteryCategory: false,
      handlingInstructions: 'Carry upright cleanly.',
      preparationSteps: 'Remove remote batteries.',
      disposalRoute: 'Authorised display recycler.',
      specialPrecautions: 'Fragile glass panel.',
      isActive: true,
      sortOrder: 11,
    }).success,
    false,
  );

  assert.equal(
    adminCategoryFormSchema.safeParse({
      name: 'Smart TVs',
      slug: 'smart-tvs',
      description: 'Televisions and large monitors',
      isBatteryCategory: false,
      handlingInstructions: 'Carry upright cleanly.',
      preparationSteps: 'Remove remote batteries.',
      disposalRoute: 'Authorised display recycler.',
      specialPrecautions: 'Fragile glass panel.',
      isActive: true,
      sortOrder: 11,
    }).success,
    true,
  );
});

test('admin API requests propagate analytics payloads and structured 403/409 errors', async () => {
  const server = http.createServer((req, res) => {
    if (req.url === '/api/v1/admin/analytics' && req.method === 'GET') {
      if (req.headers.authorization !== 'Bearer admin-token') {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: { code: 'FORBIDDEN', message: 'Administrator role required.' },
          }),
        );
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          summary: { totalUsers: 5, totalRequests: 3, completedHandovers: 1 },
          requestsByCategory: [],
          requestsByStatus: [],
          monthlyTrends: [],
          partnerActivity: [],
          methodologyNote: 'Verified PostgreSQL records only.',
        }),
      );
      return;
    }

    if (req.url === '/api/v1/admin/categories' && req.method === 'POST') {
      res.writeHead(409, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: { code: 'CONFLICT', message: 'A category with the same name or slug already exists.' },
        }),
      );
      return;
    }

    if (req.url === '/api/v1/admin/admins' && req.method === 'POST') {
      if (req.headers.authorization !== 'Bearer admin-token') {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { code: 'FORBIDDEN', message: 'Administrator role required.' } }));
        return;
      }
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          invitationSent: true,
          user: {
            id: 'new-admin-1',
            email: 'new.admin@ecovolt.app',
            role: 'ADMIN',
            isActive: true,
            isDemo: false,
            authStatus: {
              emailConfirmed: false,
              invitedAt: '2026-12-18T00:00:00Z',
              lastSignInAt: null,
              onboardingState: 'INVITATION_SENT',
            },
          },
        }),
      );
      return;
    }

    if (req.url === '/api/v1/admin/users/new-admin-1/resend-invite' && req.method === 'POST') {
      res.writeHead(409, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: {
            code: 'IDENTITY_MISMATCH',
            message: 'Account email is already confirmed or mismatched.',
          },
        }),
      );
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => server.listen(0, resolve));
  const port = (server.address() as { port: number }).port;
  const base = `http://127.0.0.1:${port}/api/v1`;

  try {
    const analytics = await apiRequest<{ summary: { totalUsers: number } }>(
      `${base}/admin/analytics`,
      { method: 'GET', accessToken: 'admin-token' },
    );
    assert.equal(analytics.summary.totalUsers, 5);

    await assert.rejects(
      () =>
        apiRequest(`${base}/admin/analytics`, {
          method: 'GET',
          accessToken: 'citizen-token',
        }),
      (err: unknown) => err instanceof ApiError && err.status === 403 && err.code === 'FORBIDDEN',
    );

    await assert.rejects(
      () =>
        apiRequest(`${base}/admin/categories`, {
          method: 'POST',
          accessToken: 'admin-token',
          body: JSON.stringify({ name: 'Laptops', slug: 'laptops' }),
        }),
      (err: unknown) => err instanceof ApiError && err.status === 409 && err.code === 'CONFLICT',
    );

    assert.equal(typeof provisionAdminAccount, 'function');
    assert.equal(typeof resendAdminInvite, 'function');

    const invited = await apiRequest<{
      invitationSent: boolean;
      user: { authStatus?: { onboardingState: string } };
    }>(`${base}/admin/admins`, {
      method: 'POST',
      accessToken: 'admin-token',
      body: JSON.stringify({ email: 'new.admin@ecovolt.app', fullName: 'New Admin' }),
    });
    assert.equal(invited.invitationSent, true);
    assert.equal(invited.user.authStatus?.onboardingState, 'INVITATION_SENT');

    await assert.rejects(
      () =>
        apiRequest(`${base}/admin/admins`, {
          method: 'POST',
          accessToken: 'citizen-token',
          body: JSON.stringify({ email: 'bad@ecovolt.app', fullName: 'Bad' }),
        }),
      (err: unknown) => err instanceof ApiError && err.status === 403 && err.code === 'FORBIDDEN',
    );

    await assert.rejects(
      () =>
        apiRequest(`${base}/admin/users/new-admin-1/resend-invite`, {
          method: 'POST',
          accessToken: 'admin-token',
        }),
      (err: unknown) =>
        err instanceof ApiError && err.status === 409 && err.code === 'IDENTITY_MISMATCH',
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
