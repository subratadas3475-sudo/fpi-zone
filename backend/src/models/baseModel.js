import { getDatabase } from '../config/db.js';
import {
  handleMongoError,
  toObjectId,
  withTimestamps,
} from '../db/validators.js';

/**
 * Reusable CRUD factory for official MongoDB Node.js driver collections.
 * Every write runs application-level validation, adds timestamps, and maps
 * MongoDB duplicate-key/schema errors to clean application errors.
 */
export function createBaseModel({ collectionName, validate }) {
  function getCollection() {
    return getDatabase().collection(collectionName);
  }

  async function create(payload) {
    const validated = validate(payload, { partial: false });
    const doc = withTimestamps(validated, { isCreate: true });

    try {
      const result = await getCollection().insertOne(doc);
      return { _id: result.insertedId, ...doc };
    } catch (error) {
      handleMongoError(error, collectionName);
    }
  }

  async function findById(id, options = {}) {
    const objectId = toObjectId(id, '_id');
    return getCollection().findOne({ _id: objectId }, options);
  }

  async function findOne(filter = {}, options = {}) {
    return getCollection().findOne(filter, options);
  }

  async function findMany(
    filter = {},
    { sort = { createdAt: -1 }, skip = 0, limit = 50, projection } = {}
  ) {
    const cursor = getCollection().find(filter, { projection });
    if (sort) cursor.sort(sort);
    if (skip > 0) cursor.skip(skip);
    if (limit > 0) cursor.limit(limit);
    return cursor.toArray();
  }

  async function count(filter = {}) {
    return getCollection().countDocuments(filter);
  }

  async function updateById(id, updates) {
    const objectId = toObjectId(id, '_id');
    const validated = validate(updates, { partial: true });
    const doc = withTimestamps(validated, { isCreate: false });

    try {
      const result = await getCollection().findOneAndUpdate(
        { _id: objectId },
        { $set: doc },
        { returnDocument: 'after' }
      );
      return result;
    } catch (error) {
      handleMongoError(error, collectionName);
    }
  }

  async function deleteById(id) {
    const objectId = toObjectId(id, '_id');
    const result = await getCollection().deleteOne({ _id: objectId });
    return result.deletedCount > 0;
  }

  return {
    collectionName,
    getCollection,
    validate,
    create,
    findById,
    findOne,
    findMany,
    count,
    updateById,
    deleteById,
  };
}
