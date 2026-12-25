# Database Schema — Feni Government Polytechnic Institute SMS

MongoDB Atlas schema built with the **official MongoDB Node.js driver** (`mongodb`).
Every collection uses:
- Strict server-side `$jsonSchema` validation (`validationLevel: 'strict'`, `validationAction: 'error'`)
- Application-level validation and normalization via `backend/src/db/validators.js` and `backend/src/models/*.js`
- `createdAt` and `updatedAt` timestamps on every document
- Unique and compound indexes to prevent duplicate records

## Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o| STUDENTS : "userId (optional unique)"
    USERS ||--o| TEACHERS : "userId (optional unique)"
    USERS ||--o{ NOTICES : "createdBy"
    USERS ||--o{ RESULTS : "publishedBy"
    USERS ||--o{ STUDY_MATERIALS : "uploadedBy"

    DEPARTMENTS ||--o{ STUDENTS : "departmentId"
    DEPARTMENTS ||--o{ TEACHERS : "departmentId"
    DEPARTMENTS ||--o{ SUBJECTS : "departmentId"
    DEPARTMENTS ||--o{ ROUTINES : "departmentId"
    DEPARTMENTS ||--o{ ATTENDANCES : "departmentId"
    DEPARTMENTS ||--o{ RESULTS : "departmentId"
    DEPARTMENTS ||--o{ STUDY_MATERIALS : "departmentId"
    TEACHERS ||--o| DEPARTMENTS : "headTeacherId"

    SEMESTERS ||--o{ STUDENTS : "semesterId"
    SEMESTERS ||--o{ SUBJECTS : "semesterId"
    SEMESTERS ||--o{ ROUTINES : "semesterId"
    SEMESTERS ||--o{ ATTENDANCES : "semesterId"
    SEMESTERS ||--o{ RESULTS : "semesterId"
    SEMESTERS ||--o{ STUDY_MATERIALS : "semesterId"

    TEACHERS }o--o{ SUBJECTS : "assignedSubjects[]"
    TEACHERS ||--o{ ROUTINES : "teacherId"
    TEACHERS ||--o{ ATTENDANCES : "teacherId"
    TEACHERS ||--o{ STUDY_MATERIALS : "teacherId"

    SUBJECTS ||--o{ ROUTINES : "subjectId"
    SUBJECTS ||--o{ ATTENDANCES : "subjectId"
    SUBJECTS ||--o{ RESULTS : "subjectId"
    SUBJECTS ||--o{ STUDY_MATERIALS : "subjectId"

    STUDENTS ||--o{ ATTENDANCES : "studentId"
    STUDENTS ||--o{ RESULTS : "studentId"
    ROUTINES ||--o{ ATTENDANCES : "routineId (optional)"
```

## Collections Overview

| # | Collection | Key Unique Indexes | Main References |
|---|-----------|--------------------|-----------------|
| 1 | `users` | `email` | — |
| 2 | `students` | `studentId`, `email`, `roll`, `registrationNumber`, `userId` (partial) | `userId`, `departmentId`, `semesterId` |
| 3 | `teachers` | `teacherId`, `email`, `userId` (partial) | `userId`, `departmentId`, `assignedSubjects[]` |
| 4 | `departments` | `code`, `name` | `headTeacherId` |
| 5 | `semesters` | `number` (1–8), `name` | — |
| 6 | `subjects` | `code` | `departmentId`, `semesterId` |
| 7 | `routines` | `(departmentId, semesterId, session, shift, dayOfWeek, startTime)`, `(teacherId, session, dayOfWeek, startTime)`, `(room, session, dayOfWeek, startTime)` | `departmentId`, `semesterId`, `subjectId`, `teacherId` |
| 8 | `notices` | — | `createdBy`, `departmentIds[]`, `semesterIds[]` |
| 9 | `attendances` | `(studentId, subjectId, date)` *(UTC midnight)* | `studentId`, `subjectId`, `departmentId`, `semesterId`, `teacherId`, `routineId` |
| 10 | `results` | `(studentId, subjectId, semesterId, session, examType)` | `studentId`, `subjectId`, `departmentId`, `semesterId`, `publishedBy` |
| 11 | `studyMaterials` | — | `departmentId`, `semesterId`, `subjectId`, `uploadedBy`, `teacherId` |

## Duplicate Prevention Highlights

- **Attendance:** `date` is normalized to UTC midnight (`YYYY-MM-DDT00:00:00.000Z`) and guarded by unique compound index `{ studentId: 1, subjectId: 1, date: 1 }`. `AttendanceModel.upsertAttendance()` safely updates existing records instead of duplicating.
- **Results:** Guarded by unique compound index `{ studentId: 1, subjectId: 1, semesterId: 1, session: 1, examType: 1 }`. `ResultModel.upsertResult()` updates existing records cleanly, and `calculateGrade()` implements the BTEB 4.00 grading scale.
- **Routines:** Three unique compound indexes prevent batch, teacher, and classroom double-booking.
- **Students & Teachers:** Multiple records with `userId: null` are allowed (pre-account import), while assigned `userId` ObjectIds are strictly unique via partial filter `{ userId: { $type: 'objectId' } }`.

## Applying the Schema

```bash
npm run db:init
```

This runs `backend/src/scripts/initDb.js`, which idempotently creates all 11 collections with strict `$jsonSchema` validators and applies every index on MongoDB Atlas.
