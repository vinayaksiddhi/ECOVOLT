import assert from 'node:assert/strict';
import test from 'node:test';
import { CollectionMode, RequestStatus, UserRole } from '@prisma/client';
import { AppError } from '../src/middleware/errorHandler';
import {
  assertValidRequestTransition,
  generateRequestNumber,
  getAllowedNextStatuses,
} from '../src/domain/requestLifecycle';

test('requestLifecycle permits valid citizen, recycler, and admin transitions', () => {
  assert.doesNotThrow(() =>
    assertValidRequestTransition({
      fromStatus: RequestStatus.SUBMITTED,
      toStatus: RequestStatus.UNDER_REVIEW,
      actorRole: UserRole.RECYCLER,
      collectionMode: CollectionMode.PICKUP,
    }),
  );

  assert.doesNotThrow(() =>
    assertValidRequestTransition({
      fromStatus: RequestStatus.ACCEPTED,
      toStatus: RequestStatus.PICKUP_SCHEDULED,
      actorRole: UserRole.RECYCLER,
      collectionMode: CollectionMode.PICKUP,
    }),
  );

  assert.doesNotThrow(() =>
    assertValidRequestTransition({
      fromStatus: RequestStatus.ACCEPTED,
      toStatus: RequestStatus.RECEIVED,
      actorRole: UserRole.RECYCLER,
      collectionMode: CollectionMode.DROPOFF,
    }),
  );

  assert.doesNotThrow(() =>
    assertValidRequestTransition({
      fromStatus: RequestStatus.SUBMITTED,
      toStatus: RequestStatus.CANCELLED,
      actorRole: UserRole.CITIZEN,
      collectionMode: CollectionMode.DROPOFF,
    }),
  );

  assert.doesNotThrow(() =>
    assertValidRequestTransition({
      fromStatus: RequestStatus.PROCESSING,
      toStatus: RequestStatus.COMPLETED,
      actorRole: UserRole.RECYCLER,
      collectionMode: CollectionMode.PICKUP,
    }),
  );
});

test('requestLifecycle blocks arbitrary jumps, terminal mutations, and missing rejection reasons', () => {
  // Cannot jump directly from SUBMITTED to COMPLETED
  assert.throws(
    () =>
      assertValidRequestTransition({
        fromStatus: RequestStatus.SUBMITTED,
        toStatus: RequestStatus.COMPLETED,
        actorRole: UserRole.RECYCLER,
        collectionMode: CollectionMode.PICKUP,
      }),
    (err: unknown) => err instanceof AppError && err.statusCode === 409,
  );

  // PICKUP request cannot jump from ACCEPTED to RECEIVED without COLLECTED
  assert.throws(
    () =>
      assertValidRequestTransition({
        fromStatus: RequestStatus.ACCEPTED,
        toStatus: RequestStatus.RECEIVED,
        actorRole: UserRole.RECYCLER,
        collectionMode: CollectionMode.PICKUP,
      }),
    (err: unknown) => err instanceof AppError && err.statusCode === 409,
  );

  // DROPOFF request cannot be PICKUP_SCHEDULED
  assert.throws(
    () =>
      assertValidRequestTransition({
        fromStatus: RequestStatus.ACCEPTED,
        toStatus: RequestStatus.PICKUP_SCHEDULED,
        actorRole: UserRole.RECYCLER,
        collectionMode: CollectionMode.DROPOFF,
      }),
    (err: unknown) => err instanceof AppError && err.statusCode === 409,
  );

  // Terminal states permit no transitions (including repeated cancellation)
  for (const terminal of [
    RequestStatus.REJECTED,
    RequestStatus.COMPLETED,
    RequestStatus.CANCELLED,
  ]) {
    assert.throws(
      () =>
        assertValidRequestTransition({
          fromStatus: terminal,
          toStatus: RequestStatus.CANCELLED,
          actorRole: UserRole.CITIZEN,
          collectionMode: CollectionMode.PICKUP,
        }),
      (err: unknown) => err instanceof AppError && err.statusCode === 409,
    );
  }

  // Citizen cannot accept a request
  assert.throws(
    () =>
      assertValidRequestTransition({
        fromStatus: RequestStatus.SUBMITTED,
        toStatus: RequestStatus.ACCEPTED,
        actorRole: UserRole.CITIZEN,
        collectionMode: CollectionMode.PICKUP,
      }),
    (err: unknown) => err instanceof AppError && err.statusCode === 403,
  );

  // Rejection requires non-empty reason
  assert.throws(
    () =>
      assertValidRequestTransition({
        fromStatus: RequestStatus.SUBMITTED,
        toStatus: RequestStatus.REJECTED,
        actorRole: UserRole.RECYCLER,
        collectionMode: CollectionMode.PICKUP,
        rejectionReason: '   ',
      }),
    (err: unknown) =>
      err instanceof AppError &&
      err.statusCode === 400 &&
      err.code === 'REJECTION_REASON_REQUIRED',
  );
});

test('getAllowedNextStatuses and generateRequestNumber work accurately', () => {
  assert.deepEqual(
    getAllowedNextStatuses(RequestStatus.SUBMITTED, UserRole.CITIZEN, CollectionMode.PICKUP),
    [RequestStatus.CANCELLED],
  );
  assert.deepEqual(
    getAllowedNextStatuses(RequestStatus.COLLECTED, UserRole.CITIZEN, CollectionMode.PICKUP),
    [],
  );
  assert.match(generateRequestNumber(new Date('2026-12-17T00:00:00Z')), /^ECY-2026-[0-9A-F]{6}$/);
});
