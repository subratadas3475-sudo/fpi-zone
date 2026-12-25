import { ObjectId } from 'mongodb';

export class ValidationError extends Error {
  constructor(message, details = []) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = 400;
    this.details = details;
  }
}

export class DuplicateKeyError extends Error {
  constructor(message, keyPattern = null, keyValue = null) {
    super(message);
    this.name = 'DuplicateKeyError';
    this.statusCode = 409;
    this.keyPattern = keyPattern;
    this.keyValue = keyValue;
  }
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d][\d\s\-()]{6,20}$/;
const SESSION_REGEX = /^\d{4}-\d{2,4}$/;
const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidObjectId(value) {
  if (value instanceof ObjectId) return true;
  if (typeof value !== 'string') return false;
  return /^[a-fA-F0-9]{24}$/.test(value.trim());
}

export function toObjectId(value, fieldName = 'id') {
  if (value instanceof ObjectId) return value;
  if (isValidObjectId(value)) return new ObjectId(value.trim());
  throw new ValidationError(`Invalid ObjectId for "${fieldName}"`, [
    { field: fieldName, message: 'Must be a valid 24-character hex ObjectId' },
  ]);
}

export function normalizeEmail(value) {
  return String(value).trim().toLowerCase();
}

export function normalizeCode(value) {
  return String(value).trim().toUpperCase();
}

export function normalizeSession(value) {
  return String(value).trim();
}

/**
 * Normalizes a Date or "YYYY-MM-DD" string to UTC midnight so attendance
 * uniqueness per student + subject + calendar day is strictly enforced.
 */
export function normalizeDateOnly(value, fieldName = 'date') {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new ValidationError(`Invalid date for "${fieldName}"`);
    }
    return new Date(
      Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate())
    );
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (DATE_ONLY_REGEX.test(trimmed)) {
      const [year, month, day] = trimmed.split('-').map(Number);
      const parsed = new Date(Date.UTC(year, month - 1, day));
      if (
        parsed.getUTCFullYear() !== year ||
        parsed.getUTCMonth() !== month - 1 ||
        parsed.getUTCDate() !== day
      ) {
        throw new ValidationError(`Invalid calendar date for "${fieldName}"`);
      }
      return parsed;
    }

    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return new Date(
        Date.UTC(
          parsed.getUTCFullYear(),
          parsed.getUTCMonth(),
          parsed.getUTCDate()
        )
      );
    }
  }

  throw new ValidationError(`Invalid date for "${fieldName}"`, [
    { field: fieldName, message: 'Must be a valid Date or YYYY-MM-DD string' },
  ]);
}

export function toOptionalDate(value, fieldName) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new ValidationError(`Invalid date for "${fieldName}"`, [
      { field: fieldName, message: 'Must be a valid date' },
    ]);
  }
  return parsed;
}

export function withTimestamps(doc, { isCreate = false } = {}) {
  const now = new Date();
  if (isCreate) {
    return {
      ...doc,
      createdAt: doc.createdAt instanceof Date ? doc.createdAt : now,
      updatedAt: now,
    };
  }
  return {
    ...doc,
    updatedAt: now,
  };
}

/**
 * Reusable field-rule validators returning { value } or pushing an error entry.
 */
