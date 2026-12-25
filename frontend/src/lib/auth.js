export const ROLE_DASHBOARD_PATHS = Object.freeze({
  admin: '/admin/dashboard',
  teacher: '/teacher/dashboard',
  student: '/student/dashboard',
});

export function getRedirectPathForRole(role) {
  return ROLE_DASHBOARD_PATHS[role] || '/login';
}

export const ROLE_META = Object.freeze({
  admin: {
    label: 'Admin',
    portalTitle: 'Admin Dashboard',
    themeLabel: 'Navy Blue',
    headerBg: 'bg-admin',
    accentBg: 'bg-admin-light',
    softBg: 'bg-admin-soft',
    textAccent: 'text-admin',
    borderAccent: 'border-admin/20',
    dotBg: 'bg-admin',
    buttonBg: 'bg-admin hover:bg-admin-light',
    description:
      'Manage departments, academic sessions, teacher & student accounts, and system administration.',
  },
  teacher: {
    label: 'Teacher',
    portalTitle: 'Teacher Dashboard',
    themeLabel: 'Forest Green',
    headerBg: 'bg-teacher',
    accentBg: 'bg-teacher-light',
    softBg: 'bg-teacher-soft',
    textAccent: 'text-teacher',
    borderAccent: 'border-teacher/20',
    dotBg: 'bg-teacher',
    buttonBg: 'bg-teacher hover:bg-teacher-light',
    description:
      'Access assigned subjects, class routines, attendance tracking, results, and study materials.',
  },
  student: {
    label: 'Student',
    portalTitle: 'Student Dashboard',
    themeLabel: 'Orange',
    headerBg: 'bg-student',
    accentBg: 'bg-student-dark',
    softBg: 'bg-student-soft',
    textAccent: 'text-student-dark',
    borderAccent: 'border-student/20',
    dotBg: 'bg-student',
    buttonBg: 'bg-student hover:bg-student-dark',
    description:
      'View your class routine, attendance records, semester results, notices, and study materials.',
  },
});
