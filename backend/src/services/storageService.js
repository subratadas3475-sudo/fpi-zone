import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import env from '../config/env.js';
import { ValidationError } from '../db/validators.js';

export const ALLOWED_MATERIAL_TYPES = Object.freeze({
  'application/pdf': { ext: 'pdf', materialType: 'pdf', label: 'PDF' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    ext: 'docx',
    materialType: 'doc',
    label: 'DOCX',
  },
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': {
    ext: 'pptx',
    materialType: 'slides',
    label: 'PPTX',
  },
  'image/png': { ext: 'png', materialType: 'image', label: 'PNG Image' },
  'image/jpeg': { ext: 'jpg', materialType: 'image', label: 'JPG Image' },
  'image/webp': { ext: 'webp', materialType: 'image', label: 'WEBP Image' },
  'image/gif': { ext: 'gif', materialType: 'image', label: 'GIF Image' },
});

const SAFE_KEY_REGEX = /^[a-z0-9-]+\/[a-f0-9-]+\.(pdf|docx|pptx|png|jpg|webp|gif)$/i;

const MIME_BY_EXT = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
};

function getBaseUploadDir() {
  return path.resolve(import.meta.dirname, '../../', env.LOCAL_UPLOAD_DIR || 'uploads');
}

export function getMaxMaterialBytes() {
  return Math.max(1, env.MAX_MATERIAL_SIZE_MB || 10) * 1024 * 1024;
}

/**
 * Parses and validates a base64 data URL against allowed MIME types and max size.
 */
export function parseAndValidateMaterialUpload({ fileName, dataUrl }) {
  if (typeof fileName !== 'string' || !fileName.trim()) {
    throw new ValidationError('Original file name is required.');
  }
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
    throw new ValidationError('Valid file data is required.');
  }

  const match = dataUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new ValidationError('Unsupported file encoding.');
  }

  const mimeType = match[1].toLowerCase();
  const typeMeta = ALLOWED_MATERIAL_TYPES[mimeType];
  if (!typeMeta) {
    throw new ValidationError(
      'Unsupported file type. Allowed formats: PDF, DOCX, PPTX, PNG, JPG, WEBP, GIF.'
    );
  }

  const buffer = Buffer.from(match[2], 'base64');
  const maxBytes = getMaxMaterialBytes();
  if (buffer.length === 0) {
    throw new ValidationError('Uploaded file is empty.');
  }
  if (buffer.length > maxBytes) {
    throw new ValidationError(
      `File exceeds maximum allowed size of ${env.MAX_MATERIAL_SIZE_MB || 10} MB.`
    );
  }

  return {
    originalName: path.basename(fileName.trim()).slice(0, 200),
    mimeType,
    ext: typeMeta.ext,
    materialType: typeMeta.materialType,
    sizeBytes: buffer.length,
    buffer,
  };
}

/**
 * Local filesystem adapter (default for development).
 */
const localStorageAdapter = {
  provider: 'local',

  async save({ folder = 'materials', ext, buffer }) {
    const safeFolder = String(folder).replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'materials';
    const fileId = `${crypto.randomUUID()}.${ext}`;
    const storageKey = `${safeFolder}/${fileId}`;
    const targetDir = path.join(getBaseUploadDir(), safeFolder);
    const fullPath = path.join(getBaseUploadDir(), storageKey);

    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(fullPath, buffer);

    return {
      storageProvider: 'local',
      storageKey,
      fileUrl: `/api/materials/${storageKey}`,
    };
  },

  async resolveForDownload(storageKey) {
    if (!SAFE_KEY_REGEX.test(storageKey)) {
      const error = new Error('Invalid storage key.');
      error.statusCode = 400;
      throw error;
    }

    const fullPath = path.join(getBaseUploadDir(), storageKey);
    await fs.access(fullPath);

    const ext = path.extname(storageKey).toLowerCase().slice(1);
    return {
      mode: 'file',
      filePath: fullPath,
      mimeType: MIME_BY_EXT[ext] || 'application/octet-stream',
    };
  },

  async remove(storageKey) {
    if (!storageKey || !SAFE_KEY_REGEX.test(storageKey)) return;
    const fullPath = path.join(getBaseUploadDir(), storageKey);
    await fs.unlink(fullPath).catch(() => {});
  },
};

/**
 * Cloud storage placeholder adapter — configure STORAGE_PROVIDER=cloud (or s3/cloudinary)
 * and wire your SDK credentials via environment variables for production deployment.
 */
const cloudStorageAdapter = {
  provider: env.STORAGE_PROVIDER,

  async save() {
    throw new Error(
      `Storage provider "${env.STORAGE_PROVIDER}" is not configured yet. Set STORAGE_PROVIDER=local or wire your cloud SDK credentials in storageService.js.`
    );
  },

  async resolveForDownload() {
    throw new Error(
      `Storage provider "${env.STORAGE_PROVIDER}" is not configured yet.`
    );
  },

  async remove() {
    // Wire cloud object deletion here in production
  },
};

export function getStorageService() {
  if (env.STORAGE_PROVIDER === 'local') {
    return localStorageAdapter;
  }
  return cloudStorageAdapter;
}