export function fieldValidators() {
  return {
    string:
      ({
        minLength = 1,
        maxLength = 500,
        trim = true,
        uppercase = false,
        lowercase = false,
        pattern = null,
        patternMessage = 'Invalid format',
      } = {}) =>
      (value, field) => {
        if (typeof value !== 'string') {
          throw new Error(`${field} must be a string`);
        }
        let result = trim ? value.trim() : value;
        if (uppercase) result = result.toUpperCase();
        if (lowercase) result = result.toLowerCase();
        if (result.length < minLength) {
          throw new Error(
            `${field} must be at least ${minLength} character(s) long`
          );
        }
        if (result.length > maxLength) {
          throw new Error(`${field} must be at most ${maxLength} character(s)`);
        }
        if (pattern && !pattern.test(result)) {
          throw new Error(`${field}: ${patternMessage}`);
        }
        return result;
      },

    email: () => (value, field) => {
      if (typeof value !== 'string') {
        throw new Error(`${field} must be a string`);
      }
      const result = normalizeEmail(value);
      if (!EMAIL_REGEX.test(result)) {
        throw new Error(`${field} must be a valid email address`);
      }
      return result;
    },

    phone: () => (value, field) => {
      if (typeof value !== 'string') {
        throw new Error(`${field} must be a string`);
      }
      const result = value.trim();
      if (!PHONE_REGEX.test(result)) {
        throw new Error(`${field} must be a valid phone number`);
      }
      return result;
    },

    session: () => (value, field) => {
      if (typeof value !== 'string') {
        throw new Error(`${field} must be a string`);
      }
      const result = normalizeSession(value);
      if (!SESSION_REGEX.test(result)) {
        throw new Error(`${field} must match format YYYY-YY (e.g. "2022-23")`);
      }
      return result;
    },

    time24h: () => (value, field) => {
      if (typeof value !== 'string') {
        throw new Error(`${field} must be a string`);
      }
      const result = value.trim();
      if (!TIME_24H_REGEX.test(result)) {
        throw new Error(`${field} must be in 24-hour HH:MM format`);
      }
      return result;
    },

    enum: (allowedValues) => (value, field) => {
      if (!allowedValues.includes(value)) {
        throw new Error(
          `${field} must be one of: ${allowedValues.join(', ')}`
        );
      }
      return value;
    },

    number:
      ({ min = null, max = null, integer = false } = {}) =>
      (value, field) => {
        if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
          throw new Error(`${field} must be a valid number`);
        }
        if (integer && !Number.isInteger(value)) {
          throw new Error(`${field} must be an integer`);
        }
        if (min !== null && value < min) {
          throw new Error(`${field} must be >= ${min}`);
        }
        if (max !== null && value > max) {
          throw new Error(`${field} must be <= ${max}`);
        }
        return value;
      },

    boolean: () => (value, field) => {
      if (typeof value !== 'boolean') {
        throw new Error(`${field} must be a boolean`);
      }
      return value;
    },

    date:
      ({ dateOnly = false } = {}) =>
      (value, field) => {
        if (dateOnly) return normalizeDateOnly(value, field);
        const parsed = value instanceof Date ? value : new Date(value);
        if (Number.isNaN(parsed.getTime())) {
          throw new Error(`${field} must be a valid date`);
        }
        return parsed;
      },

    objectId: () => (value, field) => {
      if (value instanceof ObjectId) return value;
      if (!isValidObjectId(value)) {
        throw new Error(`${field} must be a valid ObjectId`);
      }
      return new ObjectId(value.trim());
    },

    objectIdArray:
      ({ unique = true, minItems = 0 } = {}) =>
      (value, field) => {
        if (!Array.isArray(value)) {
          throw new Error(`${field} must be an array`);
        }
        const ids = value.map((item, idx) => {
          if (item instanceof ObjectId) return item;
          if (!isValidObjectId(item)) {
            throw new Error(`${field}[${idx}] must be a valid ObjectId`);
          }
          return new ObjectId(item.trim());
        });
        const finalIds = unique
          ? Array.from(new Map(ids.map((id) => [id.toHexString(), id])).values())
          : ids;
        if (finalIds.length < minItems) {
          throw new Error(`${field} must contain at least ${minItems} item(s)`);
        }
        return finalIds;
      },

    enumArray:
      (allowedValues, { unique = true, minItems = 0 } = {}) =>
      (value, field) => {
        if (!Array.isArray(value)) {
          throw new Error(`${field} must be an array`);
        }
        for (let i = 0; i < value.length; i += 1) {
          if (!allowedValues.includes(value[i])) {
            throw new Error(
              `${field}[${i}] must be one of: ${allowedValues.join(', ')}`
            );
          }
        }
        const finalValues = unique ? [...new Set(value)] : [...value];
        if (finalValues.length < minItems) {
          throw new Error(`${field} must contain at least ${minItems} item(s)`);
        }
        return finalValues;
      },

    stringArray:
      ({ unique = true, trim = true, lowercase = false, maxLength = 50 } = {}) =>
      (value, field) => {
        if (!Array.isArray(value)) {
          throw new Error(`${field} must be an array`);
        }
        const normalized = value.map((item, idx) => {
          if (typeof item !== 'string') {
            throw new Error(`${field}[${idx}] must be a string`);
          }
          let out = trim ? item.trim() : item;
          if (lowercase) out = out.toLowerCase();
          if (!out || out.length > maxLength) {
            throw new Error(
              `${field}[${idx}] must be between 1 and ${maxLength} characters`
            );
          }
          return out;
        });
        return unique ? [...new Set(normalized)] : normalized;
      },

    attachments: () => (value, field) => {
      if (!Array.isArray(value)) {
        throw new Error(`${field} must be an array`);
      }
      return value.map((item, idx) => {
        if (!item || typeof item !== 'object') {
          throw new Error(`${field}[${idx}] must be an object`);
        }
        if (typeof item.name !== 'string' || !item.name.trim()) {
          throw new Error(`${field}[${idx}].name is required`);
        }
        if (typeof item.url !== 'string' || !item.url.trim()) {
          throw new Error(`${field}[${idx}].url is required`);
        }
        return {
          name: item.name.trim(),
          url: item.url.trim(),
          mimeType:
            typeof item.mimeType === 'string' && item.mimeType.trim()
              ? item.mimeType.trim()
              : null,
        };
      });
    },
  };
}

