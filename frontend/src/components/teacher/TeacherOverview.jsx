'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchApi } from '@/lib/api';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  DataTable,
} from '@/components/ui';
import {
  ClockIcon,
  NoticesIcon,
  RefreshIcon,
  RoutinesIcon,
  StudentsIcon,
  StudyMaterialsIcon,
  SubjectsIcon,
} from '@/components/icons/Icons';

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

function TeacherStatCard({ label, value, subtitle, icon: Icon, loading }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-teacher/30 hover:shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {label}
          </p>
          {loading ? (
            <div className="mt-3 h-8 w-16 animate-pulse rounded-md bg-slate-200" />
          ) : (
            <p className="mt-2 text-3xl font-bold tracking-tight text-teacher">
              {typeof value === 'number' ? value.toLocaleString() : value}
            </p>
          )}
          {subtitle && (
            <p className="mt-1.5 text-xs text-slate-500">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teacher-soft text-teacher">
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}

export default function TeacherOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async ({ isRefresh = false } = {}) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    try {
      const res = await fetchApi('/teacher/dashboard', { cache: 'no-store' });
      setData(res || null);
    } catch (err) {
      setError(err?.message || 'Failed to load teacher dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const teacher = data?.teacher;
  const overview = data?.overview;
  const stats = overview?.stats || {
    todaysClasses: 0,
    assignedSubjects: 0,
    totalAssignedStudents: 0,
    recentNotices: 0,
    recentStudyMaterials: 0,
  };

  const todaysClasses = overview?.todaysClasses || [];
  const assignedSubjects = overview?.assignedSubjects || [];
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
      key: 'batch',
      label: 'Class',
      render: (row) => (
        <span className="text-xs font-medium text-slate-700">
          {[row.departmentCode, row.semesterName].filter(Boolean).join(' · ') ||
            '—'}
        </span>
      ),
    },
    {
      key: 'room',
      label: 'Room',
      render: (row) => <Badge tone="emerald">{row.room}</Badge>,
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
            Teacher Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Welcome back,{' '}
            <span className="font-semibold text-teacher">
              {teacher?.name || data?.user?.name || 'Teacher'}
            </span>
            {teacher?.designation && ` · ${teacher.designation}`}
            {teacher?.department?.code && ` (${teacher.department.code})`}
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

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <TeacherStatCard
          label="Today's Classes"
          value={stats.todaysClasses}
          subtitle={
            overview?.today
              ? `Published schedule for ${overview.today}`
              : 'Today’s schedule'
          }
          icon={RoutinesIcon}
          loading={loading}
        />
        <TeacherStatCard
          label="Assigned Subjects"
          value={stats.assignedSubjects}
          subtitle="Active subjects assigned to you"
          icon={SubjectsIcon}
          loading={loading}
        />
        <TeacherStatCard
          label="Total Assigned Students"
          value={stats.totalAssignedStudents}
          subtitle="Students across your assigned batches"
          icon={StudentsIcon}
          loading={loading}
        />
        <TeacherStatCard
          label="Recent Materials"
          value={stats.recentStudyMaterials}
          subtitle="Uploaded for your subjects"
          icon={StudyMaterialsIcon}
          loading={loading}
        />
      </div>

      {/* Today's Classes + Assigned Subjects */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Today's Classes"
            subtitle={
              overview?.today
                ? `Your published classes for ${overview.today.charAt(0).toUpperCase() + overview.today.slice(1)}`
                : 'Your daily teaching schedule'
            }
            action={
              <Link
                href="/teacher/routines"
                className="text-xs font-semibold text-teacher-secondary hover:underline"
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
            emptyDescription="View your full weekly routine to see upcoming classes."
          />
        </Card>

        <Card>
          <CardHeader
            title="Assigned Subjects"
            subtitle="Only subjects assigned to your profile"
          />
          <CardBody className="p-0">
            {loading ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : assignedSubjects.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No subjects assigned yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  The administrator will assign subjects to your account.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {assignedSubjects.map((subj) => (
                  <li key={subj._id} className="px-5 py-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {subj.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {subj.code} · {subj.departmentCode || '—'} ·{' '}
                          {subj.semesterName || '—'}
                        </p>
                      </div>
                      <Badge>{subj.subjectType || 'both'}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Recent Notices + Recent Study Materials */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Recent Notices"
            subtitle="Latest announcements for faculty"
            action={
              <Link
                href="/teacher/notices"
                className="text-xs font-semibold text-teacher-secondary hover:underline"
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
                      href={`/teacher/notices/${notice._id}`}
                      className="block px-5 py-3.5 transition hover:bg-slate-50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-1 text-sm font-semibold text-slate-900">
                          {notice.title}
                        </p>
                        <Badge>{notice.priority || 'normal'}</Badge>
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-500">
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
            subtitle="Materials for your assigned subjects"
            action={
              <Link
                href="/teacher/study-materials"
                className="text-xs font-semibold text-teacher-secondary hover:underline"
              >
                Manage →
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
                  No study materials uploaded yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Materials uploaded for your subjects will appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentStudyMaterials.map((item) => (
                  <li key={item._id} className="px-5 py-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.subjectCode || '—'} · {formatDate(item.createdAt)}
                        </p>
                      </div>
                      <Badge tone="emerald">{item.materialType}</Badge>
                    </div>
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
