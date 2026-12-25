'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchApi } from '@/lib/api';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  DataTable,
} from '@/components/ui';
import {
  AttendanceIcon,
  ClockIcon,
  NoticesIcon,
  RefreshIcon,
  ResultsIcon,
  RoutinesIcon,
  StudyMaterialsIcon,
  SubjectsIcon,
} from '@/components/icons/Icons';

const EXAM_TYPE_LABELS = {
  midterm: 'Midterm',
  final: 'Final',
  practical: 'Practical',
  supplementary: 'Supplementary',
  semester_final: 'Semester Final',
};

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function StudentStatCard({ label, value, subtitle, icon: Icon, loading }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-student/40 hover:shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {label}
          </p>
          {loading ? (
            <div className="mt-3 h-8 w-16 animate-pulse rounded-md bg-slate-200" />
          ) : (
            <p className="mt-2 text-3xl font-bold tracking-tight text-student">
              {value}
            </p>
          )}
          {subtitle && (
            <p className="mt-1.5 text-xs text-slate-500">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-student-soft text-student">
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}

export default function StudentOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async ({ isRefresh = false } = {}) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    try {
      const res = await fetchApi('/student/dashboard', { cache: 'no-store' });
      setData(res || null);
    } catch (err) {
      setError(err?.message || 'Failed to load student dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const student = data?.student;
  const overview = data?.overview;
  const stats = overview?.stats || {
    attendancePercentage: 0,
    totalClasses: 0,
    totalSubjects: 0,
    todaysClasses: 0,
  };
  const latestResult = overview?.latestResult || null;
  const todaysClasses = overview?.todaysClasses || [];
  const recentNotices = overview?.recentNotices || [];
  const recentStudyMaterials = overview?.recentStudyMaterials || [];

  const classColumns = [
    {
      key: 'time',
      label: 'Time',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">
            {row.startTime} – {row.endTime}
          </p>
          <p className="text-[11px] capitalize text-slate-500">
            {row.shift} shift
          </p>
        </div>
      ),
    },
    {
      key: 'subject',
      label: 'Subject',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.subjectName || '—'}</p>
          <p className="text-xs text-slate-500">{row.subjectCode || '—'}</p>
        </div>
      ),
    },
    {
      key: 'teacher',
      label: 'Teacher',
      render: (row) => row.teacherName || '—',
    },
    {
      key: 'room',
      label: 'Room',
      render: (row) => <Badge tone="amber">{row.room}</Badge>,
    },
    {
      key: 'classType',
      label: 'Type',
      render: (row) => <Badge>{row.classType}</Badge>,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Student Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Welcome back,{' '}
            <span className="font-semibold text-student">
              {student?.name || data?.user?.name || 'Student'}
            </span>
            . Personal academic overview and updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {overview?.today && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-slate-500">
              <ClockIcon className="h-3.5 w-3.5" />
              {overview.today} · {overview.currentTime} (BST)
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            loading={refreshing}
            onClick={() => loadDashboard({ isRefresh: true })}
          >
            {!refreshing && <RefreshIcon className="h-3.5 w-3.5" />}
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Student Identity Card */}
      <Card className="overflow-hidden border-student/20">
        <div className="h-1.5 w-full bg-gradient-to-r from-student to-student-secondary" />
        <CardBody className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar
              src={student?.photo}
              name={student?.name || data?.user?.name || 'Student'}
              size="xl"
              className="border-2 border-student-soft"
            />
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-slate-900">
                {loading ? (
                  <span
                    className="inline-block h-5 w-40 animate-pulse rounded bg-slate-200 align-middle"
                    aria-label="Loading student name"
                  />
                ) : (
                  student?.name || '—'
                )}
              </h2>
              <p className="text-sm font-medium text-student">
                {student?.studentId || '—'}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {student?.department?.code && (
                  <Badge tone="amber">{student.department.code}</Badge>
                )}
                {student?.semester?.name && (
                  <Badge tone="slate">{student.semester.name}</Badge>
                )}
                {student?.session && (
                  <Badge tone="slate">Session {student.session}</Badge>
                )}
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-x-8 gap-y-2.5 text-sm sm:text-right">
            <div>
              <dt className="text-[11px] font-medium uppercase text-slate-500">
                Roll
              </dt>
              <dd className="font-semibold text-slate-900">
                {student?.roll || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase text-slate-500">
                Registration No.
              </dt>
              <dd className="font-semibold text-slate-900">
                {student?.registrationNumber || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase text-slate-500">
                Department
              </dt>
              <dd className="font-semibold text-slate-900">
                {student?.department?.name || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase text-slate-500">
                Semester
              </dt>
              <dd className="font-semibold text-slate-900">
                {student?.semester?.name || '—'}
              </dd>
            </div>
          </dl>
        </CardBody>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StudentStatCard
          label="Attendance %"
          value={`${stats.attendancePercentage}%`}
          subtitle={
            stats.totalClasses > 0
              ? `${stats.totalClasses} total recorded class(es)`
              : 'No classes recorded yet'
          }
          icon={AttendanceIcon}
          loading={loading}
        />
        <StudentStatCard
          label="Total Subjects"
          value={stats.totalSubjects}
          subtitle="Active subjects in your semester"
          icon={SubjectsIcon}
          loading={loading}
        />
        <StudentStatCard
          label="Today's Classes"
          value={stats.todaysClasses}
          subtitle={
            overview?.today
              ? `Published classes for ${overview.today}`
              : 'Today’s schedule'
          }
          icon={RoutinesIcon}
          loading={loading}
        />
        <StudentStatCard
          label="Latest Result"
          value={latestResult ? latestResult.grade : '—'}
          subtitle={
            latestResult
              ? `${latestResult.subjectCode} · ${latestResult.obtainedMarks}/${latestResult.fullMarks} (${latestResult.passStatus})`
              : 'No published results yet'
          }
          icon={ResultsIcon}
          loading={loading}
        />
      </div>

      {/* Today's Classes + Latest Result Card */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Today's Classes"
            subtitle={
              overview?.today
                ? `Published schedule for ${overview.today.charAt(0).toUpperCase() + overview.today.slice(1)}`
                : 'Your daily class schedule'
            }
            action={
              <Link
                href="/student/routines"
                className="text-xs font-semibold text-student hover:underline"
              >
                Full Routine →
              </Link>
            }
          />
          <DataTable
            columns={classColumns}
            rows={todaysClasses}
            loading={loading}
            emptyTitle="No classes scheduled today"
            emptyDescription="Check your full weekly routine for upcoming classes."
          />
        </Card>

        <Card>
          <CardHeader
            title="Latest Result"
            subtitle="Most recent published result"
            action={
              <Link
                href="/student/results"
                className="text-xs font-semibold text-student hover:underline"
              >
                All Results →
              </Link>
            }
          />
          <CardBody>
            {loading ? (
              <div className="h-28 animate-pulse rounded-lg bg-slate-100" />
            ) : !latestResult ? (
              <div className="py-6 text-center">
                <ResultsIcon className="mx-auto h-6 w-6 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  No published results yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Published grades from your teachers will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl bg-student-soft p-4">
                  <div>
                    <p className="text-xs font-medium text-student-dark">
                      {latestResult.subjectCode}
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {latestResult.subjectName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {EXAM_TYPE_LABELS[latestResult.examType] ||
                        latestResult.examType}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-3xl font-bold text-student">
                      {latestResult.grade}
                    </p>
                    <p className="text-xs font-semibold text-slate-700">
                      GP {Number(latestResult.gradePoint).toFixed(2)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>
                    Marks:{' '}
                    <strong className="text-slate-900">
                      {latestResult.obtainedMarks} / {latestResult.fullMarks}
                    </strong>
                  </span>
                  <Badge>{latestResult.passStatus}</Badge>
                </div>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Recent Notices + Recent Study Materials */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Recent Notices"
            subtitle="Published notices for students"
            action={
              <Link
                href="/student/notices"
                className="text-xs font-semibold text-student hover:underline"
              >
                View all →
              </Link>
            }
          />
          <CardBody className="p-0">
            {loading ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : recentNotices.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <NoticesIcon className="mx-auto h-6 w-6 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  No notices yet
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentNotices.map((notice) => (
                  <li key={notice._id}>
                    <Link
                      href={`/student/notices/${notice._id}`}
                      className="block px-5 py-3.5 transition hover:bg-slate-50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-1 text-sm font-semibold text-slate-900">
                          {notice.title}
                        </p>
                        <Badge>{notice.priority || 'normal'}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatDate(notice.publishedAt || notice.createdAt)} ·{' '}
                        <span className="capitalize">{notice.category}</span>
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Recent Study Materials"
            subtitle="Latest resources shared for your class"
            action={
              <Link
                href="/student/study-materials"
                className="text-xs font-semibold text-student hover:underline"
              >
                View all →
              </Link>
            }
          />
          <CardBody className="p-0">
            {loading ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : recentStudyMaterials.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <StudyMaterialsIcon className="mx-auto h-6 w-6 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  No study materials yet
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentStudyMaterials.map((item) => (
                  <li key={item._id}>
                    <Link
                      href="/student/study-materials"
                      className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.subjectCode || '—'} · {formatDate(item.createdAt)}
                        </p>
                      </div>
                      <Badge tone="amber">{item.materialType}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