export const v = fieldValidators();

/**
 * Validates and normalizes an input object against a declarative field definition map.
 * Each field entry: { validate: fn, required?: boolean, nullable?: boolean, default?: any | () => any }
 */
export function validatePayload(
  definition,
  input = {},
  { partial = false, customValidate = null, collectionName = 'document' } = {}
) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError(`${collectionName} payload must be an object`);
  }

  const output = {};
  const errors = [];

  for (const [field, rule] of Object.entries(definition)) {
    const hasField = Object.prototype.hasOwnProperty.call(input, field);
    const rawValue = input[field];

    if (!hasField || rawValue === undefined) {
      if (partial) continue;

      if (Object.prototype.hasOwnProperty.call(rule, 'default')) {
        output[field] =
          typeof rule.default === 'function' ? rule.default() : rule.default;
        continue;
      }

      if (rule.required) {
        errors.push({ field, message: `${field} is required` });
      }
      continue;
    }

    if (rawValue === null) {
      if (rule.nullable) {
        output[field] = null;
      } else {
        errors.push({ field, message: `${field} cannot be null` });
      }
      continue;
    }

    try {
      output[field] = rule.validate(rawValue, field);
    } catch (error) {
      errors.push({ field, message: error.message });
    }
  }

  if (errors.length > 0) {
    throw new ValidationError(
      `Validation failed for ${collectionName}`,
      errors
    );
  }

  if (partial && Object.keys(output).length === 0) {
    throw new ValidationError(
      `No valid updatable fields provided for ${collectionName}`
    );
  }

  if (customValidate) {
    const customErrors = customValidate(output, { partial, raw: input });
    if (Array.isArray(customErrors) && customErrors.length > 0) {
      throw new ValidationError(
        `Validation failed for ${collectionName}`,
        customErrors
      );
    }
  }

  return output;
}

/**
 * Translates MongoDB duplicate-key errors (E11000) into structured DuplicateKeyError.
 */
export function handleMongoError(error, collectionName = 'collection') {
  if (error?.code === 11000) {
    const fields = error.keyPattern
      ? Object.keys(error.keyPattern).join(', ')
      : 'unique field';
    throw new DuplicateKeyError(
      `Duplicate value in ${collectionName} for: ${fields}`,
      error.keyPattern || null,
      error.keyValue || null
    );
  }

  if (error?.code === 121) {
    throw new ValidationError(
      `Database schema validation failed for ${collectionName}`,
      [error.errInfo || { message: error.message }]
    );
  }

  throw error;
}
