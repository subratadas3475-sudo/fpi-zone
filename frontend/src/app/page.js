import Link from 'next/link';
import ApiStatusBadge from '@/components/ApiStatusBadge';
import { InstituteLogo } from '@/components/icons/Icons';

const ROLES = [
  {
    name: 'Admin',
    themeLabel: 'Navy Blue',
    description:
      'Manage students, teachers, departments, semesters, subjects, class routines, notices, grading rules, and institutional oversight.',
    features: ['User & Academic Management', 'Conflict-Free Routines', 'Grading & Moderation'],
    accentBar: 'bg-admin',
    badgeBg: 'bg-admin-soft text-admin',
    borderHover: 'hover:border-admin/40',
    dotColor: 'bg-admin',
    buttonClass: 'bg-admin text-white hover:bg-admin-secondary focus:ring-admin/25',
  },
  {
    name: 'Teacher',
    themeLabel: 'Forest Green',
    description:
      'Access assigned subjects and weekly routines, take daily attendance, enter bulk results, and share study materials with students.',
    features: ['Attendance Tracking', 'Bulk Marks Entry', 'Study Materials Upload'],
    accentBar: 'bg-teacher',
    badgeBg: 'bg-teacher-soft text-teacher',
    borderHover: 'hover:border-teacher/40',
    dotColor: 'bg-teacher',
    buttonClass: 'bg-teacher text-white hover:bg-teacher-secondary focus:ring-teacher/25',
  },
  {
    name: 'Student',
    themeLabel: 'Orange',
    description:
      'Track personal attendance percentages, view published results and GPA, check class routines, read notices, and download study materials.',
    features: ['Attendance Summary', 'Published Results & GPA', 'Routine & Resources'],
    accentBar: 'bg-student',
    badgeBg: 'bg-student-soft text-student-dark',
    borderHover: 'hover:border-student/40',
    dotColor: 'bg-student',
    buttonClass: 'bg-student text-white hover:bg-student-secondary focus:ring-student/25',
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <InstituteLogo className="h-9 w-9 shrink-0" bgColor="#172554" accentColor="#93C5FD" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight text-slate-900">
                Feni Government Polytechnic Institute
              </p>
              <p className="text-xs text-slate-500">
                Student Management System
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="h-2.5 w-2.5 rounded-full bg-admin" title="Admin: Navy Blue" />
              <span className="h-2.5 w-2.5 rounded-full bg-teacher" title="Teacher: Forest Green" />
              <span className="h-2.5 w-2.5 rounded-full bg-student" title="Student: Orange" />
              <span className="ml-1 text-xs font-medium text-slate-500">
                Feni, Bangladesh
              </span>
            </div>

            <Link
              href="/login"
              className="rounded-lg bg-admin px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-admin-secondary focus:outline-none focus:ring-2 focus:ring-admin/25 sm:text-sm"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-slate-200/70 bg-gradient-to-b from-white to-[#F8FAFC]">
          <div className="mx-auto max-w-6xl px-4 pb-14 pt-14 text-center sm:px-6 sm:pt-20 lg:px-8">
            <div className="mb-6 flex justify-center">
              <ApiStatusBadge />
            </div>

            <h1 className="mx-auto max-w-3xl text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              Feni Government Polytechnic Institute
            </h1>
            <p className="mx-auto mt-3 max-w-2xl text-lg font-semibold text-admin sm:text-xl">
              Integrated Student Management System
            </p>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              A unified institutional platform connecting administrators, faculty
              members, and students for streamlined academic records, schedules,
              attendance, results, notices, and learning resources.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/login"
                className="inline-flex items-center rounded-lg bg-admin px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-admin-secondary focus:outline-none focus:ring-2 focus:ring-admin/25"
              >
                Access Your Portal →
              </Link>
            </div>
          </div>
        </section>

        {/* Role Portals */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-10 text-center">
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Role-Based Portals
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Sign in through a single secure portal and get directed to your
              dedicated workspace automatically.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {ROLES.map((role) => (
              <article
                key={role.name}
                className={`flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition ${role.borderHover} hover:shadow-md`}
              >
                <div className={`h-2 w-full ${role.accentBar}`} />
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-slate-900">
                      {role.name} Portal
                    </h3>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${role.badgeBg}`}
                    >
                      <span className={`h-2 w-2 rounded-full ${role.dotColor}`} />
                      {role.themeLabel}
                    </span>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {role.description}
                  </p>

                  <ul className="mt-4 flex-1 space-y-1.5 border-t border-slate-100 pt-4 text-xs text-slate-600">
                    {role.features.map((feat) => (
                      <li key={feat} className="flex items-center gap-2">
                        <span className={`h-1.5 w-1.5 rounded-full ${role.dotColor}`} />
                        {feat}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-6">
                    <Link
                      href="/login"
                      className={`inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold shadow-xs transition focus:outline-none focus:ring-2 ${role.buttonClass}`}
                    >
                      Sign in as {role.name}
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>
            © {new Date().getFullYear()} Feni Government Polytechnic Institute,
            Bangladesh.
          </p>
          <p>Official Academic Management Portal</p>
        </div>
      </footer>
    </div>
  );
}
