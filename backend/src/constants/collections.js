export const COLLECTIONS = Object.freeze({
  USERS: 'users',
  STUDENTS: 'students',
  TEACHERS: 'teachers',
  DEPARTMENTS: 'departments',
  SEMESTERS: 'semesters',
  SUBJECTS: 'subjects',
  ROUTINES: 'routines',
  NOTICES: 'notices',
  ATTENDANCES: 'attendances',
  RESULTS: 'results',
  STUDY_MATERIALS: 'studyMaterials',
});

export const ROLES = Object.freeze(['admin', 'teacher', 'student']);

export const USER_STATUSES = Object.freeze(['active', 'inactive', 'suspended']);

export const STUDENT_STATUSES = Object.freeze([
  'active',
  'inactive',
  'graduated',
  'dropped',
]);

export const TEACHER_STATUSES = Object.freeze([
  'active',
  'inactive',
  'on_leave',
]);

export const GENERAL_STATUSES = Object.freeze(['active', 'inactive']);

export const SUBJECT_TYPES = Object.freeze(['theory', 'practical', 'both']);

export const CLASS_TYPES = Object.freeze(['theory', 'practical', 'lab']);

export const ROUTINE_STATUSES = Object.freeze(['draft', 'published', 'inactive']);

export const SHIFTS = Object.freeze(['first', 'second']);

export const DAYS_OF_WEEK = Object.freeze([
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
]);

export const DEFAULT_WORKING_DAYS = Object.freeze([
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
]);

export const NOTICE_CATEGORIES = Object.freeze([
  'general',
  'academic',
  'exam',
  'event',
  'urgent',
]);

export const NOTICE_PRIORITIES = Object.freeze([
  'low',
  'normal',
  'high',
  'urgent',
]);

export const NOTICE_AUDIENCES = Object.freeze([
  'all',
  'teacher',
  'student',
  'department',
]);

export const NOTICE_TARGET_ROLES = Object.freeze([
  'all',
  'admin',
  'teacher',
  'student',
]);

export const NOTICE_STATUSES = Object.freeze(['draft', 'published', 'archived']);

export const ATTENDANCE_STATUSES = Object.freeze([
  'present',
  'absent',
  'late',
  'excused',
]);

export const EXAM_TYPES = Object.freeze([
  'midterm',
  'final',
  'practical',
  'supplementary',
  'semester_final',
]);

export const RESULT_STATUSES = Object.freeze(['draft', 'published', 'archived']);

export const PASS_STATUSES = Object.freeze(['pass', 'fail']);

export const MATERIAL_TYPES = Object.freeze([
  'pdf',
  'doc',
  'slides',
  'video',
  'link',
  'image',
  'other',
]);

// Standard BTEB 4.00 grading scale
export const GRADE_SCALE = Object.freeze([
  { minPercent: 80, grade: 'A+', gradePoint: 4.0 },
  { minPercent: 75, grade: 'A', gradePoint: 3.75 },
  { minPercent: 70, grade: 'A-', gradePoint: 3.5 },
  { minPercent: 65, grade: 'B+', gradePoint: 3.25 },
  { minPercent: 60, grade: 'B', gradePoint: 3.0 },
  { minPercent: 55, grade: 'B-', gradePoint: 2.75 },
  { minPercent: 50, grade: 'C+', gradePoint: 2.5 },
  { minPercent: 45, grade: 'C', gradePoint: 2.25 },
  { minPercent: 40, grade: 'D', gradePoint: 2.0 },
  { minPercent: 0, grade: 'F', gradePoint: 0.0 },
]);

export const GRADES = Object.freeze(GRADE_SCALE.map((entry) => entry.grade));
