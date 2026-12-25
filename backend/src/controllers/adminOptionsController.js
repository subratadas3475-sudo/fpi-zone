import {
  DepartmentModel,
  SemesterModel,
  SubjectModel,
} from '../models/index.js';

/**
 * GET /api/admin/options
 * Returns real departments, semesters, and subjects for Admin form dropdowns and filters.
 */
export async function getAcademicOptions(req, res, next) {
  try {
    const [departments, semesters, subjects] = await Promise.all([
      DepartmentModel.findMany(
        { status: 'active' },
        { sort: { code: 1 }, projection: { code: 1, name: 1, shortName: 1 } }
      ),
      SemesterModel.findMany(
        { status: 'active' },
        { sort: { number: 1 }, projection: { number: 1, name: 1 } }
      ),
      SubjectModel.findMany(
        { status: 'active' },
        {
          sort: { code: 1 },
          projection: {
            code: 1,
            name: 1,
            departmentId: 1,
            semesterId: 1,
            credit: 1,
            subjectType: 1,
          },
        }
      ),
    ]);

    return res.status(200).json({
      success: true,
      departments,
      semesters,
      subjects,
    });
  } catch (error) {
    return next(error);
  }
}
