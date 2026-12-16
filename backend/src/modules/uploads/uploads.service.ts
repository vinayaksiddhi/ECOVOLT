import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { env } from '../../config/env';
import { getSupabaseAdmin } from '../../config/supabase';
import { AppError } from '../../middleware/errorHandler';

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const SIGNED_URL_EXPIRY_SECONDS = 3600; // 1 hour

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export interface VerifiedImageType {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  ext: 'jpg' | 'png' | 'webp';
}

/**
 * Validates binary magic bytes of an image buffer rather than trusting filename or client MIME.
 */
export function detectVerifiedImageType(buffer: Buffer): VerifiedImageType | null {
  if (!buffer || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: 'png' };
  }

  // WEBP: "RIFF" .... "WEBP"
  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') {
    return { mimeType: 'image/webp', ext: 'webp' };
  }

  return null;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function buildSafeItemImagePath(userId: string, ext: 'jpg' | 'png' | 'webp'): string {
  if (!UUID_REGEX.test(userId)) {
    throw new AppError(400, 'INVALID_USER_ID', 'Invalid user identifier for storage path.');
  }
  return `items/${userId}/${crypto.randomUUID()}.${ext}`;
}

export function isSafeOwnedImagePath(imagePath: string, userId: string): boolean {
  if (
    !imagePath ||
    imagePath.includes('..') ||
    imagePath.includes('\\') ||
    imagePath.startsWith('/')
  ) {
    return false;
  }
  const escapedUserId = userId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const strictPattern = new RegExp(
    `^items\\/${escapedUserId}\\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|png|webp)$`,
    'i',
  );
  return strictPattern.test(imagePath);
}

export async function ensurePrivateBucket(
  client: SupabaseClient,
  bucketName: string,
): Promise<void> {
  const { data, error } = await client.storage.getBucket(bucketName);
  if (!error && data) {
    if (data.public) {
      throw new AppError(
        500,
        'INSECURE_STORAGE_BUCKET',
        'Configured storage bucket must remain private.',
      );
    }
    return;
  }

  const { error: createErr } = await client.storage.createBucket(bucketName, {
    public: false,
    fileSizeLimit: MAX_IMAGE_SIZE_BYTES,
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  });

  if (createErr && !createErr.message.toLowerCase().includes('already exists')) {
    throw new AppError(
      502,
      'STORAGE_BUCKET_ERROR',
      `Unable to initialize private storage bucket: ${createErr.message}`,
    );
  }
}

export interface UploadItemImageResult {
  imagePath: string;
  imageUrl: string;
  expiresIn: number;
  mimeType: string;
  sizeBytes: number;
}

export interface StorageOps {
  ensureBucket?: (bucket: string) => Promise<void>;
  uploadObject?: (
    bucket: string,
    path: string,
    buffer: Buffer,
    contentType: string,
  ) => Promise<void>;
  createSignedUrl?: (bucket: string, path: string, expiresIn: number) => Promise<string>;
  removeObject?: (bucket: string, path: string) => Promise<void>;
}

function getDefaultStorageOps(): Required<StorageOps> {
  return {
    ensureBucket: async (bucket) => {
      await ensurePrivateBucket(getSupabaseAdmin(), bucket);
    },
    uploadObject: async (bucket, path, buffer, contentType) => {
      const { error } = await getSupabaseAdmin().storage
        .from(bucket)
        .upload(path, buffer, { contentType, upsert: false });
      if (error) {
        throw new AppError(502, 'STORAGE_UPLOAD_FAILED', `Image upload failed: ${error.message}`);
      }
    },
    createSignedUrl: async (bucket, path, expiresIn) => {
      const { data, error } = await getSupabaseAdmin().storage
        .from(bucket)
        .createSignedUrl(path, expiresIn);
      if (error || !data?.signedUrl) {
        throw new AppError(
          502,
          'SIGNED_URL_FAILED',
          `Could not generate signed image URL: ${error?.message ?? 'unknown error'}`,
        );
      }
      return data.signedUrl;
    },
    removeObject: async (bucket, path) => {
      await getSupabaseAdmin().storage.from(bucket).remove([path]);
    },
  };
}

export async function uploadValidatedItemImage(
  userId: string,
  file: { buffer: Buffer; mimetype: string; size: number },
  ops: StorageOps = {},
): Promise<UploadItemImageResult> {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new AppError(400, 'MISSING_FILE', 'An image file is required.');
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES || file.buffer.length > MAX_IMAGE_SIZE_BYTES) {
    throw new AppError(413, 'FILE_TOO_LARGE', 'Image file exceeds the 5 MB maximum size limit.');
  }

  const detected = detectVerifiedImageType(file.buffer);
  if (!detected) {
    throw new AppError(
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      'Invalid image content. Only valid JPG, PNG, and WEBP images are allowed.',
    );
  }

  if (file.mimetype && !ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype.toLowerCase())) {
    throw new AppError(
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      'Unsupported file MIME type. Only JPG, PNG, and WEBP are allowed.',
    );
  }

  const defaults = getDefaultStorageOps();
  const bucket = env.SUPABASE_STORAGE_BUCKET;
  const objectPath = buildSafeItemImagePath(userId, detected.ext);

  await (ops.ensureBucket ?? defaults.ensureBucket)(bucket);
  await (ops.uploadObject ?? defaults.uploadObject)(
    bucket,
    objectPath,
    file.buffer,
    detected.mimeType,
  );
  const signedUrl = await (ops.createSignedUrl ?? defaults.createSignedUrl)(
    bucket,
    objectPath,
    SIGNED_URL_EXPIRY_SECONDS,
  );

  return {
    imagePath: objectPath,
    imageUrl: signedUrl,
    expiresIn: SIGNED_URL_EXPIRY_SECONDS,
    mimeType: detected.mimeType,
    sizeBytes: file.buffer.length,
  };
}

export async function signStoredImagePath(
  imagePath: string | null,
  ops: StorageOps = {},
): Promise<string | null> {
  if (!imagePath) return null;
  const defaults = getDefaultStorageOps();
  try {
    return await (ops.createSignedUrl ?? defaults.createSignedUrl)(
      env.SUPABASE_STORAGE_BUCKET,
      imagePath,
      SIGNED_URL_EXPIRY_SECONDS,
    );
  } catch {
    return null;
  }
}

export async function removeStoredImagePath(
  imagePath: string | null,
  ops: StorageOps = {},
): Promise<void> {
  if (!imagePath) return;
  const defaults = getDefaultStorageOps();
  try {
    await (ops.removeObject ?? defaults.removeObject)(env.SUPABASE_STORAGE_BUCKET, imagePath);
  } catch {
    // Best-effort cleanup so DB delete does not fail on transient storage errors
  }
}
