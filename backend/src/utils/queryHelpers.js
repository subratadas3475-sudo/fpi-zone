export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parsePagination(query = {}, { defaultLimit = 10, maxLimit = 100 } = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(
    maxLimit,
    Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit)
  );
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

const HTTP_URL_REGEX = /^https?:\/\/.+/i;
const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const RELATIVE_PATH_REGEX = /^\/[^\s]*$/;

/**
 * Validates optional profile photo values: HTTP(S) URL, local relative path,
 * or base64 image data URI up to ~400 KB.
 */
export function validatePhotoValue(photo) {
  if (photo === null || photo === undefined || photo === '') {
    return { valid: true, value: null };
  }
  if (typeof photo !== 'string') {
    return { valid: false, message: 'Profile photo must be a URL or image file.' };
  }
  const trimmed = photo.trim();
  if (!trimmed) {
    return { valid: true, value: null };
  }
  if (trimmed.length > 400000) {
    return {
      valid: false,
      message: 'Profile photo is too large. Please use an image under 250 KB or an image URL.',
    };
  }
  if (
    HTTP_URL_REGEX.test(trimmed) ||
    RELATIVE_PATH_REGEX.test(trimmed) ||
    SAFE_DATA_IMAGE_REGEX.test(trimmed)
  ) {
    return { valid: true, value: trimmed };
  }
  return {
    valid: false,
    message: 'Profile photo must be a valid http(s) URL, relative path, or image file.',
  };
}
