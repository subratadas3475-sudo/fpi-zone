import StudentLayoutClient from '@/components/student/StudentLayoutClient';

export const metadata = {
  title: 'Student Portal | Feni Government Polytechnic Institute SMS',
};

export default function StudentLayout({ children }) {
  return <StudentLayoutClient>{children}</StudentLayoutClient>;
}
