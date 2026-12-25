'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchApi } from '@/lib/api';
import WeeklyTimetable from '@/components/routines/WeeklyTimetable';
import {
  Badge,
  Button,
  Card,
  CardSkeleton,
  ConfirmDialog,
  DataTable,
  ErrorState,
  Modal,
  useToast,
} from '@/components/ui';

const ALL_DAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

const SESSION_REGEX = /^\d{4}-\d{2,4}$/;

const EMPTY_FORM = {
  departmentId: '',
  semesterId: '',
  session: '',
  shift: 'first',
  subjectId: '',
  teacherId: '',
  dayOfWeek: 'sunday',
  startTime: '08:00',
  endTime: '08:45',
  room: '',
  classType: 'theory',
  status: 'draft',
};

function formatDay(day) {
  return day ? day.charAt(0).toUpperCase() + day.slice(1) : '—';
}

function inputClass(hasError) {
  return `mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:ring-2 ${
    hasError
      ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
      : 'border-slate-300 focus:border-admin focus:ring-admin/20'
  }`;
}

export default function RoutinesManager() {
  const toast = useToast();

  // Reference options
  const [departments, setDepartments] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);

  // Data state
  const [routines, setRoutines] = useState([]);
  const [workingDays, setWorkingDays] = useState([
    'sunday',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
  ]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');

  // View & filter state
  const [viewMode, setViewMode] = useState('timetable');
  const [deptFilter, setDeptFilter] = useState('');
  const [semFilter, setSemFilter] = useState('');
  const [sessionFilter, setSessionFilter] = useState('');
  const [teacherFilter, setTeacherFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Create / Edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showAllTeachers, setShowAllTeachers] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Working days modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftDays, setDraftDays] = useState([]);
  const [savingDays, setSavingDays] = useState(false);

  // Delete / Publish confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [publishingBatch, setPublishingBatch] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchApi('/admin/options', { cache: 'no-store' }),
      fetchApi('/admin/teachers?limit=100&status=active', { cache: 'no-store' }),
    ])
      .then(([optionsData, teachersData]) => {
        if (!active) return;
        setDepartments(optionsData?.departments || []);
        setSemesters(optionsData?.semesters || []);
        setSubjects(optionsData?.subjects || []);
        setTeachers(teachersData?.teachers || []);
      })
      .catch(() => {
        if (!active) return;
        toast.error('Failed to load academic options.');
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const loadRoutines = useCallback(async () => {
    setLoading(true);
    setListError('');
    const params = new URLSearchParams();
    if (deptFilter) params.set('departmentId', deptFilter);
    if (semFilter) params.set('semesterId', semFilter);
    if (sessionFilter.trim()) params.set('session', sessionFilter.trim());
    if (teacherFilter) params.set('teacherId', teacherFilter);
    if (statusFilter) params.set('status', statusFilter);

    try {
      const data = await fetchApi(`/admin/routines?${params.toString()}`, {
        cache: 'no-store',
      });
      setRoutines(data?.routines || []);
      if (Array.isArray(data?.workingDays) && data.workingDays.length > 0) {
        setWorkingDays(data.workingDays);
      }
    } catch (err) {
      setListError(err?.message || 'Failed to load class routines.');
    } finally {
      setLoading(false);
    }
  }, [deptFilter, semFilter, sessionFilter, teacherFilter, statusFilter]);

  useEffect(() => {
    loadRoutines();
  }, [loadRoutines]);

  // Dependent subjects inside form modal
  const formSubjects = useMemo(() => {
    if (!form.departmentId || !form.semesterId) return [];
    return subjects.filter(
      (s) =>
        String(s.departmentId) === String(form.departmentId) &&
        String(s.semesterId) === String(form.semesterId)
    );
  }, [subjects, form.departmentId, form.semesterId]);

  // Dependent teachers inside form modal
  const formTeachers = useMemo(() => {
    if (showAllTeachers || !form.departmentId) return teachers;
    return teachers.filter(
      (t) =>
        String(t.departmentId) === String(form.departmentId) ||
        String(t._id) === String(form.teacherId)
    );
  }, [teachers, form.departmentId, form.teacherId, showAllTeachers]);

  const draftCount = useMemo(
    () => routines.filter((r) => r.status === 'draft').length,
    [routines]
  );

  function openCreate() {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      departmentId: deptFilter || '',
      semesterId: semFilter || '',
      session: sessionFilter || '',
      dayOfWeek: workingDays[0] || 'sunday',
    });
    setShowAllTeachers(false);
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(routine) {
    setEditing(routine);
    setForm({
      departmentId: routine.departmentId || routine.department?._id || '',
      semesterId: routine.semesterId || routine.semester?._id || '',
      session: routine.session || '',
      shift: routine.shift || 'first',
      subjectId: routine.subjectId || routine.subject?._id || '',
      teacherId: routine.teacherId || routine.teacher?._id || '',
      dayOfWeek: routine.dayOfWeek || workingDays[0] || 'sunday',
      startTime: routine.startTime || '08:00',
      endTime: routine.endTime || '08:45',
      room: routine.room || '',
      classType: routine.classType || 'theory',
      status: routine.status || 'draft',
    });
    setShowAllTeachers(false);
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
  }

  function handleChange(name, value) {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'departmentId' && prev.departmentId !== value) {
        next.semesterId = '';
        next.subjectId = '';
      }
      if (name === 'semesterId' && prev.semesterId !== value) {
        next.subjectId = '';
      }
      return next;
    });
    if (fieldErrors[name]) setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    if (formError) setFormError('');
  }

  function validateForm() {
    const errors = {};
    if (!form.departmentId) errors.departmentId = 'Select a department.';
    if (!form.semesterId) errors.semesterId = 'Select a semester.';
    if (!SESSION_REGEX.test(form.session.trim())) {
      errors.session = 'Use format YYYY-YY (e.g. 2023-24).';
    }
    if (!form.subjectId) errors.subjectId = 'Select a subject.';
    if (!form.teacherId) errors.teacherId = 'Select a teacher.';
    if (!workingDays.includes(form.dayOfWeek)) {
      errors.dayOfWeek = 'Choose an enabled working day.';
    }
    if (!form.startTime) errors.startTime = 'Start time is required.';
    if (!form.endTime) errors.endTime = 'End time is required.';
    if (form.startTime && form.endTime && form.endTime <= form.startTime) {
      errors.endTime = 'End time must be later than start time.';
    }
    if (!form.room.trim()) errors.room = 'Room number is required.';
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Please fix the highlighted fields below.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    setFieldErrors({});

    const payload = {
      departmentId: form.departmentId,
      semesterId: form.semesterId,
      session: form.session.trim(),
      shift: form.shift,
      subjectId: form.subjectId,
      teacherId: form.teacherId,
      dayOfWeek: form.dayOfWeek,
      startTime: form.startTime,
      endTime: form.endTime,
      room: form.room.trim().toUpperCase(),
      classType: form.classType,
      status: form.status,
    };

    try {
      if (editing) {
        const res = await fetchApi(`/admin/routines/${editing._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success(res?.message || 'Routine updated successfully.');
      } else {
        const res = await fetchApi('/admin/routines', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(res?.message || 'Routine created successfully.');
      }
      setFormOpen(false);
      await loadRoutines();
    } catch (err) {
      if (Array.isArray(err?.details) && err.details.length > 0) {
        const mapped = {};
        for (const item of err.details) {
          if (item?.field && item?.message) mapped[item.field] = item.message;
        }
        setFieldErrors(mapped);
      }
      const message = err?.message || 'Could not save routine.';
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePublishSingle(routine) {
    try {
      const res = await fetchApi(`/admin/routines/${routine._id}/publish`, {
        method: 'PATCH',
      });
      toast.success(res?.message || 'Routine published.');
      await loadRoutines();
    } catch (err) {
      toast.error(err?.message || 'Failed to publish routine.');
    }
  }

  async function handlePublishAllDrafts() {
    setPublishingBatch(true);
    try {
      const res = await fetchApi('/admin/routines/publish-batch', {
        method: 'POST',
        body: JSON.stringify({
          ...(deptFilter && { departmentId: deptFilter }),
          ...(semFilter && { semesterId: semFilter }),
          ...(sessionFilter.trim() && { session: sessionFilter.trim() }),
        }),
      });
      toast.success(res?.message || 'Draft routines published.');
      await loadRoutines();
    } catch (err) {
      toast.error(err?.message || 'Failed to publish draft routines.');
    } finally {
      setPublishingBatch(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetchApi(`/admin/routines/${deleteTarget._id}`, {
        method: 'DELETE',
      });
      toast.success(res?.message || 'Routine deleted.');
      setDeleteTarget(null);
      await loadRoutines();
    } catch (err) {
      toast.error(err?.message || 'Failed to delete routine.');
    } finally {
      setDeleting(false);
    }
  }

  function openWorkingDaysModal() {
    setDraftDays([...workingDays]);
    setSettingsOpen(true);
  }

  async function handleSaveWorkingDays() {
    if (draftDays.length === 0) {
      toast.error('Select at least one working day.');
      return;
    }
    setSavingDays(true);
    try {
      const res = await fetchApi('/admin/routines/settings', {
        method: 'PUT',
        body: JSON.stringify({ workingDays: draftDays }),
      });
      setWorkingDays(res?.workingDays || draftDays);
      toast.success(res?.message || 'Working days saved.');
      setSettingsOpen(false);
    } catch (err) {
      toast.error(err?.message || 'Failed to save working days.');
    } finally {
      setSavingDays(false);
    }
  }

  const listColumns = [
    {
      key: 'day',
      label: 'Day & Time',
      render: (row) => (
        <div>
          <p className="font-semibold capitalize text-slate-900">
            {row.dayOfWeek}
          </p>
          <p className="text-xs text-slate-500">
            {row.startTime} – {row.endTime} ({row.shift})
          </p>
        </div>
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
          <p className="text-xs text-slate-500">
            {row.subject?.code || '—'} · <Badge>{row.classType}</Badge>
          </p>
        </div>
      ),
    },
    {
      key: 'batch',
      label: 'Class',
      render: (row) => (
        <span className="text-xs font-medium text-slate-700">
          {row.department?.code || '—'} · {row.semester?.name || '—'} (
          {row.session})
        </span>
      ),
    },
    {
      key: 'teacher',
      label: 'Teacher',
      render: (row) => row.teacher?.name || '—',
    },
    {
      key: 'room',
      label: 'Room',
      render: (row) => <Badge tone="navy">{row.room}</Badge>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <Badge>{row.status}</Badge>,
    },
    {
      key: 'actions',
      label: 'Actions',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          {row.status === 'draft' && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handlePublishSingle(row)}
            >
              Publish
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => openEdit(row)}>
            Edit
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setDeleteTarget(row)}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const hasFilters = Boolean(
    deptFilter || semFilter || sessionFilter || teacherFilter || statusFilter
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Class Routine Management
            </h1>
            <Badge tone="navy">{routines.length} classes</Badge>
            {draftCount > 0 && (
              <Badge tone="amber">{draftCount} draft</Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Working days:{' '}
            <span className="font-medium capitalize text-admin">
              {workingDays.join(', ')}
            </span>
            . Automatic conflict detection protects teachers, rooms, and batches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={openWorkingDaysModal}>
            Working Days
          </Button>
          {draftCount > 0 && (
            <Button
              variant="secondary"
              size="sm"
              loading={publishingBatch}
              onClick={handlePublishAllDrafts}
            >
              Publish Drafts ({draftCount})
            </Button>
          )}
          <Button onClick={openCreate}>+ Add Routine</Button>
        </div>
      </div>

      {/* Filters & View Mode Switch */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
          <select
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
              setSemFilter('');
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20"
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
            disabled={!deptFilter}
            onChange={(e) => setSemFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
          >
            <option value="">
              {deptFilter ? 'All Semesters' : 'Select dept first'}
            </option>
            {semesters.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={sessionFilter}
            onChange={(e) => setSessionFilter(e.target.value)}
            placeholder="Session (e.g. 2023-24)"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-admin focus:ring-2 focus:ring-admin/20"
          />

          <select
            value={teacherFilter}
            onChange={(e) => setTeacherFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20"
          >
            <option value="">All Teachers</option>
            {teachers.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20"
          >
            <option value="">All Status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="inactive">Inactive</option>
          </select>

          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('timetable')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === 'timetable'
                    ? 'bg-white text-admin shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                Timetable
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === 'list'
                    ? 'bg-white text-admin shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                List
              </button>
            </div>
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDeptFilter('');
                  setSemFilter('');
                  setSessionFilter('');
                  setTeacherFilter('');
                  setStatusFilter('');
                }}
              >
                Reset
              </Button>
            )}
          </div>
        </div>
      </Card>

      {listError && (
        <ErrorState
          title="Unable to load class routines"
          message={listError}
          onRetry={loadRoutines}
        />
      )}

      {loading ? (
        <Card>
          <CardSkeleton rows={4} />
        </Card>
      ) : viewMode === 'timetable' ? (
        <WeeklyTimetable
          routines={routines}
          workingDays={workingDays}
          role="admin"
          onEdit={openEdit}
          onDelete={(item) => setDeleteTarget(item)}
          onPublish={handlePublishSingle}
        />
      ) : (
        <Card>
          <DataTable
            columns={listColumns}
            rows={routines}
            emptyTitle="No class routines found"
            emptyDescription='Click "+ Add Routine" to schedule a class.'
          />
        </Card>
      )}

      {/* Create / Edit Routine Modal */}
      <Modal
        open={formOpen}
        onClose={submitting ? undefined : () => setFormOpen(false)}
        size="lg"
        title={editing ? 'Edit Class Routine' : 'Add Class Routine'}
        subtitle="Conflicts across teachers, rooms, and batches are automatically prevented."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setFormOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" form="routine-form" loading={submitting}>
              {editing ? 'Save Changes' : 'Save Routine'}
            </Button>
          </>
        }
      >
        <form
          id="routine-form"
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4"
        >
          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Department *
              </label>
              <select
                value={form.departmentId}
                onChange={(e) => handleChange('departmentId', e.target.value)}
                className={inputClass(fieldErrors.departmentId)}
              >
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
              {fieldErrors.departmentId && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.departmentId}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Semester *
              </label>
              <select
                value={form.semesterId}
                disabled={!form.departmentId}
                onChange={(e) => handleChange('semesterId', e.target.value)}
                className={`${inputClass(fieldErrors.semesterId)} disabled:bg-slate-100`}
              >
                <option value="">
                  {form.departmentId ? 'Select semester' : 'Select dept first'}
                </option>
                {semesters.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {fieldErrors.semesterId && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.semesterId}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Session *
              </label>
              <input
                type="text"
                value={form.session}
                onChange={(e) => handleChange('session', e.target.value)}
                placeholder="e.g. 2023-24"
                className={inputClass(fieldErrors.session)}
              />
              {fieldErrors.session && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.session}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Shift
              </label>
              <select
                value={form.shift}
                onChange={(e) => handleChange('shift', e.target.value)}
                className={inputClass(fieldErrors.shift)}
              >
                <option value="first">First Shift</option>
                <option value="second">Second Shift</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Subject *
              </label>
              <select
                value={form.subjectId}
                disabled={!form.departmentId || !form.semesterId}
                onChange={(e) => handleChange('subjectId', e.target.value)}
                className={`${inputClass(fieldErrors.subjectId)} disabled:bg-slate-100`}
              >
                <option value="">
                  {!form.semesterId
                    ? 'Select department & semester first'
                    : formSubjects.length === 0
                      ? 'No subjects in this batch'
                      : 'Select subject'}
                </option>
                {formSubjects.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
              {fieldErrors.subjectId && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.subjectId}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-700">
                  Teacher *
                </label>
                {form.departmentId && (
                  <button
                    type="button"
                    onClick={() => setShowAllTeachers((prev) => !prev)}
                    className="text-[11px] font-medium text-admin-secondary hover:underline"
                  >
                    {showAllTeachers ? 'Dept only' : 'Show all'}
                  </button>
                )}
              </div>
              <select
                value={form.teacherId}
                onChange={(e) => handleChange('teacherId', e.target.value)}
                className={inputClass(fieldErrors.teacherId)}
              >
                <option value="">Select teacher</option>
                {formTeachers.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name} ({t.department?.code || '—'})
                  </option>
                ))}
              </select>
              {fieldErrors.teacherId && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.teacherId}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Day *
              </label>
              <select
                value={form.dayOfWeek}
                onChange={(e) => handleChange('dayOfWeek', e.target.value)}
                className={inputClass(fieldErrors.dayOfWeek)}
              >
                {workingDays.map((day) => (
                  <option key={day} value={day}>
                    {formatDay(day)}
                  </option>
                ))}
              </select>
              {fieldErrors.dayOfWeek && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.dayOfWeek}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Room Number *
              </label>
              <input
                type="text"
                value={form.room}
                onChange={(e) => handleChange('room', e.target.value)}
                placeholder="e.g. LAB-302"
                className={inputClass(fieldErrors.room)}
              />
              {fieldErrors.room && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.room}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Start Time *
              </label>
              <input
                type="time"
                value={form.startTime}
                onChange={(e) => handleChange('startTime', e.target.value)}
                className={inputClass(fieldErrors.startTime)}
              />
              {fieldErrors.startTime && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.startTime}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                End Time *
              </label>
              <input
                type="time"
                value={form.endTime}
                onChange={(e) => handleChange('endTime', e.target.value)}
                className={inputClass(fieldErrors.endTime)}
              />
              {fieldErrors.endTime && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.endTime}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Class Type *
              </label>
              <select
                value={form.classType}
                onChange={(e) => handleChange('classType', e.target.value)}
                className={inputClass(fieldErrors.classType)}
              >
                <option value="theory">Theory</option>
                <option value="practical">Practical</option>
                <option value="lab">Lab</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Publication Status
              </label>
              <select
                value={form.status}
                onChange={(e) => handleChange('status', e.target.value)}
                className={inputClass(fieldErrors.status)}
              >
                <option value="draft">Draft (hidden from teachers/students)</option>
                <option value="published">Published (visible immediately)</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </form>
      </Modal>

      {/* Working Days Settings Modal */}
      <Modal
        open={settingsOpen}
        onClose={savingDays ? undefined : () => setSettingsOpen(false)}
        size="sm"
        title="Configure Working Days"
        subtitle="Default for Bangladesh polytechnics: Sunday to Thursday."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setSettingsOpen(false)}
              disabled={savingDays}
            >
              Cancel
            </Button>
            <Button loading={savingDays} onClick={handleSaveWorkingDays}>
              Save Working Days
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          {ALL_DAYS.map((day) => {
            const checked = draftDays.includes(day);
            return (
              <label
                key={day}
                className={`flex cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm transition ${
                  checked
                    ? 'border-admin bg-admin-soft font-semibold text-admin'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="capitalize">{day}</span>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setDraftDays((prev) =>
                      prev.includes(day)
                        ? prev.filter((d) => d !== day)
                        : ALL_DAYS.filter(
                            (d) => d === day || prev.includes(d)
                          )
                    )
                  }
                  className="h-4 w-4 rounded border-slate-300 text-admin focus:ring-admin"
                />
              </label>
            );
          })}
        </div>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        variant="danger"
        title="Delete Routine Entry"
        confirmLabel="Delete"
        message={
          deleteTarget
            ? `Permanently delete ${deleteTarget.subject?.code || ''} (${deleteTarget.dayOfWeek} ${deleteTarget.startTime}–${deleteTarget.endTime}, Room ${deleteTarget.room})?`
            : ''
        }
      />
    </div>
  );
}
