import TeacherLayoutClient from '@/components/teacher/TeacherLayoutClient';

export const metadata = {
  title: 'Teacher Portal | Feni Government Polytechnic Institute SMS',
};

export default function TeacherLayout({ children }) {
  return <TeacherLayoutClient>{children}</TeacherLayoutClient>;
}
