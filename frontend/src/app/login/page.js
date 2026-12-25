import LoginForm from '@/components/LoginForm';

export const metadata = {
  title: 'Sign In | Feni Government Polytechnic Institute SMS',
  description:
    'Sign in to the Feni Government Polytechnic Institute Student Management System.',
};

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/40 to-slate-100 px-4 py-12">
      <LoginForm />
      <p className="mt-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} Feni Government Polytechnic Institute,
        Bangladesh
      </p>
    </main>
  );
}
