import {
  AttendanceIcon,
  DashboardIcon,
  DepartmentsIcon,
  NoticesIcon,
  ProfileIcon,
  ResultsIcon,
  RoutinesIcon,
  SemestersIcon,
  StudentsIcon,
  StudyMaterialsIcon,
  SubjectsIcon,
  TeachersIcon,
} from '@/components/icons/Icons';

export const ADMIN_NAV_ITEMS = [
  { label: 'Dashboard', href: '/admin/dashboard', icon: DashboardIcon },
  { label: 'Students', href: '/admin/students', icon: StudentsIcon },
  { label: 'Teachers', href: '/admin/teachers', icon: TeachersIcon },
  { label: 'Departments', href: '/admin/departments', icon: DepartmentsIcon },
  { label: 'Semesters', href: '/admin/semesters', icon: SemestersIcon },
  { label: 'Subjects', href: '/admin/subjects', icon: SubjectsIcon },
  {
    label: 'Subject Assignments',
    href: '/admin/subject-assignments',
    icon: TeachersIcon,
  },
  { label: 'Class Routines', href: '/admin/routines', icon: RoutinesIcon },
  { label: 'Notices', href: '/admin/notices', icon: NoticesIcon },
  { label: 'Attendance', href: '/admin/attendance', icon: AttendanceIcon },
  { label: 'Results', href: '/admin/results', icon: ResultsIcon },
  {
    label: 'Study Materials',
    href: '/admin/study-materials',
    icon: StudyMaterialsIcon,
  },
  { label: 'Profile', href: '/admin/profile', icon: ProfileIcon },
];

export const ADMIN_BREADCRUMB_LABELS = {
  admin: 'Admin',
  dashboard: 'Dashboard',
  students: 'Students',
  teachers: 'Teachers',
  departments: 'Departments',
  semesters: 'Semesters',
  subjects: 'Subjects',
  'subject-assignments': 'Subject Assignments',
  routines: 'Class Routines',
  notices: 'Notices',
  attendance: 'Attendance',
  results: 'Results',
  'study-materials': 'Study Materials',
  profile: 'Profile',
};

export const TEACHER_NAV_ITEMS = [
  { label: 'Dashboard', href: '/teacher/dashboard', icon: DashboardIcon },
  { label: 'My Routine', href: '/teacher/routines', icon: RoutinesIcon },
  { label: 'Attendance', href: '/teacher/attendance', icon: AttendanceIcon },
  { label: 'Results', href: '/teacher/results', icon: ResultsIcon },
  {
    label: 'Study Materials',
    href: '/teacher/study-materials',
    icon: StudyMaterialsIcon,
  },
  { label: 'Notices', href: '/teacher/notices', icon: NoticesIcon },
  { label: 'My Profile', href: '/teacher/profile', icon: ProfileIcon },
];

export const TEACHER_BREADCRUMB_LABELS = {
  teacher: 'Teacher',
  dashboard: 'Dashboard',
  routines: 'My Routine',
  attendance: 'Attendance',
  results: 'Results',
  'study-materials': 'Study Materials',
  notices: 'Notices',
  profile: 'My Profile',
};

export const STUDENT_NAV_ITEMS = [
  { label: 'Dashboard', href: '/student/dashboard', icon: DashboardIcon },
  { label: 'My Attendance', href: '/student/attendance', icon: AttendanceIcon },
  { label: 'My Results', href: '/student/results', icon: ResultsIcon },
  { label: 'Class Routine', href: '/student/routines', icon: RoutinesIcon },
  { label: 'Notices', href: '/student/notices', icon: NoticesIcon },
  {
    label: 'Study Materials',
    href: '/student/study-materials',
    icon: StudyMaterialsIcon,
  },
  { label: 'My Profile', href: '/student/profile', icon: ProfileIcon },
];

export const STUDENT_BREADCRUMB_LABELS = {
  student: 'Student',
  dashboard: 'Dashboard',
  attendance: 'My Attendance',
  results: 'My Results',
  routines: 'Class Routine',
  notices: 'Notices',
  'study-materials': 'Study Materials',
  profile: 'My Profile',
};
