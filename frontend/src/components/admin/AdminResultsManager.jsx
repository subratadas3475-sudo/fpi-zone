'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchApi } from '@/lib/api';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Modal,
  Pagination,
  useToast,
} from '@/components/ui';

const EXAM_TYPE_LABELS = {
  midterm: 'Midterm',
  final: 'Final',
  practical: 'Practical',
  supplementary: 'Supplementary',
  semester_final: 'Semester Final',
};

export default function AdminResultsManager() {
  const toast = useToast();

  const [departments, setDepartments] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [deptFilter, setDeptFilter] = useState('');
  const [semFilter, setSemFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [examFilter, setExamFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState([]);
  const [summary, setSummary] = useState({
    totalSubjects: 0,
    passedCount: 0,
    failedCount: 0,
    percentage: 0,
    gpa: 0,
  });
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });

  // Configurable grading rules state
  const [gradingConfig, setGradingConfig] = useState(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftPassPercent, setDraftPassPercent] = useState('40');
  const [draftRules, setDraftRules] = useState([]);
  const [savingRules, setSavingRules] = useState(false);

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

  const loadResults = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (deptFilter) params.set('departmentId', deptFilter);
    if (semFilter) params.set('semesterId', semFilter);
    if (subjectFilter) params.set('subjectId', subjectFilter);
    if (examFilter) params.set('examType', examFilter);
    if (statusFilter) params.set('status', statusFilter);

    try {
      const data = await fetchApi(`/admin/results?${params.toString()}`, {
        cache: 'no-store',
      });
      setResults(data?.results || []);
      setGradingConfig(data?.gradingConfig || null);
      setSummary(
        data?.summary || {
          totalSubjects: 0,
          passedCount: 0,
          failedCount: 0,
          percentage: 0,
          gpa: 0,
        }
      );
      setPagination(
        data?.pagination || { total: 0, page: 1, limit: 20, totalPages: 1 }
      );
    } catch (err) {
      toast.error(err?.message || 'Failed to load results.');
    } finally {
      setLoading(false);
    }
  }, [page, deptFilter, semFilter, subjectFilter, examFilter, statusFilter, toast]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  function openGradingModal() {
    setDraftName(gradingConfig?.name || 'Custom Grading Scale');
    setDraftPassPercent(String(gradingConfig?.passMarkPercent ?? 40));
    setDraftRules(
      (gradingConfig?.rules || []).map((r) => ({
        minPercent: String(r.minPercent),
        grade: r.grade,
        gradePoint: String(r.gradePoint),
        isPass: Boolean(r.isPass),
      }))
    );
    setConfigOpen(true);
  }

  async function handleSaveGradingRules() {
    setSavingRules(true);
    try {
      const res = await fetchApi('/admin/results/grading-rules', {
        method: 'PUT',
        body: JSON.stringify({
          name: draftName.trim(),
          passMarkPercent: Number(draftPassPercent),
          rules: draftRules.map((r) => ({
            minPercent: Number(r.minPercent),
            grade: r.grade.trim(),
            gradePoint: Number(r.gradePoint),
            isPass: Boolean(r.isPass),
          })),
        }),
      });
      setGradingConfig(res?.gradingConfig || null);
      toast.success(res?.message || 'Grading rules saved.');
      setConfigOpen(false);
    } catch (err) {
      toast.error(err?.message || 'Failed to save grading rules.');
    } finally {
      setSavingRules(false);
    }
  }

  async function handleStatusToggle(row) {
    const nextStatus = row.status === 'published' ? 'draft' : 'published';
    try {
      const res = await fetchApi(`/admin/results/${row._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(res?.message || `Updated status to ${nextStatus}.`);
      await loadResults();
    } catch (err) {
      toast.error(err?.message || 'Failed to update status.');
    }
  }

  const columns = [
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
      label: 'Subject & Exam',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">
            {row.subject?.code} — {row.subject?.name}
          </p>
          <p className="text-xs text-slate-500">
            {EXAM_TYPE_LABELS[row.examType] || row.examType} · {row.session}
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
        <Button
          variant={row.status === 'published' ? 'outline' : 'secondary'}
          size="sm"
          onClick={() => handleStatusToggle(row)}
        >
          {row.status === 'published' ? 'Unpublish' : 'Publish'}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Results &amp; Grading Rules
            </h1>
            <Badge tone="navy">{pagination.total} records</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Active grading scale:{' '}
            <span className="font-semibold text-admin">
              {gradingConfig?.name ? (
                gradingConfig.name
              ) : (
                <span
                  className="inline-block h-3.5 w-28 animate-pulse rounded bg-slate-200 align-middle"
                  aria-label="Loading grading scale"
                />
              )}
            </span>
            {gradingConfig && ` · Pass mark ≥ ${gradingConfig.passMarkPercent}%`}
          </p>
        </div>

        <Button variant="secondary" onClick={openGradingModal}>
          Configure Grading Rules
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total Results', value: pagination.total, cls: 'text-slate-900' },
          { label: 'Passed (page)', value: summary.passedCount, cls: 'text-emerald-700' },
          { label: 'Failed (page)', value: summary.failedCount, cls: 'text-red-600' },
          { label: 'Avg GPA (page)', value: summary.gpa.toFixed(2), cls: 'text-admin' },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {item.label}
            </p>
            <p className={`mt-1.5 text-2xl font-bold ${item.cls}`}>
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <select
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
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
            {subjects.map((s) => (
              <option key={s._id} value={s._id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>

          <select
            value={examFilter}
            onChange={(e) => {
              setExamFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Exam Types</option>
            {Object.entries(EXAM_TYPE_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-700"
          >
            <option value="">All Status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Submitted Results"
          subtitle="Admin can review and publish or unpublish results submitted by teachers."
        />
        <DataTable
          columns={columns}
          rows={results}
          loading={loading}
          emptyTitle="No results submitted yet"
          emptyDescription="Results entered by teachers will appear here."
        />
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pagination.limit}
          onPageChange={setPage}
        />
      </Card>

      {/* Configurable Grading Rules Modal */}
      <Modal
        open={configOpen}
        onClose={savingRules ? undefined : () => setConfigOpen(false)}
        size="lg"
        title="Configure Grading Rules"
        subtitle="Changes apply dynamically to all future result calculations and live previews."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setConfigOpen(false)}
              disabled={savingRules}
            >
              Cancel
            </Button>
            <Button loading={savingRules} onClick={handleSaveGradingRules}>
              Save Grading Rules
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Scale Name
              </label>
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Default Pass Mark (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={draftPassPercent}
                onChange={(e) => setDraftPassPercent(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Grade Bands
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setDraftRules((prev) => [
                    ...prev,
                    { minPercent: '0', grade: '', gradePoint: '0', isPass: false },
                  ])
                }
              >
                + Add Band
              </Button>
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3">
              {draftRules.map((rule, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 items-center gap-2 rounded-lg border border-slate-200 bg-white p-2"
                >
                  <div className="col-span-3">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={rule.minPercent}
                      onChange={(e) =>
                        setDraftRules((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, minPercent: e.target.value } : r
                          )
                        )
                      }
                      placeholder="Min %"
                      className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="text"
                      value={rule.grade}
                      onChange={(e) =>
                        setDraftRules((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, grade: e.target.value } : r
                          )
                        )
                      }
                      placeholder="Grade"
                      className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      step="0.05"
                      min={0}
                      value={rule.gradePoint}
                      onChange={(e) =>
                        setDraftRules((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, gradePoint: e.target.value } : r
                          )
                        )
                      }
                      placeholder="GP"
                      className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                  </div>
                  <label className="col-span-2 flex items-center gap-1 text-[11px] font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={rule.isPass}
                      onChange={(e) =>
                        setDraftRules((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, isPass: e.target.checked } : r
                          )
                        )
                      }
                    />
                    Pass
                  </label>
                  <div className="col-span-2 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setDraftRules((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-[11px] font-semibold text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
