import {
  ATTENDANCE_STATUSES,
  CLASS_TYPES,
  COLLECTIONS,
  DAYS_OF_WEEK,
  EXAM_TYPES,
  GENERAL_STATUSES,
  GRADES,
  MATERIAL_TYPES,
  NOTICE_AUDIENCES,
  NOTICE_CATEGORIES,
  NOTICE_PRIORITIES,
  NOTICE_STATUSES,
  NOTICE_TARGET_ROLES,
  PASS_STATUSES,
  RESULT_STATUSES,
  ROLES,
  ROUTINE_STATUSES,
  SHIFTS,
  STUDENT_STATUSES,
  SUBJECT_TYPES,
  TEACHER_STATUSES,
  USER_STATUSES,
} from '../constants/collections.js';

const nullableString = { bsonType: ['string', 'null'] };
const nullableObjectId = { bsonType: ['objectId', 'null'] };
const nullableDate = { bsonType: ['date', 'null'] };
const nullableNumber = { bsonType: ['number', 'null'], minimum: 0 };

/**
 * MongoDB server-side $jsonSchema validators for all 11 collections.
 */
export const COLLECTION_SCHEMAS = Object.freeze({
  [COLLECTIONS.USERS]: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['name', 'email', 'passwordHash', 'role', 'status', 'createdAt', 'updatedAt'],
      properties: {
        name: { bsonType: 'string', minLength: 2, maxLength: 120 },
        email: { bsonType: 'string', minLength: 5, maxLength: 160 },
        passwordHash: { bsonType: 'string', minLength: 10 },
        role: { enum: ROLES },
        status: { enum: USER_STATUSES },
        lastLoginAt: nullableDate,
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },

  [COLLECTIONS.DEPARTMENTS]: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['code', 'name', 'status', 'createdAt', 'updatedAt'],
      properties: {
        code: { bsonType: 'string', minLength: 2, maxLength: 20 },
        name: { bsonType: 'string', minLength: 2, maxLength: 150 },
        shortName: nullableString,
        description: nullableString,
        headTeacherId: nullableObjectId,
        status: { enum: GENERAL_STATUSES },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },

  [COLLECTIONS.SEMESTERS]: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['number', 'name', 'status', 'createdAt', 'updatedAt'],
      properties: {
        number: { bsonType: 'int', minimum: 1, maximum: 8 },
        name: { bsonType: 'string', minLength: 2, maxLength: 60 },
        status: { enum: GENERAL_STATUSES },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },

  [COLLECTIONS.SUBJECTS]: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        'code',
        'name',
        'departmentId',
        'semesterId',
        'credit',
        'subjectType',
        'theoryMarks',
        'practicalMarks',
        'totalMarks',
        'status',
        'createdAt',
        'updatedAt',
      ],
      properties: {
        code: { bsonType: 'string', minLength: 2, maxLength: 20 },
        name: { bsonType: 'string', minLength: 2, maxLength: 160 },
        departmentId: { bsonType: 'objectId' },
        semesterId: { bsonType: 'objectId' },
        credit: { bsonType: 'number', minimum: 0.5, maximum: 20 },
        subjectType: { enum: SUBJECT_TYPES },
        theoryMarks: { bsonType: 'number', minimum: 0 },
        practicalMarks: { bsonType: 'number', minimum: 0 },
        totalMarks: { bsonType: 'number', minimum: 1 },
        description: nullableString,
        status: { enum: GENERAL_STATUSES },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },

  [COLLECTIONS.STUDENTS]: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        'studentId',
        'name',
        'email',
        'roll',
        'registrationNumber',
        'departmentId',
        'semesterId',
        'session',
        'phone',
        'status',
        'createdAt',
        'updatedAt',
      ],
      properties: {
        userId: nullableObjectId,
        studentId: { bsonType: 'string', minLength: 2, maxLength: 40 },
        name: { bsonType: 'string', minLength: 2, maxLength: 120 },
        email: { bsonType: 'string', minLength: 5, maxLength: 160 },
        roll: { bsonType: 'string', minLength: 1, maxLength: 30 },
        registrationNumber: { bsonType: 'string', minLength: 1, maxLength: 40 },
        departmentId: { bsonType: 'objectId' },
        semesterId: { bsonType: 'objectId' },
        session: { bsonType: 'string', pattern: '^\\d{4}-\\d{2,4}$' },
        shift: { enum: [...SHIFTS, null] },
        phone: { bsonType: 'string', minLength: 7, maxLength: 25 },
        photo: nullableString,
        status: { enum: STUDENT_STATUSES },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },

  [COLLECTIONS.TEACHERS]: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        'teacherId',
        'name',
        'email',
        'designation',
        'departmentId',
        'assignedSubjects',
        'phone',
        'status',
        'createdAt',
        'updatedAt',
      ],
      properties: {
        userId: nullableObjectId,
        teacherId: { bsonType: 'string', minLength: 2, maxLength: 40 },
        name: { bsonType: 'string', minLength: 2, maxLength: 120 },
        email: { bsonType: 'string', minLength: 5, maxLength: 160 },
        designation: { bsonType: 'string', minLength: 2, maxLength: 100 },
        departmentId: { bsonType: 'objectId' },
        assignedSubjects: {
          bsonType: 'array',
          uniqueItems: true,
          items: { bsonType: 'objectId' },
        },
        phone: { bsonType: 'string', minLength: 7, maxLength: 25 },
        photo: nullableString,
        status: { enum: TEACHER_STATUSES },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },

  [COLLECTIONS.ROUTINES]: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        'departmentId',
        'semesterId',
        'subjectId',
        'teacherId',
        'session',
        'shift',
        'dayOfWeek',
        'startTime',
        'endTime',
        'room',
        'classType',
        'status',
        'createdAt',
        'updatedAt',
      ],
      properties: {
        departmentId: { bsonType: 'objectId' },
        semesterId: { bsonType: 'objectId' },
        subjectId: { bsonType: 'objectId' },
        teacherId: { bsonType: 'objectId' },
        session: { bsonType: 'string', pattern: '^\\d{4}-\\d{2,4}$' },
        shift: { enum: SHIFTS },
        dayOfWeek: { enum: DAYS_OF_WEEK },
        startTime: { bsonType: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
        endTime: { bsonType: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
        room: { bsonType: 'string', minLength: 1, maxLength: 40 },
        classType: { enum: CLASS_TYPES },
        status: { enum: ROUTINE_STATUSES },
        publishedAt: nullableDate,
        publishedBy: nullableObjectId,
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },

  [COLLECTIONS.NOTICES]: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        'title',
        'content',
        'category',
        'targetRoles',
        'departmentIds',
        'semesterIds',
        'attachments',
        'createdBy',
        'isPinned',
        'status',
        'createdAt',
        'updatedAt',
      ],
      properties: {
        title: { bsonType: 'string', minLength: 3, maxLength: 200 },
        content: { bsonType: 'string', minLength: 3 },
        category: { enum: NOTICE_CATEGORIES },
        priority: { enum: NOTICE_PRIORITIES },
        targetAudience: { enum: NOTICE_AUDIENCES },
        targetRoles: {
          bsonType: 'array',
          minItems: 1,
          uniqueItems: true,
          items: { enum: NOTICE_TARGET_ROLES },
        },
        departmentIds: {
          bsonType: 'array',
          uniqueItems: true,
          items: { bsonType: 'objectId' },
        },
        semesterIds: {
          bsonType: 'array',
          uniqueItems: true,
          items: { bsonType: 'objectId' },
        },
        attachments: {
          bsonType: 'array',
          items: {
            bsonType: 'object',
            required: ['name', 'url'],
            properties: {
              name: { bsonType: 'string', minLength: 1 },
              url: { bsonType: 'string', minLength: 1 },
              mimeType: nullableString,
            },
          },
        },
        createdBy: { bsonType: 'objectId' },
        publishedAt: nullableDate,
        expiresAt: nullableDate,
        isPinned: { bsonType: 'bool' },
        status: { enum: NOTICE_STATUSES },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },

  [COLLECTIONS.ATTENDANCES]: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        'studentId',
        'subjectId',
        'departmentId',
        'semesterId',
        'teacherId',
        'session',
        'date',
        'status',
        'createdAt',
        'updatedAt',
      ],
      properties: {
        studentId: { bsonType: 'objectId' },
        subjectId: { bsonType: 'objectId' },
        departmentId: { bsonType: 'objectId' },
        semesterId: { bsonType: 'objectId' },
        teacherId: { bsonType: 'objectId' },
        routineId: nullableObjectId,
        session: { bsonType: 'string', pattern: '^\\d{4}-\\d{2,4}$' },
        date: { bsonType: 'date' },
        status: { enum: ATTENDANCE_STATUSES },
        remarks: nullableString,
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },

  [COLLECTIONS.RESULTS]: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        'studentId',
        'subjectId',
        'departmentId',
        'semesterId',
        'session',
        'examType',
        'fullMarks',
        'obtainedMarks',
        'grade',
        'gradePoint',
        'passStatus',
        'status',
        'createdAt',
        'updatedAt',
      ],
      properties: {
        studentId: { bsonType: 'objectId' },
        subjectId: { bsonType: 'objectId' },
        teacherId: nullableObjectId,
        departmentId: { bsonType: 'objectId' },
        semesterId: { bsonType: 'objectId' },
        session: { bsonType: 'string', pattern: '^\\d{4}-\\d{2,4}$' },
        examType: { enum: EXAM_TYPES },
        fullMarks: { bsonType: 'number', minimum: 1 },
        obtainedMarks: { bsonType: 'number', minimum: 0 },
        theoryMarks: { bsonType: 'number', minimum: 0 },
        practicalMarks: { bsonType: 'number', minimum: 0 },
        totalMarks: { bsonType: 'number', minimum: 0 },
        grade: { bsonType: 'string', minLength: 1, maxLength: 10 },
        gradePoint: { bsonType: 'number', minimum: 0 },
        passStatus: { enum: PASS_STATUSES },
        remarks: nullableString,
        publishedBy: nullableObjectId,
        publishedAt: nullableDate,
        status: { enum: RESULT_STATUSES },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },

  [COLLECTIONS.STUDY_MATERIALS]: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        'title',
        'departmentId',
        'semesterId',
        'subjectId',
        'uploadedBy',
        'materialType',
        'fileUrl',
        'tags',
        'status',
        'createdAt',
        'updatedAt',
      ],
      properties: {
        title: { bsonType: 'string', minLength: 2, maxLength: 200 },
        description: nullableString,
        departmentId: { bsonType: 'objectId' },
        semesterId: { bsonType: 'objectId' },
        subjectId: { bsonType: 'objectId' },
        uploadedBy: { bsonType: 'objectId' },
        teacherId: nullableObjectId,
        materialType: { enum: MATERIAL_TYPES },
        fileUrl: { bsonType: 'string', minLength: 1 },
        fileName: nullableString,
        fileSizeBytes: nullableNumber,
        mimeType: nullableString,
        storageProvider: nullableString,
        storageKey: nullableString,
        tags: {
          bsonType: 'array',
          uniqueItems: true,
          items: { bsonType: 'string' },
        },
        status: { enum: GENERAL_STATUSES },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },
});

