'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchApi } from '@/lib/api';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, Pagination } from '@/components/ui';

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

function StudentStatCard({ label, value, toneClass = 'text-student' }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className={`mt-1.5 text-2xl font-bold tracking-tight ${toneClass}`}>
        {value}
      </p>
    </div>
  );
}

export default function StudentAttendancePage() {
  const [student, setStudent] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [summary, setSummary] = useState({
    totalClasses: 0,
    presentCount: 0,
    absentCount: 0,
    lateCount: 0,
    attendancePercentage: 0,
  });
  const [subjectBreakdown, setSubjectBreakdown] = useState([]);
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [subjectFilter, setSubjectFilter] = useState('');
  const [fromFilter, setFromFilter] = useState('');
  const [toFilter, setToFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '15' });
    if (subjectFilter) params.set('subjectId', subjectFilter);
    if (fromFilter) params.set('from', fromFilter);
    if (toFilter) params.set('to', toFilter);
    if (statusFilter) params.set('status', statusFilter);

    try {
      const data = await fetchApi(`/student/attendance?${params.toString()}`, {
        cache: 'no-store',
      });
      setStudent(data?.student || null);
      setSubjects(data?.subjects || []);
      setSummary(
        data?.summary || {
          totalClasses: 0,
          presentCount: 0,
          absentCount: 0,
          lateCount: 0,
          attendancePercentage: 0,
        }
      );
      setSubjectBreakdown(data?.subjectBreakdown || []);
      setRecords(data?.records || []);
      setPagination(
        data?.pagination || { total: 0, page: 1, limit: 15, totalPages: 1 }
      );
    } catch (err) {
      setError(err?.message || 'Failed to load your attendance.');
    } finally {
      setLoading(false);
    }
  }, [page, subjectFilter, fromFilter, toFilter, statusFilter]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const columns = [
    {
      key: 'date',
      label: 'Class Date',
      render: (row) => (
        <span className="font-semibold text-slate-900">
          {formatDate(row.date)}
        </span>
      ),
    },
    {
      key: 'subject',
      label: 'Subject',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">
            {row.subject?.name || '—'}
          </p>
          <p className="text-xs text-slate-500">{row.subject?.code || '—'}</p>
        </div>
      ),
    },
    { key: 'teacher', label: 'Teacher', render: (row) => row.teacher?.name || '—' },
    { key: 'status', label: 'Status', render: (row) => <Badge>{row.status}</Badge> },
    {
      key: 'remarks',
      label: 'Remarks',
      render: (row) => (
        <span className="text-xs text-slate-500">{row.remarks || '—'}</span>
      ),
    },
  ];

  const hasFilters = Boolean(subjectFilter || fromFilter || toFilter || statusFilter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          My Attendance
        </h1>
        {student && (
          <p className="mt-1 text-sm text-slate-600">
            {student.name} · Roll: {student.roll} ·{' '}
            {[student.departmentCode, student.semesterName, `Session ${student.session}`]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <StudentStatCard label="Total Classes" value={summary.totalClasses} toneClass="text-slate-900" />
        <StudentStatCard label="Present" value={summary.presentCount} toneClass="text-emerald-700" />
        <StudentStatCard label="Absent" value={summary.absentCount} toneClass="text-red-600" />
        <StudentStatCard label="Late" value={summary.lateCount} toneClass="text-amber-600" />
        <StudentStatCard label="Attendance %" value={`${summary.attendancePercentage}%`} toneClass="text-student" />
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          <select
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-student focus:ring-2 focus:ring-student/20 xl:col-span-2"
          >
            <option value="">All Subjects</option>
            {subjects.map((s) => (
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

      {subjectBreakdown.length > 0 && (
        <Card>
          <CardHeader
            title="Subject-Wise Breakdown"
            subtitle="Click any subject card to filter attendance history below"
          />
          <CardBody>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {subjectBreakdown.map((item) => {
                const pct = item.attendancePercentage;
                const barColor =
                  pct >= 75 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500';
                return (
                  <button
                    key={item.subjectId}
                    type="button"
                    onClick={() => {
                      setSubjectFilter(String(item.subjectId));
                      setPage(1);
                    }}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-left transition hover:border-student/40 hover:bg-student-soft/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.subjectName}
                        </p>
                        <p className="text-xs text-slate-500">{item.subjectCode}</p>
                      </div>
                      <span className="text-sm font-bold text-student">{pct}%</span>
                    </div>
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-slate-600">
                      <span>Total: {item.totalClasses}</span>
                      <span className="text-emerald-700">P: {item.presentCount}</span>
                      <span className="text-red-600">A: {item.absentCount}</span>
                      <span className="text-amber-700">L: {item.lateCount}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader
          title="Attendance Records"
          subtitle="Showing only your personal attendance entries"
        />
        <DataTable
          columns={columns}
          rows={records}
          loading={loading}
          emptyTitle="No attendance records found"
          emptyDescription="Recorded classes matching your filters will appear here."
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
