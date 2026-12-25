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
import { ResultsIcon, SubjectsIcon } from '@/components/icons/Icons';

const EXAM_TYPE_LABELS = {
  midterm: 'Midterm',
  final: 'Final',
  practical: 'Practical',
  supplementary: 'Supplementary',
  semester_final: 'Semester Final',
};

function previewGrade(obtainedRaw, fullMarks, config) {
  if (obtainedRaw === '' || obtainedRaw === null || obtainedRaw === undefined) {
    return null;
  }
  const obtained = Number(obtainedRaw);
  const full = Number(fullMarks);
  if (!Number.isFinite(obtained) || !Number.isFinite(full) || full <= 0) {
    return { error: 'Invalid marks' };
  }
  if (obtained < 0 || obtained > full) {
    return { error: `0–${full}` };
  }

  const percent = (obtained / full) * 100;
  const rules = Array.isArray(config?.rules)
    ? [...config.rules].sort((a, b) => b.minPercent - a.minPercent)
    : [];
  const match = rules.find((r) => percent >= r.minPercent) || rules[rules.length - 1];
  const passPercent =
    typeof config?.passMarkPercent === 'number' ? config.passMarkPercent : 40;

  if (!match) {
    return { grade: '—', gradePoint: 0, passStatus: percent >= passPercent ? 'pass' : 'fail' };
  }
  const isPass =
    typeof match.isPass === 'boolean' ? match.isPass : percent >= passPercent;

  return {
    grade: match.grade,
    gradePoint: Number(match.gradePoint),
    passStatus: isPass ? 'pass' : 'fail',
  };
}

