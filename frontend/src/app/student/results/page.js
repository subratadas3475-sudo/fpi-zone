'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchApi } from '@/lib/api';
import { Badge, Card, CardHeader, DataTable } from '@/components/ui';

const EXAM_TYPE_LABELS = {
  midterm: 'Midterm',
  final: 'Final',
  practical: 'Practical',
  supplementary: 'Supplementary',
  semester_final: 'Semester Final',
};

function StatMini({ label, value, toneClass = 'text-student' }) {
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

export default function StudentResultsPage() {
  const [student, setStudent] = useState(null);
  const [semesters, setSemesters] = useState([]);
  const [examTypes, setExamTypes] = useState([]);
  const [gradingConfig, setGradingConfig] = useState(null);
  const [summary, setSummary] = useState({
    totalSubjects: 0,
    passedCount: 0,
    failedCount: 0,
    totalFullMarks: 0,
    totalObtainedMarks: 0,
    percentage: 0,
    gpa: 0,
  });
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [semesterFilter, setSemesterFilter] = useState('');
  const [examTypeFilter, setExamTypeFilter] = useState('');

  const loadResults = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    if (semesterFilter) params.set('semesterId', semesterFilter);
    if (examTypeFilter) params.set('examType', examTypeFilter);

    try {
      const data = await fetchApi(`/student/results?${params.toString()}`, {
        cache: 'no-store',
      });
      setStudent(data?.student || null);
      setSemesters(data?.semesters || []);
      setExamTypes(data?.examTypes || []);
      setGradingConfig(data?.gradingConfig || null);
      setSummary(
        data?.summary || {
          totalSubjects: 0,
          passedCount: 0,
          failedCount: 0,
          totalFullMarks: 0,
          totalObtainedMarks: 0,
          percentage: 0,
          gpa: 0,
        }
      );
      setResults(data?.results || []);
    } catch (err) {
      setError(err?.message || 'Failed to load your results.');
    } finally {
      setLoading(false);
    }
  }, [semesterFilter, examTypeFilter]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const columns = [
    {
      key: 'subject',
      label: 'Subject',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">
            {row.subject?.name || '—'}
          </p>
          <p className="text-xs text-slate-500">
            {row.subject?.code || '—'} · Credit: {row.subject?.credit ?? '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'semester',
      label: 'Semester / Exam',
      render: (row) => (
        <div>
          <p className="text-xs font-medium text-slate-800">
            {row.semester?.name || '—'}
          </p>
          <p className="text-[11px] text-slate-500">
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
          <Badge tone="amber">{row.grade}</Badge>
          <span className="text-xs font-semibold text-slate-700">
            {Number(row.gradePoint).toFixed(2)}
          </span>
        </div>
      ),
    },
    { key: 'passStatus', label: 'Result', render: (row) => <Badge>{row.passStatus}</Badge> },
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
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          My Results
        </h1>
        {student && (
          <p className="mt-1 text-sm text-slate-600">
            {student.name} · Roll: {student.roll} · Reg:{' '}
            {student.registrationNumber}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatMini label="Subjects" value={summary.totalSubjects} toneClass="text-slate-900" />
        <StatMini label="Passed" value={summary.passedCount} toneClass="text-emerald-700" />
        <StatMini label="Failed" value={summary.failedCount} toneClass="text-red-600" />
        <StatMini
          label="Total Marks"
          value={`${summary.totalObtainedMarks}/${summary.totalFullMarks}`}
          toneClass="text-slate-900"
        />
        <StatMini label="Percentage" value={`${summary.percentage}%`} toneClass="text-student" />
        <StatMini
          label={`GPA${gradingConfig?.maxGradePoint ? ` /${gradingConfig.maxGradePoint}` : ''}`}
          value={summary.gpa.toFixed(2)}
          toneClass="text-student"
        />
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <select
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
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
            value={examTypeFilter}
            onChange={(e) => setExamTypeFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Exam Types</option>
            {examTypes.map((type) => (
              <option key={type} value={type}>
                {EXAM_TYPE_LABELS[type] || type}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <Card>
        <CardHeader
          title="Subject-Wise Marks & Grades"
          subtitle={
            gradingConfig
              ? `Published results only · Scale: ${gradingConfig.name}`
              : 'Showing only published results'
          }
        />
        <DataTable
          columns={columns}
          rows={results}
          loading={loading}
          emptyTitle="No published results available yet"
          emptyDescription="Once your teachers publish results, your subject-wise marks and GPA will appear here."
        />
      </Card>
    </div>
  );
}
