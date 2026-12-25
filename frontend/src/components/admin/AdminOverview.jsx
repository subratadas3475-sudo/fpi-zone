'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchApi } from '@/lib/api';
import { useDashboardUser } from '@/components/layout/DashboardLayout';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  DataTable,
  Modal,
  StatCard,
} from '@/components/ui';
import {
  ClockIcon,
  DepartmentsIcon,
  RefreshIcon,
  StudentsIcon,
  SubjectsIcon,
  TeachersIcon,
} from '@/components/icons/Icons';

function formatDate(dateValue) {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(dateValue) {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminOverview() {
  const user = useDashboardUser();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [selectedNotice, setSelectedNotice] = useState(null);
  const [selectedStudent, setSelectedStudent] = useState(null);

  const loadDashboard = useCallback(async ({ isRefresh = false } = {}) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');

    try {
      const data = await fetchApi('/admin/dashboard', { cache: 'no-store' });
      setOverview(data?.overview || null);
    } catch (err) {
      setError(
        err?.message || 'Failed to load dashboard overview from the server.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const stats = overview?.stats || {
    totalStudents: 0,
    totalTeachers: 0,
    totalDepartments: 0,
    totalSubjects: 0,
  };

  const recentNotices = overview?.recentNotices || [];
  const recentStudents = overview?.recentStudents || [];
  const upcomingClasses = overview?.upcomingClasses || [];

  const studentColumns = [
    {
      key: 'name',
      label: 'Student',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">{row.studentId}</p>
        </div>
      ),
    },
    {
      key: 'roll',
      label: 'Roll',
      render: (row) => <span className="font-medium">{row.roll}</span>,
    },
    {
      key: 'departmentCode',
      label: 'Department',
      render: (row) =>
        row.departmentCode || row.departmentName || '—',
    },
    {
      key: 'semesterName',
      label: 'Semester',
      render: (row) => row.semesterName || '—',
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <Badge>{row.status}</Badge>,
    },
  ];

  const classColumns = [
    {
      key: 'dayOfWeek',
      label: 'Day & Time',
      render: (row) => (
        <div>
          <p className="font-semibold capitalize text-slate-900">
            {row.dayOfWeek}
          </p>
          <p className="text-xs text-slate-500">
            {row.startTime} – {row.endTime}
          </p>
        </div>
      ),
    },
    {
      key: 'subjectName',
      label: 'Subject',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">
            {row.subjectName || '—'}
          </p>
          {row.subjectCode && (
            <p className="text-xs text-slate-500">{row.subjectCode}</p>
          )}
        </div>
      ),
    },
    {
      key: 'batch',
      label: 'Dept / Semester',
      render: (row) => (
        <span className="text-xs font-medium text-slate-700">
          {[row.departmentCode, row.semesterName].filter(Boolean).join(' · ') ||
            '—'}
        </span>
      ),
    },
    {
      key: 'teacherName',
      label: 'Teacher',
      render: (row) => row.teacherName || '—',
    },
    {
      key: 'room',
      label: 'Room',
      render: (row) => <Badge tone="navy">{row.room}</Badge>,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Welcome back,{' '}
            <span className="font-medium text-admin">
              {user?.name || 'Administrator'}
            </span>
            . Live academic summary from MongoDB Atlas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {overview?.generatedAt && (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <ClockIcon className="h-3.5 w-3.5" />
              Updated {formatDateTime(overview.generatedAt)}
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            loading={refreshing}
            onClick={() => loadDashboard({ isRefresh: true })}
          >
            {!refreshing && <RefreshIcon className="h-3.5 w-3.5" />}
            Refresh Data
          </Button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{error}</span>
          <Button
            variant="danger"
            size="sm"
            onClick={() => loadDashboard({ isRefresh: true })}
          >
            Retry
          </Button>
        </div>
      )}

      {/* KPI Stat Cards (Real DB Counts Only) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Students"
          value={stats.totalStudents}
          subtitle="Registered in students collection"
          icon={StudentsIcon}
          loading={loading}
          accentClass="bg-admin-soft text-admin"
        />
        <StatCard
          label="Total Teachers"
          value={stats.totalTeachers}
          subtitle="Registered faculty records"
          icon={TeachersIcon}
          loading={loading}
          accentClass="bg-blue-50 text-admin-secondary"
        />
        <StatCard
          label="Total Departments"
          value={stats.totalDepartments}
          subtitle="Academic departments"
          icon={DepartmentsIcon}
          loading={loading}
          accentClass="bg-slate-100 text-slate-700"
        />
        <StatCard
          label="Total Subjects"
          value={stats.totalSubjects}
          subtitle="Configured curriculum subjects"
          icon={SubjectsIcon}
          loading={loading}
          accentClass="bg-sky-50 text-sky-700"
        />
      </div>

      {/* Recent Students & Recent Notices */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Recent Students"
            subtitle="Latest student records added to the system (click a row for details)"
            action={
              <Link
                href="/admin/students"
                className="text-xs font-semibold text-admin-secondary hover:underline"
              >
                View all →
              </Link>
            }
          />
          <DataTable
            columns={studentColumns}
            rows={recentStudents}
            loading={loading}
            onRowClick={(row) => setSelectedStudent(row)}
            emptyTitle="No students added yet"
            emptyDescription="Once student records are created, the most recent entries will appear here."
          />
        </Card>

        <Card>
          <CardHeader
            title="Recent Notices"
            subtitle="Latest institutional announcements"
            action={
              <Link
                href="/admin/notices"
                className="text-xs font-semibold text-admin-secondary hover:underline"
              >
                View all →
              </Link>
            }
          />
          <CardBody className="p-0">
            {loading ? (
              <div className="space-y-4 p-5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : recentNotices.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No notices published yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Published notices will show up here immediately.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentNotices.map((notice) => (
                  <li key={notice._id}>
                    <button
                      type="button"
                      onClick={() => setSelectedNotice(notice)}
                      className="w-full px-5 py-4 text-left transition hover:bg-slate-50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-1 text-sm font-semibold text-slate-900">
                          {notice.title}
                        </p>
                        {notice.isPinned && (
                          <Badge tone="navy" className="shrink-0">
                            Pinned
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                        {notice.content}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <Badge>{notice.category}</Badge>
                        <span>
                          {formatDate(notice.publishedAt || notice.createdAt)}
                        </span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Upcoming Classes */}
      <Card>
        <CardHeader
          title="Upcoming Classes"
          subtitle="Active routine schedule ordered from today (Asia/Dhaka time)"
          action={
            <Link
              href="/admin/routines"
              className="text-xs font-semibold text-admin-secondary hover:underline"
            >
              Manage routines →
            </Link>
          }
        />
        <DataTable
          columns={classColumns}
          rows={upcomingClasses}
          loading={loading}
          emptyTitle="No upcoming classes scheduled"
          emptyDescription="Add active entries to the routines collection to see upcoming classes here."
        />
      </Card>

      {/* Notice Details Modal */}
      <Modal
        open={Boolean(selectedNotice)}
        onClose={() => setSelectedNotice(null)}
        title={selectedNotice?.title || 'Notice Details'}
        subtitle={
          selectedNotice
            ? `Published ${formatDateTime(selectedNotice.publishedAt || selectedNotice.createdAt)}`
            : undefined
        }
        footer={
          <Button variant="outline" onClick={() => setSelectedNotice(null)}>
            Close
          </Button>
        }
      >
        {selectedNotice && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge>{selectedNotice.category}</Badge>
              <Badge>{selectedNotice.status}</Badge>
              {selectedNotice.isPinned && <Badge tone="navy">Pinned</Badge>}
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {selectedNotice.content}
            </p>
            {Array.isArray(selectedNotice.targetRoles) && (
              <p className="text-xs text-slate-500">
                Audience:{' '}
                <span className="font-medium capitalize text-slate-700">
                  {selectedNotice.targetRoles.join(', ')}
                </span>
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Student Details Modal */}
      <Modal
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        title={selectedStudent?.name || 'Student Details'}
        subtitle={
          selectedStudent
            ? `Student ID: ${selectedStudent.studentId}`
            : undefined
        }
        footer={
          <Button variant="outline" onClick={() => setSelectedStudent(null)}>
            Close
          </Button>
        }
      >
        {selectedStudent && (
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-500">Email</dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-900">
                {selectedStudent.email}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Phone</dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-900">
                {selectedStudent.phone || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Roll</dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-900">
                {selectedStudent.roll}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Registration Number
              </dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-900">
                {selectedStudent.registrationNumber}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Department</dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-900">
                {selectedStudent.departmentName ||
                  selectedStudent.departmentCode ||
                  '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Semester</dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-900">
                {selectedStudent.semesterName || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Session</dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-900">
                {selectedStudent.session}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Status</dt>
              <dd className="mt-1">
                <Badge>{selectedStudent.status}</Badge>
              </dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