export default function TeacherResultsManager() {
  const toast = useToast();

  const [tab, setTab] = useState('entry'); // 'entry' | 'records'
  const [subjects, setSubjects] = useState([]);
  const [examTypes, setExamTypes] = useState([
    'semester_final',
    'midterm',
    'final',
    'practical',
    'supplementary',
  ]);
  const [gradingConfig, setGradingConfig] = useState(null);
  const [optionsLoading, setOptionsLoading] = useState(true);

  // Entry sheet state
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedExamType, setSelectedExamType] = useState('semester_final');
  const [selectedSession, setSelectedSession] = useState('');
  const [availableSessions, setAvailableSessions] = useState([]);
  const [fullMarks, setFullMarks] = useState('100');
  const [saveStatus, setSaveStatus] = useState('draft');

  const [sheetLoading, setSheetLoading] = useState(false);
  const [sheetError, setSheetError] = useState('');
  const [sheetMeta, setSheetMeta] = useState({
    subject: null,
    alreadySubmitted: false,
    lockedByAnotherTeacher: false,
  });
  const [rows, setRows] = useState([]);
  const [saving, setSaving] = useState(false);

  // Records list state
  const [listSubjectId, setListSubjectId] = useState('');
  const [listExamType, setListExamType] = useState('');
  const [listStatus, setListStatus] = useState('');
  const [listPage, setListPage] = useState(1);
  const [listLoading, setListLoading] = useState(false);
  const [listData, setListData] = useState({
    summary: {
      totalSubjects: 0,
      passedCount: 0,
      failedCount: 0,
      percentage: 0,
      gpa: 0,
    },
    results: [],
    pagination: { total: 0, page: 1, limit: 20, totalPages: 1 },
  });

  useEffect(() => {
    let active = true;
    fetchApi('/teacher/results/options', { cache: 'no-store' })
      .then((data) => {
        if (!active) return;
        const list = data?.subjects || [];
        setSubjects(list);
        if (data?.examTypes) setExamTypes(data.examTypes);
        if (data?.gradingConfig) setGradingConfig(data.gradingConfig);
        if (list.length > 0) setSelectedSubjectId(list[0]._id);
      })
      .catch((err) => {
        if (active) toast.error(err?.message || 'Failed to load result options.');
      })
      .finally(() => {
        if (active) setOptionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const loadSheet = useCallback(async () => {
    if (!selectedSubjectId || !selectedExamType) return;
    setSheetLoading(true);
    setSheetError('');
    const params = new URLSearchParams({
      subjectId: selectedSubjectId,
      examType: selectedExamType,
    });
    if (selectedSession) params.set('session', selectedSession);

    try {
      const data = await fetchApi(`/teacher/results/sheet?${params.toString()}`, {
        cache: 'no-store',
      });
      if (data?.gradingConfig) setGradingConfig(data.gradingConfig);
      setAvailableSessions(data?.sessions || []);
      setFullMarks(String(data?.defaultFullMarks || 100));
      setSheetMeta({
        subject: data?.subject || null,
        alreadySubmitted: Boolean(data?.alreadySubmitted),
        lockedByAnotherTeacher: Boolean(data?.lockedByAnotherTeacher),
      });
      setRows(
        (data?.students || []).map((item) => ({
          student: item.student,
          obtainedMarks: item.obtainedMarks === '' ? '' : String(item.obtainedMarks),
          remarks: item.remarks || '',
          status: item.status || null,
          alreadyRecorded: Boolean(item.alreadyRecorded),
        }))
      );
    } catch (err) {
      setSheetError(err?.message || 'Failed to load marks entry sheet.');
      setRows([]);
    } finally {
      setSheetLoading(false);
    }
  }, [selectedSubjectId, selectedExamType, selectedSession]);

  useEffect(() => {
    if (tab === 'entry' && selectedSubjectId) {
      loadSheet();
    }
  }, [tab, selectedSubjectId, selectedExamType, selectedSession, loadSheet]);

  const loadRecords = useCallback(async () => {
    setListLoading(true);
    const params = new URLSearchParams({ page: String(listPage), limit: '20' });
    if (listSubjectId) params.set('subjectId', listSubjectId);
    if (listExamType) params.set('examType', listExamType);
    if (listStatus) params.set('status', listStatus);

    try {
      const data = await fetchApi(`/teacher/results?${params.toString()}`, {
        cache: 'no-store',
      });
      setListData({
        summary: data?.summary || {
          totalSubjects: 0,
          passedCount: 0,
          failedCount: 0,
          percentage: 0,
          gpa: 0,
        },
        results: data?.results || [],
        pagination: data?.pagination || {
          total: 0,
          page: 1,
          limit: 20,
          totalPages: 1,
        },
      });
    } catch (err) {
      toast.error(err?.message || 'Failed to load saved results.');
    } finally {
      setListLoading(false);
    }
  }, [listPage, listSubjectId, listExamType, listStatus, toast]);

  useEffect(() => {
    if (tab === 'records') {
      loadRecords();
    }
  }, [tab, loadRecords]);

  const liveSummary = useMemo(() => {
    const fm = Number(fullMarks);
    let entered = 0;
    let passed = 0;
    let failed = 0;
    let invalid = 0;
    for (const r of rows) {
      if (r.obtainedMarks === '') continue;
      const g = previewGrade(r.obtainedMarks, fm, gradingConfig);
      if (g?.error) invalid += 1;
      else if (g) {
        entered += 1;
        if (g.passStatus === 'pass') passed += 1;
        else failed += 1;
      }
    }
    return { entered, passed, failed, invalid };
  }, [rows, fullMarks, gradingConfig]);

  async function handleSave(targetStatus) {
    const fm = Number(fullMarks);
    if (!Number.isFinite(fm) || fm < 1) {
      toast.error('Full marks must be a positive number.');
      return;
    }

    const filled = rows.filter((r) => String(r.obtainedMarks).trim() !== '');
    if (filled.length === 0) {
      toast.error('Enter obtained marks for at least one student.');
      return;
    }

    for (const r of filled) {
      const m = Number(r.obtainedMarks);
      if (!Number.isFinite(m) || m < 0 || m > fm) {
        toast.error(
          `Invalid marks for ${r.student.name}. Must be between 0 and ${fm}.`
        );
        return;
      }
    }

    setSaving(true);
    setSaveStatus(targetStatus);
    const isUpdate = sheetMeta.alreadySubmitted;

    try {
      const res = await fetchApi('/teacher/results', {
        method: isUpdate ? 'PUT' : 'POST',
        body: JSON.stringify({
          subjectId: selectedSubjectId,
          examType: selectedExamType,
          fullMarks: fm,
          status: targetStatus,
          records: filled.map((r) => ({
            studentId: r.student._id,
            obtainedMarks: Number(r.obtainedMarks),
            remarks: r.remarks.trim() || null,
          })),
        }),
      });
      toast.success(res?.message || 'Results saved successfully.');
      await loadSheet();
    } catch (err) {
      toast.error(err?.message || 'Failed to save results.');
    } finally {
      setSaving(false);
    }
  }

  async function handleBulkStatusChange(subjectId, examType, status) {
    try {
      const res = await fetchApi('/teacher/results/status', {
        method: 'PATCH',
        body: JSON.stringify({ subjectId, examType, status }),
      });
      toast.success(res?.message || `Updated status to ${status}.`);
      await loadRecords();
    } catch (err) {
      toast.error(err?.message || 'Failed to update status.');
    }
  }

  const recordColumns = [
    {
      key: 'student',
      label: 'Student',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">
            {row.student?.name || '—'}
          </p>
          <p className="text-xs text-slate-500">
            Roll: {row.student?.roll || '—'} · {row.session}
          </p>
        </div>
      ),
    },
    {
      key: 'subject',
      label: 'Subject & Exam',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">
            {row.subject?.code} — {row.subject?.name}
          </p>
          <p className="text-xs text-slate-500">
            {EXAM_TYPE_LABELS[row.examType] || row.examType}
          </p>
        </div>
      ),
    },
    {
      key: 'marks',
      label: 'Marks',
      render: (row) => (
        <span className="font-semibold text-slate-900">
          {row.obtainedMarks} / {row.fullMarks}
        </span>
      ),
    },
    {
      key: 'grade',
      label: 'Grade / GP',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Badge tone="navy">{row.grade}</Badge>
          <span className="text-xs font-semibold text-slate-700">
            {Number(row.gradePoint).toFixed(2)}
          </span>
        </div>
      ),
    },
    {
      key: 'passStatus',
      label: 'Result',
      render: (row) => <Badge>{row.passStatus}</Badge>,
    },
    {
      key: 'status',
      label: 'Publication',
      render: (row) => <Badge>{row.status}</Badge>,
    },
    {
      key: 'actions',
      label: 'Action',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (row) => (
        <div className="inline-flex gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSelectedSubjectId(String(row.subjectId));
              setSelectedExamType(row.examType);
              setTab('entry');
            }}
          >
            Edit
          </Button>
          <Button
            variant={row.status === 'published' ? 'ghost' : 'secondary'}
            size="sm"
            onClick={() =>
              handleBulkStatusChange(
                row.subjectId,
                row.examType,
                row.status === 'published' ? 'draft' : 'published'
              )
            }
          >
            {row.status === 'published' ? 'Unpublish' : 'Publish'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Result Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Bulk marks entry for your assigned subjects using the configured
            grading rules.
            {gradingConfig && (
              <span className="ml-1 font-medium text-teacher">
                ({gradingConfig.name} · Pass ≥ {gradingConfig.passMarkPercent}%)
              </span>
            )}
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab('entry')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === 'entry'
                ? 'bg-teacher text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bulk Marks Entry
          </button>
          <button
            type="button"
            onClick={() => setTab('records')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === 'records'
                ? 'bg-teacher text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Saved Results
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
            description="Ask the administrator to assign subjects before entering results."
          />
        </Card>
      ) : tab === 'entry' ? (
        <div className="space-y-6">
          {/* Controls */}
          <Card className="p-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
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
                      {s.code} — {s.name} ({s.departmentCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Exam Type *
                </label>
                <select
                  value={selectedExamType}
                  onChange={(e) => setSelectedExamType(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teacher focus:ring-2 focus:ring-teacher/20"
                >
                  {examTypes.map((type) => (
                    <option key={type} value={type}>
                      {EXAM_TYPE_LABELS[type] || type}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Session <span className="text-slate-400">(optional)</span>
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

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Full Marks *
                </label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={fullMarks}
                  disabled={sheetMeta.lockedByAnotherTeacher}
                  onChange={(e) => setFullMarks(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teacher focus:ring-2 focus:ring-teacher/20 disabled:bg-slate-100"
                />
              </div>
            </div>
          </Card>

          {sheetMeta.lockedByAnotherTeacher && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Results for this subject and exam were recorded by another teacher
              and cannot be modified.
            </div>
          )}

          {!sheetMeta.lockedByAnotherTeacher && sheetMeta.alreadySubmitted && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              Existing results loaded for{' '}
              <strong>{sheetMeta.subject?.code}</strong> (
              {EXAM_TYPE_LABELS[selectedExamType] || selectedExamType}). Saving
              will update these records without creating duplicates.
            </div>
          )}

          {sheetError && (
            <ErrorState
              title="Unable to load student list"
              message={sheetError}
            />
          )}

          {/* Live Summary */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Marks Entered
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {liveSummary.entered} / {rows.length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Passed
              </p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">
                {liveSummary.passed}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Failed
              </p>
              <p className="mt-1 text-2xl font-bold text-red-600">
                {liveSummary.failed}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Invalid Entries
              </p>
              <p className="mt-1 text-2xl font-bold text-amber-600">
                {liveSummary.invalid}
              </p>
            </div>
          </div>

          {/* Bulk Marks Table */}
          <Card>
            <CardHeader
              title={
                sheetMeta.subject
                  ? `${sheetMeta.subject.code} — ${sheetMeta.subject.name}`
                  : 'Bulk Student Marks Entry'
              }
              subtitle="Grades and pass/fail status calculate live from the configured grading scale."
              action={
                rows.length > 0 &&
                !sheetMeta.lockedByAnotherTeacher && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      loading={saving && saveStatus === 'draft'}
                      disabled={saving}
                      onClick={() => handleSave('draft')}
                    >
                      Save Draft
                    </Button>
                    <Button
                      size="sm"
                      loading={saving && saveStatus === 'published'}
                      disabled={saving}
                      onClick={() => handleSave('published')}
                      className="bg-teacher hover:bg-teacher-secondary"
                    >
                      Save &amp; Publish
                    </Button>
                  </div>
                )
              }
            />

            {sheetLoading ? (
              <CardSkeleton rows={5} />
            ) : rows.length === 0 ? (
              <EmptyState
                icon={ResultsIcon}
                title="No active students found"
                description="No active students found for this subject’s department and semester."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-5 py-3 text-xs font-semibold uppercase text-slate-500">
                        Student
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">
                        Roll / Session
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">
                        Obtained Marks (/{fullMarks})
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">
                        Grade / GP
                      </th>
                      <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">
                        Status
                      </th>
                      <th className="px-5 py-3 text-xs font-semibold uppercase text-slate-500">
                        Remarks
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {rows.map((row) => {
                      const preview = previewGrade(
                        row.obtainedMarks,
                        fullMarks,
                        gradingConfig
                      );
                      return (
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
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              min={0}
                              max={Number(fullMarks) || 100}
                              step="any"
                              disabled={sheetMeta.lockedByAnotherTeacher}
                              value={row.obtainedMarks}
                              onChange={(e) =>
                                setRows((prev) =>
                                  prev.map((item) =>
                                    item.student._id === row.student._id
                                      ? { ...item, obtainedMarks: e.target.value }
                                      : item
                                  )
                                )
                              }
                              placeholder="0"
                              className={`w-28 rounded-lg border px-2.5 py-1.5 text-sm outline-none focus:ring-2 disabled:bg-slate-100 ${
                                preview?.error
                                  ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                                  : 'border-slate-300 focus:border-teacher focus:ring-teacher/20'
                              }`}
                            />
                            {preview?.error && (
                              <p className="mt-1 text-[11px] font-medium text-red-600">
                                {preview.error}
                              </p>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {preview && !preview.error ? (
                              <div className="flex items-center gap-1.5">
                                <Badge tone="navy">{preview.grade}</Badge>
                                <span className="text-xs font-semibold text-slate-700">
                                  {preview.gradePoint.toFixed(2)}
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {preview && !preview.error ? (
                              <div className="flex items-center gap-1.5">
                                <Badge>{preview.passStatus}</Badge>
                                {row.status && <Badge>{row.status}</Badge>}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3">
                            <input
                              type="text"
                              disabled={sheetMeta.lockedByAnotherTeacher}
                              value={row.remarks}
                              onChange={(e) =>
                                setRows((prev) =>
                                  prev.map((item) =>
                                    item.student._id === row.student._id
                                      ? { ...item, remarks: e.target.value }
                                      : item
                                  )
                                )
                              }
                              placeholder="Optional note"
                              className="w-full min-w-[140px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-teacher focus:ring-2 focus:ring-teacher/20 disabled:bg-slate-100"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : (
        /* ---------- SAVED RESULTS TAB ---------- */
        <div className="space-y-6">
          <Card className="p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <select
                value={listSubjectId}
                onChange={(e) => {
                  setListSubjectId(e.target.value);
                  setListPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 sm:col-span-2"
              >
                <option value="">All Assigned Subjects</option>
                {subjects.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>

              <select
                value={listExamType}
                onChange={(e) => {
                  setListExamType(e.target.value);
                  setListPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
              >
                <option value="">All Exam Types</option>
                {examTypes.map((type) => (
                  <option key={type} value={type}>
                    {EXAM_TYPE_LABELS[type] || type}
                  </option>
                ))}
              </select>

              <select
                value={listStatus}
                onChange={(e) => {
                  setListStatus(e.target.value);
                  setListPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-700"
              >
                <option value="">All Status</option>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          </Card>

          <Card>
            <DataTable
              columns={recordColumns}
              rows={listData.results}
              loading={listLoading}
              emptyTitle="No results saved yet"
              emptyDescription="Enter marks in the Bulk Marks Entry tab to create results."
            />
            <Pagination
              page={listData.pagination.page}
              totalPages={listData.pagination.totalPages}
              total={listData.pagination.total}
              limit={listData.pagination.limit}
              onPageChange={setListPage}
            />
          </Card>
        </div>
      )}
    </div>
  );
}
