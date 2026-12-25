'use client';

import { useRef } from 'react';
import { Avatar, Button } from '@/components/ui';

const MAX_BYTES = 250 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export default function PhotoUploadField({
  label = 'Profile Photo',
  name = 'photo',
  value,
  displayName,
  onChange,
  error,
}) {
  const fileInputRef = useRef(null);

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      onChange(value, 'Please choose a PNG, JPG, WEBP, or GIF image.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_BYTES) {
      onChange(
        value,
        'Image must be under 250 KB. Please choose a smaller file or paste an image URL.'
      );
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      onChange(typeof reader.result === 'string' ? reader.result : '', '');
    };
    reader.onerror = () => {
      onChange(value, 'Could not read the selected image file.');
    };
    reader.readAsDataURL(file);
  }

  return (
    <div>
      <label className="block text-xs font-medium text-slate-700">
        {label} <span className="text-slate-400">(optional)</span>
      </label>

      <div className="mt-1.5 flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center">
        <Avatar src={value || undefined} name={displayName} size="lg" />

        <div className="min-w-0 flex-1 space-y-2">
          <input
            name={name}
            type="text"
            value={value?.startsWith('data:') ? '' : value || ''}
            onChange={(e) => onChange(e.target.value, '')}
            placeholder="Paste image URL (https://...) or upload a file below"
            className={`block w-full rounded-lg border bg-white px-3 py-2 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-2 ${
              error
                ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                : 'border-slate-300 focus:border-admin focus:ring-admin/20'
            }`}
          />

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleFileChange}
              className="hidden"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              Upload Image
            </Button>
            {value && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onChange('', '');
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
              >
                Remove
              </Button>
            )}
            <span className="text-[11px] text-slate-500">
              Max 250 KB · PNG/JPG/WEBP
            </span>
          </div>
        </div>
      </div>

      {error && (
        <p className="mt-1 text-xs font-medium text-red-600">{error}</p>
      )}
    </div>
  );
}
