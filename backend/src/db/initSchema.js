import { COLLECTIONS } from '../constants/collections.js';
import { COLLECTION_INDEXES, COLLECTION_SCHEMAS } from './schemas.js';

/**
 * Idempotently creates all 11 collections with strict $jsonSchema validators
 * (or updates validators via collMod if they already exist) and applies all
 * unique and compound indexes.
 */
export async function initializeDatabaseSchema(db) {
  const existingCollections = await db
    .listCollections({}, { nameOnly: true })
    .toArray();
  const existingNames = new Set(existingCollections.map((c) => c.name));

  const summary = [];

  for (const collectionName of Object.values(COLLECTIONS)) {
    const validator = COLLECTION_SCHEMAS[collectionName];
    const indexes = COLLECTION_INDEXES[collectionName] || [];
    let action = 'updated';

    if (!existingNames.has(collectionName)) {
      await db.createCollection(collectionName, {
        validator,
        validationLevel: 'strict',
        validationAction: 'error',
      });
      action = 'created';
    } else {
      // Backfill subjectType for any pre-existing subject documents before strict validation
      if (collectionName === COLLECTIONS.SUBJECTS) {
        await db.collection(collectionName).updateMany(
          { subjectType: { $exists: false } },
          [
            {
              $set: {
                subjectType: {
                  $switch: {
                    branches: [
                      {
                        case: {
                          $and: [
                            { $gt: ['$theoryMarks', 0] },
                            { $gt: ['$practicalMarks', 0] },
                          ],
                        },
                        then: 'both',
                      },
                      {
                        case: { $gt: ['$practicalMarks', 0] },
                        then: 'practical',
                      },
                    ],
                    default: 'theory',
                  },
                },
              },
            },
          ]
        );
      }

      await db.command({
        collMod: collectionName,
        validator,
        validationLevel: 'strict',
        validationAction: 'error',
      });
    }

    if (indexes.length > 0) {
      await db.collection(collectionName).createIndexes(indexes);
    }

    summary.push({
      collection: collectionName,
      action,
      indexes: indexes.length,
    });
  }

  return summary;
}
