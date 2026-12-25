'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchApi } from '@/lib/api';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardSkeleton,
  DataTable,
  EmptyState,
  ErrorState,
  Pagination,
  useToast,
} from '@/components/ui';
import { AttendanceIcon, SubjectsIcon } from '@/components/icons/Icons';

const STATUS_OPTIONS = [
  { value: 'present', label: 'Present', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
  { value: 'absent', label: 'Absent', activeClass: 'bg-red-600 text-white border-red-600' },
  { value: 'late', label: 'Late', activeClass: 'bg-amber-500 text-white border-amber-500' },
];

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

function StatMini({ label, value, toneClass = 'text-teacher' }) {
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

export default function TeacherAttendanceManager() {
  const toast = useToast();

  const [tab, setTab] = useState('take'); // 'take' | 'history'
  const [subjects, setSubjects] = useState([]);
  const [today, setToday] = useState(() => new Date().toISOString().slice(0, 10));
  const [optionsLoading, setOptionsLoading] = useState(true);

  // Take / Update sheet state
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSession, setSelectedSession] = useState('');
  const [availableSessions, setAvailableSessions] = useState([]);
  const [sheetLoading, setSheetLoading] = useState(false);
  const [sheetError, setSheetError] = useState('');
  const [sheetMeta, setSheetMeta] = useState({
    subject: null,
    date: '',
    alreadySubmitted: false,
    lockedByAnotherTeacher: false,
  });
  const [rows, setRows] = useState([]); // { student, status, remarks, alreadyRecorded }
  const [saving, setSaving] = useState(false);

  // History state
  const [histSubjectId, setHistSubjectId] = useState('');
  const [histFrom, setHistFrom] = useState('');
  const [histTo, setHistTo] = useState('');
  const [histStatus, setHistStatus] = useState('');
  const [histPage, setHistPage] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [historyData, setHistoryData] = useState({
    summary: {
      totalClasses: 0,
      presentCount: 0,
      absentCount: 0,
      lateCount: 0,
      attendancePercentage: 0,
    },
    sessions: [],
    records: [],
    pagination: { total: 0, page: 1, limit: 15, totalPages: 1 },
  });

  // Load teacher's assigned subjects
  useEffect(() => {
    let active = true;
    fetchApi('/teacher/attendance/options', { cache: 'no-store' })
      .then((data) => {
        if (!active) return;
        const list = data?.subjects || [];
        const serverToday = data?.today || new Date().toISOString().slice(0, 10);
        setSubjects(list);
        setToday(serverToday);
        setSelectedDate(serverToday);
        if (list.length > 0) {
          setSelectedSubjectId(list[0]._id);
        }
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err?.message || 'Failed to load assigned subjects.');
      })
      .finally(() => {
        if (active) setOptionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const loadSheet = useCallback(
    async ({ subjectId, date, session } = {}) => {
      const sId = subjectId ?? selectedSubjectId;
      const d = date ?? selectedDate;
      const sess = session ?? selectedSession;

      if (!sId || !d) {
        setRows([]);
        return;
      }

      setSheetLoading(true);
      setSheetError('');
      const params = new URLSearchParams({ subjectId: sId, date: d });
      if (sess) params.set('session', sess);

      try {
        const data = await fetchApi(
          `/teacher/attendance/sheet?${params.toString()}`,
          { cache: 'no-store' }
        );
        setSheetMeta({
          subject: data?.subject || null,
          date: data?.date || d,
          alreadySubmitted: Boolean(data?.alreadySubmitted),
          lockedByAnotherTeacher: Boolean(data?.lockedByAnotherTeacher),
        });
        setAvailableSessions(data?.sessions || []);
        setRows(
          (data?.students || []).map((item) => ({
            student: item.student,
            status: item.status || 'present',
            remarks: item.remarks || '',
            alreadyRecorded: Boolean(item.alreadyRecorded),
          }))
        );
      } catch (err) {
        setSheetError(err?.message || 'Failed to load attendance sheet.');
        setRows([]);
      } finally {
        setSheetLoading(false);
      }
    },
    [selectedSubjectId, selectedDate, selectedSession]
  );

  useEffect(() => {
    if (tab === 'take' && selectedSubjectId && selectedDate) {
      loadSheet();
    }
  }, [tab, selectedSubjectId, selectedDate, selectedSession, loadSheet]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError('');
    const params = new URLSearchParams({ page: String(histPage), limit: '15' });
    if (histSubjectId) params.set('subjectId', histSubjectId);
    if (histFrom) params.set('from', histFrom);
    if (histTo) params.set('to', histTo);
    if (histStatus) params.set('status', histStatus);

    try {
      const data = await fetchApi(
        `/teacher/attendance/history?${params.toString()}`,
        { cache: 'no-store' }
      );
      setHistoryData({
        summary: data?.summary || {
          totalClasses: 0,
          presentCount: 0,
          absentCount: 0,
          lateCount: 0,
          attendancePercentage: 0,
        },
        sessions: data?.sessions || [],
        records: data?.records || [],
        pagination: data?.pagination || {
          total: 0,
          page: 1,
          limit: 15,
          totalPages: 1,
        },
      });
    } catch (err) {
      setHistoryError(err?.message || 'Failed to load attendance history.');
    } finally {
      setHistoryLoading(false);
    }
  }, [histPage, histSubjectId, histFrom, histTo, histStatus]);

  useEffect(() => {
    if (tab === 'history') {
      loadHistory();
    }
  }, [tab, loadHistory]);

  // Live sheet counts
  const liveStats = useMemo(() => {
    let presentCount = 0;
    let absentCount = 0;
    let lateCount = 0;
    for (const r of rows) {
      if (r.status === 'present') presentCount += 1;
      else if (r.status === 'absent') absentCount += 1;
      else if (r.status === 'late') lateCount += 1;
    }
    const total = rows.length;
    const pct =
      total > 0 ? Number((((presentCount + lateCount) / total) * 100).toFixed(1)) : 0;
    return { total, presentCount, absentCount, lateCount, pct };
  }, [rows]);

  function setStudentStatus(studentId, status) {
    setRows((prev) =>
      prev.map((row) =>
        row.student._id === studentId ? { ...row, status } : row
      )
    );
  }

  function setStudentRemarks(studentId, remarks) {
    setRows((prev) =>
      prev.map((row) =>
        row.student._id === studentId ? { ...row, remarks } : row
      )
    );
  }

  function markAllPresent() {
    setRows((prev) => prev.map((row) => ({ ...row, status: 'present' })));
    toast.info('All students marked Present. Click submit to save.');
  }

  async function handleSaveAttendance() {
    if (!selectedSubjectId || !selectedDate || rows.length === 0) return;

    setSaving(true);
    const isUpdate = sheetMeta.alreadySubmitted;
    const payload = {
      subjectId: selectedSubjectId,
      date: selectedDate,
      records: rows.map((r) => ({
        studentId: r.student._id,
        status: r.status,
        remarks: r.remarks.trim() || null,
      })),
    };

    try {
      const res = await fetchApi('/teacher/attendance', {
        method: isUpdate ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      toast.success(
        res?.message ||
          (isUpdate
            ? 'Attendance updated successfully.'
            : 'Attendance submitted successfully.')
      );
      await loadSheet();
    } catch (err) {
      toast.error(err?.message || 'Failed to save attendance.');
    } finally {
      setSaving(false);
    }
  }

  function openSessionForEdit(sessionRow) {
    setSelectedSubjectId(String(sessionRow.subjectId));
    setSelectedDate(sessionRow.date);
    setSelectedSession('');
    setTab('take');
  }

  const sessionColumns = [
    {
      key: 'date',
      label: 'Date',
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
          <p className="font-semibold text-slate-900">{row.subjectName}</p>
          <p className="text-xs text-slate-500">
            {row.subjectCode} · {row.departmentCode} · {row.semesterName}
          </p>
        </div>
      ),
    },
    {
      key: 'counts',
      label: 'Summary',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5 text-xs">
          <Badge tone="emerald">P: {row.presentCount}</Badge>
          <Badge tone="red">A: {row.absentCount}</Badge>
          <Badge tone="amber">L: {row.lateCount}</Badge>
        </div>
      ),
    },
    {
      key: 'percentage',
      label: 'Attendance %',
      render: (row) => (
        <span className="font-semibold text-teacher">
          {row.attendancePercentage}%
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Action',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (row) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => openSessionForEdit(row)}
        >
          Edit Attendance
        </Button>
      ),
    },
  ];

  const recordColumns = [
    {
      key: 'date',
      label: 'Date',
      render: (row) => formatDate(row.date),
    },
    {
      key: 'student',
      label: 'Student',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">
            {row.student?.name || '—'}
          </p>
          <p className="text-xs text-slate-500">
            Roll: {row.student?.roll || '—'} · {row.student?.studentId || '—'}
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
          <p className="text-xs text-slate-500">
            {row.subject?.code || '—'} · {row.session}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <Badge>{row.status}</Badge>,
    },
    {
      key: 'remarks',
      label: 'Remarks',
      render: (row) => (
        <span className="text-xs text-slate-500">{row.remarks || '—'}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Tab Switch */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Attendance Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Mark daily attendance for your assigned subjects and manage class
            attendance history.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab('take')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === 'take'
                ? 'bg-teacher text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Take / Update Attendance
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === 'history'
                ? 'bg-teacher text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Attendance History
          </button>
        </div>
      </div>

      {optionsLoading ? (
        <Card>
          <CardSkeleton rows={4} />
        </Card>
      ) : subjects.length === 0 ? (
        <Card>
          <EmptyState
            icon={SubjectsIcon}
            title="No assigned subjects found"
            description="Contact the administrator to assign subjects or class routines to your account before taking attendance."
          />
        </Card>
      ) : tab === 'take' ? (
        <div className="space-y-6">
          {/* Controls */}
          <Card className="p-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Assigned Subject *
                </label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => {
                    setSelectedSubjectId(e.target.value);
                    setSelectedSession('');
                  }}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teacher focus:ring-2 focus:ring-teacher/20"
                >
                  {subjects.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.code} — {s.name} ({s.departmentCode} · {s.semesterName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Class Date *
                </label>
                <input
                  type="date"
                  max={today}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teacher focus:ring-2 focus:ring-teacher/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Session Filter <span className="text-slate-400">(optional)</span>
                </label>
                <select
                  value={selectedSession}
                  onChange={(e) => setSelectedSession(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teacher focus:ring-2 focus:ring-teacher/20"
                >
                  <option value="">All Sessions</option>
                  {availableSessions.map((sess) => (
                    <option key={sess} value={sess}>
                      {sess}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </Card>

          {/* Status banners */}
          {sheetMeta.lockedByAnotherTeacher && (
            <div
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
            >
              Attendance for this subject and date was already recorded by
              another teacher. You can view it below, but you cannot modify it.
            </div>
          )}

          {!sheetMeta.lockedByAnotherTeacher && sheetMeta.alreadySubmitted && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              Attendance for{' '}
              <strong>
                {sheetMeta.subject?.code} on {formatDate(sheetMeta.date)}
              </strong>{' '}
              is already submitted. Changes you make will update your existing
              record (no duplicates created).
            </div>
          )}

          {sheetError && (
            <ErrorState
              title="Unable to load attendance sheet"
              message={sheetError}
            />
          )}

          {/* Live Counters */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <StatMini label="Students" value={liveStats.total} toneClass="text-slate-900" />
            <StatMini label="Present" value={liveStats.presentCount} toneClass="text-emerald-700" />
            <StatMini label="Absent" value={liveStats.absentCount} toneClass="text-red-600" />
            <StatMini label="Late" value={liveStats.lateCount} toneClass="text-amber-600" />
            <StatMini label="Rate" value={`${liveStats.pct}%`} toneClass="text-teacher" />
          </div>

          {/* Student Sheet */}
          <Card>
            <CardHeader
              title={
                sheetMeta.subject
                  ? `${sheetMeta.subject.code} — ${sheetMeta.subject.name}`
                  : 'Student Attendance Sheet'
              }
              subtitle={
                sheetMeta.subject
                  ? `${sheetMeta.subject.departmentCode} · ${sheetMeta.subject.semesterName} · ${formatDate(selectedDate)}`
                  : 'Select a subject and date to load students'
              }
              action={
                rows.length > 0 &&
                !sheetMeta.lockedByAnotherTeacher && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" onClick={markAllPresent}>
                      Mark All Present
                    </Button>
                    <Button
                      size="sm"
                      loading={saving}
                      onClick={handleSaveAttendance}
                      className="bg-teacher hover:bg-teacher-secondary focus:ring-teacher/25"
                    >
                      {sheetMeta.alreadySubmitted
                        ? 'Update Attendance'
                        : 'Submit Attendance'}
                    </Button>
                  </div>
                )
              }
            />

            {sheetLoading ? (
              <CardSkeleton rows={5} />
            ) : rows.length === 0 ? (
              <EmptyState
                icon={AttendanceIcon}
                title="No active students found for this subject"
                description="Students assigned to this subject’s department and semester will appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Student
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Roll / Session
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Status
                      </th>
                      <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Remarks
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {rows.map((row) => (
                      <tr key={row.student._id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar
                              src={row.student.photo}
                              name={row.student.name}
                              size="sm"
                            />
                            <div>
                              <p className="font-semibold text-slate-900">
                                {row.student.name}
                              </p>
                              <p className="text-xs text-slate-500">
                                {row.student.studentId}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <p className="font-medium text-slate-800">
                            Roll: {row.student.roll}
                          </p>
                          <p className="text-xs text-slate-500">
                            {row.student.session}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                            {STATUS_OPTIONS.map((opt) => {
                              const active = row.status === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  disabled={sheetMeta.lockedByAnotherTeacher}
                                  onClick={() =>
                                    setStudentStatus(row.student._id, opt.value)
                                  }
                                  className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                                    active
                                      ? opt.activeClass
                                      : 'border-transparent text-slate-600 hover:bg-white'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <input
                            type="text"
                            disabled={sheetMeta.lockedByAnotherTeacher}
                            value={row.remarks}
                            onChange={(e) =>
                              setStudentRemarks(row.student._id, e.target.value)
                            }
                            placeholder="Optional note"
                            className="w-full min-w-[140px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-teacher focus:ring-2 focus:ring-teacher/20 disabled:bg-slate-100"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : (
        /* ---------- HISTORY TAB ---------- */
        <div className="space-y-6">
          {/* Filters */}
          <Card className="p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
              <select
                value={histSubjectId}
                onChange={(e) => {
                  setHistSubjectId(e.target.value);
                  setHistPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-teacher focus:ring-2 focus:ring-teacher/20 xl:col-span-2"
              >
                <option value="">All Assigned Subjects</option>
                {subjects.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={histFrom}
                onChange={(e) => {
                  setHistFrom(e.target.value);
                  setHistPage(1);
                }}
                title="From date"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-teacher focus:ring-2 focus:ring-teacher/20"
              />

              <input
                type="date"
                value={histTo}
                onChange={(e) => {
                  setHistTo(e.target.value);
                  setHistPage(1);
                }}
                title="To date"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-teacher focus:ring-2 focus:ring-teacher/20"
              />

              <div className="flex gap-2">
                <select
                  value={histStatus}
                  onChange={(e) => {
                    setHistStatus(e.target.value);
                    setHistPage(1);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-700"
                >
                  <option value="">All Status</option>
                  <option value="present">Present</option>
                  <option value="absent">Absent</option>
                  <option value="late">Late</option>
                </select>
                {(histSubjectId || histFrom || histTo || histStatus) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setHistSubjectId('');
                      setHistFrom('');
                      setHistTo('');
                      setHistStatus('');
                      setHistPage(1);
                    }}
                  >
                    Reset
                  </Button>
                )}
              </div>
            </div>
          </Card>

          {historyError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {historyError}
            </div>
          )}

          {/* Summary KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <StatMini
              label="Total Entries"
              value={historyData.summary.totalClasses}
              toneClass="text-slate-900"
            />
            <StatMini
              label="Present"
              value={historyData.summary.presentCount}
              toneClass="text-emerald-700"
            />
            <StatMini
              label="Absent"
              value={historyData.summary.absentCount}
              toneClass="text-red-600"
            />
            <StatMini
              label="Late"
              value={historyData.summary.lateCount}
              toneClass="text-amber-600"
            />
            <StatMini
              label="Attendance %"
              value={`${historyData.summary.attendancePercentage}%`}
              toneClass="text-teacher"
            />
          </div>

          {/* Class Sessions Summary */}
          <Card>
            <CardHeader
              title="Class Sessions Recorded"
              subtitle="Click Edit Attendance on any session to update your submitted records"
            />
            <DataTable
              columns={sessionColumns}
              rows={historyData.sessions}
              loading={historyLoading}
              emptyTitle="No attendance sessions recorded yet"
              emptyDescription="Submitted attendance sessions will appear here."
            />
          </Card>

          {/* Detailed Records */}
          <Card>
            <CardHeader
              title="Detailed Attendance Records"
              subtitle="Filtered student-by-student attendance history (Present + Late count toward attendance %)"
            />
            <DataTable
              columns={recordColumns}
              rows={historyData.records}
              loading={historyLoading}
              emptyTitle="No attendance records match your filters"
              emptyDescription="Adjust subject or date filters to view records."
            />
            <Pagination
              page={historyData.pagination.page}
              totalPages={historyData.pagination.totalPages}
              total={historyData.pagination.total}
              limit={historyData.pagination.limit}
              onPageChange={setHistPage}
            />
          </Card>
        </div>
      )}
    </div>
  );
}