/**
 * Unique and performance indexes for all 11 collections.
 */
export const COLLECTION_INDEXES = Object.freeze({
  [COLLECTIONS.USERS]: [
    { key: { email: 1 }, name: 'uniq_users_email', unique: true },
    { key: { role: 1, status: 1 }, name: 'idx_users_role_status' },
  ],

  [COLLECTIONS.DEPARTMENTS]: [
    { key: { code: 1 }, name: 'uniq_departments_code', unique: true },
    { key: { name: 1 }, name: 'uniq_departments_name', unique: true },
    { key: { status: 1 }, name: 'idx_departments_status' },
  ],

  [COLLECTIONS.SEMESTERS]: [
    { key: { number: 1 }, name: 'uniq_semesters_number', unique: true },
    { key: { name: 1 }, name: 'uniq_semesters_name', unique: true },
  ],

  [COLLECTIONS.SUBJECTS]: [
    { key: { code: 1 }, name: 'uniq_subjects_code', unique: true },
    {
      key: { departmentId: 1, semesterId: 1, status: 1 },
      name: 'idx_subjects_dept_sem_status',
    },
  ],

  [COLLECTIONS.STUDENTS]: [
    { key: { studentId: 1 }, name: 'uniq_students_studentId', unique: true },
    { key: { email: 1 }, name: 'uniq_students_email', unique: true },
    { key: { roll: 1 }, name: 'uniq_students_roll', unique: true },
    {
      key: { registrationNumber: 1 },
      name: 'uniq_students_registrationNumber',
      unique: true,
    },
    {
      key: { userId: 1 },
      name: 'uniq_students_userId_when_set',
      unique: true,
      partialFilterExpression: { userId: { $type: 'objectId' } },
    },
    {
      key: { departmentId: 1, semesterId: 1, session: 1, status: 1 },
      name: 'idx_students_dept_sem_session_status',
    },
  ],

  [COLLECTIONS.TEACHERS]: [
    { key: { teacherId: 1 }, name: 'uniq_teachers_teacherId', unique: true },
    { key: { email: 1 }, name: 'uniq_teachers_email', unique: true },
    {
      key: { userId: 1 },
      name: 'uniq_teachers_userId_when_set',
      unique: true,
      partialFilterExpression: { userId: { $type: 'objectId' } },
    },
    {
      key: { departmentId: 1, status: 1 },
      name: 'idx_teachers_dept_status',
    },
    { key: { assignedSubjects: 1 }, name: 'idx_teachers_assignedSubjects' },
  ],

  [COLLECTIONS.ROUTINES]: [
    {
      key: {
        departmentId: 1,
        semesterId: 1,
        session: 1,
        shift: 1,
        dayOfWeek: 1,
        startTime: 1,
      },
      name: 'uniq_routines_batch_slot',
      unique: true,
    },
    {
      key: { teacherId: 1, session: 1, dayOfWeek: 1, startTime: 1 },
      name: 'uniq_routines_teacher_slot',
      unique: true,
    },
    {
      key: { room: 1, session: 1, dayOfWeek: 1, startTime: 1 },
      name: 'uniq_routines_room_slot',
      unique: true,
    },
  ],

  [COLLECTIONS.NOTICES]: [
    {
      key: { status: 1, isPinned: -1, publishedAt: -1 },
      name: 'idx_notices_status_pin_published',
    },
    { key: { targetRoles: 1 }, name: 'idx_notices_targetRoles' },
    { key: { departmentIds: 1 }, name: 'idx_notices_departmentIds' },
    { key: { semesterIds: 1 }, name: 'idx_notices_semesterIds' },
    { key: { createdBy: 1 }, name: 'idx_notices_createdBy' },
  ],

  [COLLECTIONS.ATTENDANCES]: [
    // Prevents duplicate attendance for the same student, subject, and calendar day
    {
      key: { studentId: 1, subjectId: 1, date: 1 },
      name: 'uniq_attendances_student_subject_date',
      unique: true,
    },
    {
      key: { departmentId: 1, semesterId: 1, subjectId: 1, date: -1 },
      name: 'idx_attendances_class_date',
    },
    { key: { teacherId: 1, date: -1 }, name: 'idx_attendances_teacher_date' },
  ],

  [COLLECTIONS.RESULTS]: [
    // Prevents duplicate results for the same student, subject, semester, session, and exam type
    {
      key: {
        studentId: 1,
        subjectId: 1,
        semesterId: 1,
        session: 1,
        examType: 1,
      },
      name: 'uniq_results_student_subject_sem_session_exam',
      unique: true,
    },
    {
      key: { studentId: 1, semesterId: 1, status: 1 },
      name: 'idx_results_student_sem_status',
    },
    {
      key: { departmentId: 1, semesterId: 1, subjectId: 1, examType: 1 },
      name: 'idx_results_class_exam',
    },
  ],

  [COLLECTIONS.STUDY_MATERIALS]: [
    {
      key: { departmentId: 1, semesterId: 1, subjectId: 1, status: 1 },
      name: 'idx_materials_dept_sem_subject_status',
    },
    {
      key: { uploadedBy: 1, createdAt: -1 },
      name: 'idx_materials_uploader_created',
    },
    { key: { tags: 1 }, name: 'idx_materials_tags' },
  ],
});
