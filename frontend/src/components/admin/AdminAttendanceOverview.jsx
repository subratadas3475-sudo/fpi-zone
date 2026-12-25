'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchApi } from '@/lib/api';
import { Badge, Button, Card, DataTable, Pagination } from '@/components/ui';

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function AdminAttendanceOverview() {
  const [departments, setDepartments] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [deptFilter, setDeptFilter] = useState('');
  const [semFilter, setSemFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [fromFilter, setFromFilter] = useState('');
  const [toFilter, setToFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState({
    totalClasses: 0,
    presentCount: 0,
    absentCount: 0,
    lateCount: 0,
    attendancePercentage: 0,
  });
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });

  useEffect(() => {
    let active = true;
    fetchApi('/admin/options', { cache: 'no-store' })
      .then((data) => {
        if (!active) return;
        setDepartments(data?.departments || []);
        setSemesters(data?.semesters || []);
        setSubjects(data?.subjects || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filteredSubjects = useMemo(() => {
    return subjects.filter((s) => {
      if (deptFilter && String(s.departmentId) !== String(deptFilter)) return false;
      if (semFilter && String(s.semesterId) !== String(semFilter)) return false;
      return true;
    });
  }, [subjects, deptFilter, semFilter]);

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (deptFilter) params.set('departmentId', deptFilter);
    if (semFilter) params.set('semesterId', semFilter);
    if (subjectFilter) params.set('subjectId', subjectFilter);
    if (fromFilter) params.set('from', fromFilter);
    if (toFilter) params.set('to', toFilter);
    if (statusFilter) params.set('status', statusFilter);

    try {
      const data = await fetchApi(`/admin/attendance?${params.toString()}`, {
        cache: 'no-store',
      });
      setSummary(
        data?.summary || {
          totalClasses: 0,
          presentCount: 0,
          absentCount: 0,
          lateCount: 0,
          attendancePercentage: 0,
        }
      );
      setRecords(data?.records || []);
      setPagination(
        data?.pagination || { total: 0, page: 1, limit: 20, totalPages: 1 }
      );
    } catch (err) {
      setError(err?.message || 'Failed to load attendance records.');
    } finally {
      setLoading(false);
    }
  }, [page, deptFilter, semFilter, subjectFilter, fromFilter, toFilter, statusFilter]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const columns = [
    { key: 'date', label: 'Date', render: (row) => formatDate(row.date) },
    {
      key: 'student',
      label: 'Student',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">
            {row.student?.name || '—'}
          </p>
          <p className="text-xs text-slate-500">
            Roll: {row.student?.roll || '—'} · {row.department?.code || '—'} ·{' '}
            {row.semester?.name || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'subject',
      label: 'Subject',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">
            {row.subject?.name || '—'}
          </p>
          <p className="text-xs text-slate-500">{row.subject?.code || '—'}</p>
        </div>
      ),
    },
    {
      key: 'teacher',
      label: 'Recorded By',
      render: (row) => row.teacher?.name || '—',
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <Badge>{row.status}</Badge>,
    },
  ];

  const hasFilters = Boolean(
    deptFilter || semFilter || subjectFilter || fromFilter || toFilter || statusFilter
  );

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Attendance Overview
          </h1>
          <Badge tone="navy">{pagination.total} records</Badge>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Monitor live student attendance submitted by teachers across
          departments, semesters, and subjects.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: 'Total Entries', value: summary.totalClasses, cls: 'text-slate-900' },
          { label: 'Present', value: summary.presentCount, cls: 'text-emerald-700' },
          { label: 'Absent', value: summary.absentCount, cls: 'text-red-600' },
          { label: 'Late', value: summary.lateCount, cls: 'text-amber-600' },
          { label: 'Attendance %', value: `${summary.attendancePercentage}%`, cls: 'text-admin' },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {card.label}
            </p>
            <p className={`mt-1.5 text-2xl font-bold tracking-tight ${card.cls}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <select
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
              setSubjectFilter('');
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>

          <select
            value={semFilter}
            onChange={(e) => {
              setSemFilter(e.target.value);
              setSubjectFilter('');
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Semesters</option>
            {semesters.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Subjects</option>
            {filteredSubjects.map((s) => (
              <option key={s._id} value={s._id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={fromFilter}
            onChange={(e) => {
              setFromFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          />

          <input
            type="date"
            value={toFilter}
            onChange={(e) => {
              setToFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          />

          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-700"
            >
              <option value="">All Status</option>
              <option value="present">Present</option>
              <option value="absent">Absent</option>
              <option value="late">Late</option>
            </select>
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDeptFilter('');
                  setSemFilter('');
                  setSubjectFilter('');
                  setFromFilter('');
                  setToFilter('');
                  setStatusFilter('');
                  setPage(1);
                }}
              >
                Reset
              </Button>
            )}
          </div>
        </div>
      </Card>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <Card>
        <DataTable
          columns={columns}
          rows={records}
          loading={loading}
          emptyTitle="No attendance records yet"
          emptyDescription="Attendance marked by teachers will appear here."
        />
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pagination.limit}
          onPageChange={setPage}
        />
      </Card>
    </div>
  );
}
