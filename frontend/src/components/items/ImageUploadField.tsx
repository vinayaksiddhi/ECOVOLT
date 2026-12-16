import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, UploadCloud } from 'lucide-react';
import { Button } from '../ui';
import { uploadItemImage } from '../../lib/api';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

interface ImageUploadFieldProps {
  accessToken: string | null;
  imagePath: string | null;
  previewUrl: string | null;
  onUploaded: (result: { imagePath: string; imageUrl: string }) => void;
  onCleared: () => void;
}

export function ImageUploadField({
  accessToken,
  imagePath,
  previewUrl,
  onUploaded,
  onCleared,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError(null);

    if (!ALLOWED_MIME.has(file.type)) {
      setError('Only JPG, PNG, and WEBP image files are supported.');
      return;
    }

    if (file.size > MAX_BYTES) {
      setError('Image size must be 5 MB or less.');
      return;
    }

    if (!accessToken) {
      setError('You must be signed in to upload an item image.');
      return;
    }

    setIsUploading(true);
    try {
      const result = await uploadItemImage(accessToken, file);
      onUploaded({ imagePath: result.imagePath, imageUrl: result.imageUrl });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-charcoal-900">
        Item Photo (Optional, JPG/PNG/WEBP, max 5 MB)
      </label>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Upload e-waste item image"
      />

      {imagePath && previewUrl ? (
        <div className="flex flex-col gap-3 rounded-xl border border-surface-border bg-surface-canvas p-3 sm:flex-row sm:items-center">
          <img
            src={previewUrl}
            alt="Uploaded e-waste item preview"
            className="h-24 w-24 rounded-lg border border-surface-border object-cover"
          />
          <div className="flex-1 space-y-1">
            <p className="text-xs font-semibold text-forest-900">Image uploaded securely</p>
            <p className="text-xs text-charcoal-500">
              Stored in private Supabase Storage with time-limited signed access.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={isUploading}
                onClick={() => inputRef.current?.click()}
              >
                Replace Image
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={onCleared}>
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-surface-border bg-surface-canvas px-4 py-6 text-center">
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-forest-50 text-forest-900">
            <ImagePlus className="h-5 w-5" />
          </div>
          <p className="text-xs text-charcoal-700">
            Upload a clear photo of the item or damaged area (optional).
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            isLoading={isUploading}
            onClick={() => inputRef.current?.click()}
          >
            <UploadCloud className="h-4 w-4" />
            Choose Image
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
