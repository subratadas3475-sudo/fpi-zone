import { connectToDatabase, disconnectFromDatabase } from '../config/db.js';
import {
  DepartmentModel,
  SemesterModel,
  SubjectModel,
} from '../models/index.js';

const DEPARTMENTS = [
  {
    code: 'CST',
    name: 'Computer Science & Technology',
    shortName: 'Computer',
    description: 'Diploma in Computer Science & Technology',
  },
  {
    code: 'CT',
    name: 'Civil Technology',
    shortName: 'Civil',
    description: 'Diploma in Civil Engineering',
  },
  {
    code: 'ET',
    name: 'Electrical Technology',
    shortName: 'Electrical',
    description: 'Diploma in Electrical Engineering',
  },
  {
    code: 'ENT',
    name: 'Electronics Technology',
    shortName: 'Electronics',
    description: 'Diploma in Electronics Engineering',
  },
  {
    code: 'MT',
    name: 'Mechanical Technology',
    shortName: 'Mechanical',
    description: 'Diploma in Mechanical Engineering',
  },
  {
    code: 'PT',
    name: 'Power Technology',
    shortName: 'Power',
    description: 'Diploma in Power Engineering',
  },
];

const SEMESTERS = [
  { number: 1, name: '1st Semester' },
  { number: 2, name: '2nd Semester' },
  { number: 3, name: '3rd Semester' },
  { number: 4, name: '4th Semester' },
  { number: 5, name: '5th Semester' },
  { number: 6, name: '6th Semester' },
  { number: 7, name: '7th Semester' },
  { number: 8, name: '8th Semester' },
];

const SUBJECT_SEEDS = [
  { code: '28511', name: 'Computer Application', dept: 'CST', sem: 1, credit: 2, theoryMarks: 0, practicalMarks: 100 },
  { code: '28521', name: 'Python Programming', dept: 'CST', sem: 2, credit: 4, theoryMarks: 100, practicalMarks: 100 },
  { code: '28531', name: 'Application Development Using Python', dept: 'CST', sem: 3, credit: 4, theoryMarks: 100, practicalMarks: 100 },
  { code: '28541', name: 'Data Structure & Algorithm', dept: 'CST', sem: 4, credit: 4, theoryMarks: 100, practicalMarks: 100 },
  { code: '28551', name: 'Database Management System', dept: 'CST', sem: 5, credit: 4, theoryMarks: 100, practicalMarks: 100 },
  { code: '28561', name: 'Web Design & Development', dept: 'CST', sem: 6, credit: 4, theoryMarks: 100, practicalMarks: 100 },
  { code: '26411', name: 'Engineering Drawing', dept: 'CT', sem: 1, credit: 2, theoryMarks: 0, practicalMarks: 100 },
  { code: '26431', name: 'Surveying-1', dept: 'CT', sem: 3, credit: 4, theoryMarks: 100, practicalMarks: 100 },
  { code: '26711', name: 'Basic Electricity', dept: 'ET', sem: 1, credit: 4, theoryMarks: 100, practicalMarks: 100 },
  { code: '26731', name: 'Electrical Circuits-1', dept: 'ET', sem: 3, credit: 4, theoryMarks: 100, practicalMarks: 100 },
  { code: '26811', name: 'Basic Electronics', dept: 'ENT', sem: 1, credit: 4, theoryMarks: 100, practicalMarks: 100 },
  { code: '27011', name: 'Basic Workshop Practice', dept: 'MT', sem: 1, credit: 2, theoryMarks: 0, practicalMarks: 100 },
  { code: '27111', name: 'Power Plant Engineering', dept: 'PT', sem: 2, credit: 3, theoryMarks: 100, practicalMarks: 50 },
];

async function seedAcademicData() {
  await connectToDatabase();

  const deptMap = new Map();
  let deptCreated = 0;
  for (const dept of DEPARTMENTS) {
    let existing = await DepartmentModel.findByCode(dept.code);
    if (!existing) {
      existing = await DepartmentModel.create({ ...dept, status: 'active' });
      deptCreated += 1;
    }
    deptMap.set(dept.code, existing._id);
  }

  const semMap = new Map();
  let semCreated = 0;
  for (const sem of SEMESTERS) {
    let existing = await SemesterModel.findByNumber(sem.number);
    if (!existing) {
      existing = await SemesterModel.create({ ...sem, status: 'active' });
      semCreated += 1;
    }
    semMap.set(sem.number, existing._id);
  }

  let subjCreated = 0;
  for (const subj of SUBJECT_SEEDS) {
    const existing = await SubjectModel.findByCode(subj.code);
    if (!existing) {
      await SubjectModel.create({
        code: subj.code,
        name: subj.name,
        departmentId: deptMap.get(subj.dept),
        semesterId: semMap.get(subj.sem),
        credit: subj.credit,
        theoryMarks: subj.theoryMarks,
        practicalMarks: subj.practicalMarks,
        status: 'active',
      });
      subjCreated += 1;
    }
  }

  console.log(
    `[Seed Academic] Departments created: ${deptCreated}/${DEPARTMENTS.length}, Semesters created: ${semCreated}/${SEMESTERS.length}, Subjects created: ${subjCreated}/${SUBJECT_SEEDS.length}`
  );
}

seedAcademicData()
  .catch((error) => {
    console.error(`[Seed Academic] Failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectFromDatabase();
  });
