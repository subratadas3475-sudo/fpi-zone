'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchApi } from '@/lib/api';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  Modal,
  Pagination,
  useToast,
} from '@/components/ui';

const EMPTY_FORM = {
  name: '',
  code: '',
  departmentId: '',
  semesterId: '',
  credit: '4',
  subjectType: 'both',
  theoryMarks: '100',
  practicalMarks: '100',
  description: '',
  status: 'active',
};

const TYPE_OPTIONS = [
  { value: 'theory', label: 'Theory' },
  { value: 'practical', label: 'Practical' },
  { value: 'both', label: 'Both (Theory + Practical)' },
];

function inputClass(hasError) {
  return `mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:ring-2 ${
    hasError
      ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
      : 'border-slate-300 focus:border-admin focus:ring-admin/20'
  }`;
}

export default function SubjectsManager() {
  const toast = useToast();

  // Reference options
  const [departments, setDepartments] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [allTeachers, setAllTeachers] = useState([]);

  // List state
  const [subjects, setSubjects] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 12,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // View Details Modal
  const [viewing, setViewing] = useState(null);

  // Assign Teachers Modal
  const [assignTarget, setAssignTarget] = useState(null);
  const [selectedTeacherIds, setSelectedTeacherIds] = useState([]);
  const [showAllTeachersInModal, setShowAllTeachersInModal] = useState(false);
  const [savingAssignments, setSavingAssignments] = useState(false);

  // Status Confirm Dialog
  const [statusTarget, setStatusTarget] = useState(null);
  const [togglingStatus, setTogglingStatus] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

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
        setAllTeachers(teachersData?.teachers || []);
      })
      .catch(() => {
        if (!active) return;
        toast.error('Failed to load departments, semesters, or teachers.');
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const loadSubjects = useCallback(async () => {
    setLoading(true);
    setListError('');
    const params = new URLSearchParams({ page: String(page), limit: '12' });
    if (search) params.set('search', search);
    if (departmentFilter) params.set('departmentId', departmentFilter);
    if (semesterFilter) params.set('semesterId', semesterFilter);
    if (typeFilter) params.set('subjectType', typeFilter);
    if (statusFilter) params.set('status', statusFilter);

    try {
      const data = await fetchApi(`/admin/subjects?${params.toString()}`, {
        cache: 'no-store',
      });
      setSubjects(data?.subjects || []);
      setPagination(
        data?.pagination || { total: 0, page: 1, limit: 12, totalPages: 1 }
      );
    } catch (err) {
      setListError(err?.message || 'Failed to load subjects.');
    } finally {
      setLoading(false);
    }
  }, [page, search, departmentFilter, semesterFilter, typeFilter, statusFilter]);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  // Dependent teacher list for the Assign Teachers modal
  const modalTeachers = useMemo(() => {
    if (!assignTarget) return [];
    if (showAllTeachersInModal) return allTeachers;
    const deptId = String(assignTarget.departmentId || assignTarget.department?._id || '');
    return allTeachers.filter(
      (teacher) =>
        String(teacher.departmentId || teacher.department?._id || '') === deptId ||
        selectedTeacherIds.includes(String(teacher._id))
    );
  }, [allTeachers, assignTarget, selectedTeacherIds, showAllTeachersInModal]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(subject) {
    setEditing(subject);
    setForm({
      name: subject.name || '',
      code: subject.code || '',
      departmentId: subject.departmentId || subject.department?._id || '',
      semesterId: subject.semesterId || subject.semester?._id || '',
      credit: String(subject.credit ?? '4'),
      subjectType: subject.subjectType || 'both',
      theoryMarks: String(subject.theoryMarks ?? 0),
      practicalMarks: String(subject.practicalMarks ?? 0),
      description: subject.description || '',
      status: subject.status || 'active',
    });
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
  }

  function openAssignModal(subject) {
    setAssignTarget(subject);
    setSelectedTeacherIds(
      Array.isArray(subject.assignedTeachers)
        ? subject.assignedTeachers.map((t) => String(t._id))
        : []
    );
    setShowAllTeachersInModal(false);
  }

  function handleChange(name, value) {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      // Smartly align default marks when subject type changes
      if (name === 'subjectType') {
        if (value === 'theory') {
          next.theoryMarks = prev.theoryMarks === '0' ? '100' : prev.theoryMarks;
          next.practicalMarks = '0';
        } else if (value === 'practical') {
          next.theoryMarks = '0';
          next.practicalMarks = prev.practicalMarks === '0' ? '100' : prev.practicalMarks;
        } else if (value === 'both') {
          next.theoryMarks = prev.theoryMarks === '0' ? '100' : prev.theoryMarks;
          next.practicalMarks = prev.practicalMarks === '0' ? '100' : prev.practicalMarks;
        }
      }
      // Reset semester selection when department changes during create
      if (name === 'departmentId' && !editing && prev.departmentId !== value) {
        next.semesterId = '';
      }
      return next;
    });
    if (fieldErrors[name]) setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    if (formError) setFormError('');
  }

  function validate() {
    const errors = {};
    const credit = Number(form.credit);
    const theory = Number(form.theoryMarks);
    const practical = Number(form.practicalMarks);

    if (form.name.trim().length < 2) {
      errors.name = 'Subject name must be at least 2 characters.';
    }
    if (form.code.trim().length < 2 || form.code.trim().length > 20) {
      errors.code = 'Subject code must be 2–20 characters.';
    }
    if (!form.departmentId) {
      errors.departmentId = 'Select a department.';
    }
    if (!form.semesterId) {
      errors.semesterId = 'Select a semester.';
    }
    if (!Number.isFinite(credit) || credit < 0.5 || credit > 20) {
      errors.credit = 'Credit must be between 0.5 and 20.';
    }
    if (!['theory', 'practical', 'both'].includes(form.subjectType)) {
      errors.subjectType = 'Select a valid subject type.';
    }
    if (form.subjectType === 'theory' && (!Number.isFinite(theory) || theory <= 0)) {
      errors.theoryMarks = 'Theory marks must be > 0.';
    }
    if (form.subjectType === 'practical' && (!Number.isFinite(practical) || practical <= 0)) {
      errors.practicalMarks = 'Practical marks must be > 0.';
    }
    if (form.subjectType === 'both') {
      if (!Number.isFinite(theory) || theory <= 0) {
        errors.theoryMarks = 'Theory marks must be > 0.';
      }
      if (!Number.isFinite(practical) || practical <= 0) {
        errors.practicalMarks = 'Practical marks must be > 0.';
      }
    }
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Please fix the highlighted fields.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    setFieldErrors({});

    const payload = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      departmentId: form.departmentId,
      semesterId: form.semesterId,
      credit: Number(form.credit),
      subjectType: form.subjectType,
      theoryMarks: form.subjectType === 'practical' ? 0 : Number(form.theoryMarks),
      practicalMarks: form.subjectType === 'theory' ? 0 : Number(form.practicalMarks),
      description: form.description.trim() || null,
      status: form.status,
    };

    try {
      if (editing) {
        const res = await fetchApi(`/admin/subjects/${editing._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success(res?.message || 'Subject updated successfully.');
      } else {
        const res = await fetchApi('/admin/subjects', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(res?.message || 'Subject created successfully.');
      }
      setFormOpen(false);
      await loadSubjects();
    } catch (err) {
      if (Array.isArray(err?.details) && err.details.length > 0) {
        const mapped = {};
        for (const item of err.details) {
          if (item?.field && item?.message) mapped[item.field] = item.message;
        }
        setFieldErrors(mapped);
      }
      const message = err?.message || 'Failed to save subject.';
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveAssignments() {
    if (!assignTarget) return;
    setSavingAssignments(true);
    try {
      const res = await fetchApi(
        `/admin/subjects/${assignTarget._id}/teachers`,
        {
          method: 'PUT',
          body: JSON.stringify({ teacherIds: selectedTeacherIds }),
        }
      );
      toast.success(res?.message || 'Teacher assignments updated.');
      setAssignTarget(null);
      await loadSubjects();
    } catch (err) {
      toast.error(err?.message || 'Failed to save teacher assignments.');
    } finally {
      setSavingAssignments(false);
    }
  }

  async function handleConfirmStatus() {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'active' ? 'inactive' : 'active';
    setTogglingStatus(true);
    try {
      const res = await fetchApi(
        `/admin/subjects/${statusTarget._id}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      toast.success(
        res?.message ||
          `Subject ${nextStatus === 'active' ? 'activated' : 'deactivated'}.`
      );
      setStatusTarget(null);
      await loadSubjects();
    } catch (err) {
      toast.error(err?.message || 'Failed to update subject status.');
    } finally {
      setTogglingStatus(false);
    }
  }

  function resetFilters() {
    setSearchInput('');
    setSearch('');
    setDepartmentFilter('');
    setSemesterFilter('');
    setTypeFilter('');
    setStatusFilter('');
    setPage(1);
  }

  const hasFilters = Boolean(
    search || departmentFilter || semesterFilter || typeFilter || statusFilter
  );

  const columns = [
    {
      key: 'code',
      label: 'Subject',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">Code: {row.code}</p>
        </div>
      ),
    },
    {
      key: 'department',
      label: 'Department & Semester',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">
            {row.department?.code || '—'}
          </p>
          <p className="text-xs text-slate-500">{row.semester?.name || '—'}</p>
        </div>
      ),
    },
    {
      key: 'type',
      label: 'Credit / Type',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-700">
            {row.credit} Cr
          </span>
          <Badge>{row.subjectType || 'both'}</Badge>
        </div>
      ),
    },
    {
      key: 'teachers',
      label: 'Assigned Teachers',
      render: (row) =>
        row.assignedTeachers?.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {row.assignedTeachers.slice(0, 2).map((t) => (
              <Badge key={t._id} tone="navy">
                {t.name}
              </Badge>
            ))}
            {row.assignedTeachers.length > 2 && (
              <Badge tone="slate">+{row.assignedTeachers.length - 2}</Badge>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-400">Unassigned</span>
        ),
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
          <Button variant="ghost" size="sm" onClick={() => setViewing(row)}>
            View
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => openAssignModal(row)}
          >
            Assign
          </Button>
          <Button variant="outline" size="sm" onClick={() => openEdit(row)}>
            Edit
          </Button>
          <Button
            variant={row.status === 'active' ? 'danger' : 'outline'}
            size="sm"
            onClick={() => setStatusTarget(row)}
          >
            {row.status === 'active' ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Subject Management
            </h1>
            <Badge tone="navy">{pagination.total} total</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Manage curriculum subjects, credits, subject types, and assigned
            teachers.
          </p>
        </div>
        <Button onClick={openCreate}>+ Add Subject</Button>
      </div>

      {/* Filters with dependent Department -> Semester */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search subject name or code..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-admin focus:ring-2 focus:ring-admin/20 xl:col-span-2"
          />

          <select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setSemesterFilter('');
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20"
          >
            <option value="">All Departments</option>
            {departments.map((dept) => (
              <option key={dept._id} value={dept._id}>
                {dept.code} — {dept.name}
              </option>
            ))}
          </select>

          <select
            value={semesterFilter}
            disabled={!departmentFilter}
            onChange={(e) => {
              setSemesterFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
          >
            <option value="">
              {departmentFilter ? 'All Semesters' : 'Select dept first'}
            </option>
            {semesters.map((sem) => (
              <option key={sem._id} value={sem._id}>
                {sem.name}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20"
          >
            <option value="">All Types</option>
            {TYPE_OPTIONS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20"
            >
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Reset
              </Button>
            )}
          </div>
        </div>
      </Card>

      {listError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {listError}
        </div>
      )}

      <Card>
        <DataTable
          columns={columns}
          rows={subjects}
          loading={loading}
          emptyTitle={hasFilters ? 'No matching subjects' : 'No subjects added yet'}
          emptyDescription={
            hasFilters
              ? 'Try clearing or adjusting your filter selections.'
              : 'Click "+ Add Subject" to add curriculum subjects.'
          }
        />
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pagination.limit}
          onPageChange={setPage}
        />
      </Card>

      {/* Create / Edit Subject Modal */}
      <Modal
        open={formOpen}
        onClose={submitting ? undefined : () => setFormOpen(false)}
        size="lg"
        title={editing ? 'Edit Subject' : 'Add Subject'}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setFormOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" form="subject-form" loading={submitting}>
              {editing ? 'Save Changes' : 'Create Subject'}
            </Button>
          </>
        }
      >
        <form id="subject-form" onSubmit={handleSubmit} noValidate className="space-y-4">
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
                Subject Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="e.g. Database Management System"
                className={inputClass(fieldErrors.name)}
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Subject Code *
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => handleChange('code', e.target.value)}
                placeholder="e.g. 28551"
                className={inputClass(fieldErrors.code)}
              />
              {fieldErrors.code && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.code}</p>
              )}
            </div>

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
                {departments.map((dept) => (
                  <option key={dept._id} value={dept._id}>
                    {dept.code} — {dept.name}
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
                className={`${inputClass(fieldErrors.semesterId)} disabled:cursor-not-allowed disabled:bg-slate-100`}
              >
                <option value="">
                  {form.departmentId ? 'Select semester' : 'Select department first'}
                </option>
                {semesters.map((sem) => (
                  <option key={sem._id} value={sem._id}>
                    {sem.name}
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
                Credit *
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="20"
                value={form.credit}
                onChange={(e) => handleChange('credit', e.target.value)}
                className={inputClass(fieldErrors.credit)}
              />
              {fieldErrors.credit && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.credit}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Subject Type *
              </label>
              <select
                value={form.subjectType}
                onChange={(e) => handleChange('subjectType', e.target.value)}
                className={inputClass(fieldErrors.subjectType)}
              >
                {TYPE_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
              {fieldErrors.subjectType && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.subjectType}
                </p>
              )}
            </div>

            {form.subjectType !== 'practical' && (
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Theory Marks *
                </label>
                <input
                  type="number"
                  min="1"
                  value={form.theoryMarks}
                  onChange={(e) => handleChange('theoryMarks', e.target.value)}
                  className={inputClass(fieldErrors.theoryMarks)}
                />
                {fieldErrors.theoryMarks && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.theoryMarks}
                  </p>
                )}
              </div>
            )}

            {form.subjectType !== 'theory' && (
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Practical Marks *
                </label>
                <input
                  type="number"
                  min="1"
                  value={form.practicalMarks}
                  onChange={(e) =>
                    handleChange('practicalMarks', e.target.value)
                  }
                  className={inputClass(fieldErrors.practicalMarks)}
                />
                {fieldErrors.practicalMarks && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.practicalMarks}
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Status *
              </label>
              <select
                value={form.status}
                onChange={(e) => handleChange('status', e.target.value)}
                className={inputClass(fieldErrors.status)}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Description <span className="text-slate-400">(optional)</span>
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => handleChange('description', e.target.value)}
              placeholder="Optional syllabus summary"
              className={inputClass(fieldErrors.description)}
            />
          </div>
        </form>
      </Modal>

      {/* View Subject Details Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.name || 'Subject Details'}
        subtitle={viewing ? `Subject Code: ${viewing.code}` : undefined}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                const target = viewing;
                setViewing(null);
                openAssignModal(target);
              }}
            >
              Assign Teachers
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                const target = viewing;
                setViewing(null);
                openEdit(target);
              }}
            >
              Edit
            </Button>
            <Button onClick={() => setViewing(null)}>Close</Button>
          </>
        }
      >
        {viewing && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone="navy">{viewing.code}</Badge>
              <Badge>{viewing.subjectType || 'both'}</Badge>
              <Badge>{viewing.status}</Badge>
            </div>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Department</dt>
                <dd className="font-medium text-slate-900">
                  {viewing.department
                    ? `${viewing.department.code} — ${viewing.department.name}`
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Semester</dt>
                <dd className="font-medium text-slate-900">
                  {viewing.semester?.name || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Credit</dt>
                <dd className="font-medium text-slate-900">{viewing.credit}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Marks Distribution</dt>
                <dd className="font-medium text-slate-900">
                  Theory: {viewing.theoryMarks} · Practical:{' '}
                  {viewing.practicalMarks} (Total: {viewing.totalMarks})
                </dd>
              </div>
            </dl>
            <div>
              <p className="text-xs font-medium text-slate-500">
                Assigned Teachers
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {viewing.assignedTeachers?.length > 0 ? (
                  viewing.assignedTeachers.map((t) => (
                    <Badge key={t._id} tone="navy">
                      {t.name} ({t.teacherId})
                    </Badge>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">
                    No teachers assigned yet.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Assign Teachers Modal */}
      <Modal
        open={Boolean(assignTarget)}
        onClose={savingAssignments ? undefined : () => setAssignTarget(null)}
        title="Assign Teachers"
        subtitle={
          assignTarget
            ? `${assignTarget.code} — ${assignTarget.name} (${assignTarget.department?.code || ''})`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setAssignTarget(null)}
              disabled={savingAssignments}
            >
              Cancel
            </Button>
            <Button
              loading={savingAssignments}
              onClick={handleSaveAssignments}
            >
              Save Assignments ({selectedTeacherIds.length})
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600">
              Select teachers to assign to this subject
            </span>
            <button
              type="button"
              onClick={() => setShowAllTeachersInModal((prev) => !prev)}
              className="font-medium text-admin-secondary hover:underline"
            >
              {showAllTeachersInModal
                ? 'Show department teachers only'
                : 'Show teachers from all departments'}
            </button>
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            {modalTeachers.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No active teachers found in this department. Toggle above to
                view teachers from all departments or add teachers first.
              </p>
            ) : (
              modalTeachers.map((teacher) => {
                const id = String(teacher._id);
                const checked = selectedTeacherIds.includes(id);
                return (
                  <label
                    key={id}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm transition ${
                      checked
                        ? 'border-admin bg-admin-soft text-admin'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedTeacherIds((prev) =>
                            prev.includes(id)
                              ? prev.filter((item) => item !== id)
                              : [...prev, id]
                          )
                        }
                        className="h-4 w-4 rounded border-slate-300 text-admin focus:ring-admin"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{teacher.name}</p>
                        <p className="truncate text-xs opacity-80">
                          {teacher.designation} · {teacher.department?.code || '—'}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium opacity-75">
                      {teacher.teacherId}
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleConfirmStatus}
        loading={togglingStatus}
        variant={statusTarget?.status === 'active' ? 'danger' : 'primary'}
        title={
          statusTarget?.status === 'active'
            ? 'Deactivate Subject'
            : 'Activate Subject'
        }
        confirmLabel={
          statusTarget?.status === 'active' ? 'Deactivate' : 'Activate'
        }
        message={
          statusTarget?.status === 'active'
            ? `Deactivate "${statusTarget?.code} — ${statusTarget?.name}"?`
            : `Activate "${statusTarget?.code} — ${statusTarget?.name}"?`
        }
      />
    </div>
  );
}
