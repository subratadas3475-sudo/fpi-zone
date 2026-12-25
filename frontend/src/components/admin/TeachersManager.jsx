'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchApi } from '@/lib/api';
import PhotoUploadField from '@/components/admin/PhotoUploadField';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  Modal,
  Pagination,
  useToast,
} from '@/components/ui';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d][\d\s\-()]{6,20}$/;

const EMPTY_FORM = {
  name: '',
  teacherId: '',
  email: '',
  password: '',
  departmentId: '',
  designation: '',
  assignedSubjects: [],
  phone: '',
  photo: '',
};

const DESIGNATION_SUGGESTIONS = [
  'Principal',
  'Vice Principal',
  'Chief Instructor',
  'Senior Instructor',
  'Instructor',
  'Junior Instructor',
  'Workshop Super',
];

function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function inputClass(hasError) {
  return `mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:ring-2 ${
    hasError
      ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
      : 'border-slate-300 focus:border-admin focus:ring-admin/20'
  }`;
}

export default function TeachersManager() {
  const toast = useToast();

  // Reference dropdown options
  const [departments, setDepartments] = useState([]);
  const [subjects, setSubjects] = useState([]);

  // List state
  const [teachers, setTeachers] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');

  // Search & filter state
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showAllSubjects, setShowAllSubjects] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // View Details Modal
  const [viewingTeacher, setViewingTeacher] = useState(null);

  // Activate / Deactivate Confirm Dialog
  const [statusTarget, setStatusTarget] = useState(null);
  const [togglingStatus, setTogglingStatus] = useState(false);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Load real departments & subjects
  useEffect(() => {
    let active = true;
    fetchApi('/admin/options', { cache: 'no-store' })
      .then((data) => {
        if (!active) return;
        setDepartments(data?.departments || []);
        setSubjects(data?.subjects || []);
      })
      .catch(() => {
        if (!active) return;
        toast.error('Failed to load departments and subjects.');
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const loadTeachers = useCallback(async () => {
    setLoading(true);
    setListError('');

    const params = new URLSearchParams({
      page: String(page),
      limit: '10',
    });
    if (search) params.set('search', search);
    if (departmentFilter) params.set('departmentId', departmentFilter);
    if (statusFilter) params.set('status', statusFilter);

    try {
      const data = await fetchApi(`/admin/teachers?${params.toString()}`, {
        cache: 'no-store',
      });
      setTeachers(data?.teachers || []);
      setPagination(
        data?.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 }
      );
    } catch (err) {
      setListError(err?.message || 'Failed to load teachers.');
    } finally {
      setLoading(false);
    }
  }, [page, search, departmentFilter, statusFilter]);

  useEffect(() => {
    loadTeachers();
  }, [loadTeachers]);

  const visibleSubjects = useMemo(() => {
    if (showAllSubjects || !form.departmentId) return subjects;
    return subjects.filter(
      (subj) =>
        String(subj.departmentId) === String(form.departmentId) ||
        form.assignedSubjects.includes(String(subj._id))
    );
  }, [subjects, form.departmentId, form.assignedSubjects, showAllSubjects]);

  function openCreateModal() {
    setEditingTeacher(null);
    setForm(EMPTY_FORM);
    setShowAllSubjects(false);
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
  }

  function openEditModal(teacher) {
    setEditingTeacher(teacher);
    setForm({
      name: teacher.name || '',
      teacherId: teacher.teacherId || '',
      email: teacher.email || '',
      password: '',
      departmentId: teacher.departmentId || teacher.department?._id || '',
      designation: teacher.designation || '',
      assignedSubjects: Array.isArray(teacher.assignedSubjects)
        ? teacher.assignedSubjects.map(String)
        : [],
      phone: teacher.phone || '',
      photo: teacher.photo || '',
    });
    setShowAllSubjects(false);
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
  }

  function handleFieldChange(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (formError) setFormError('');
  }

  function toggleSubject(subjectId) {
    const id = String(subjectId);
    setForm((prev) => {
      const exists = prev.assignedSubjects.includes(id);
      return {
        ...prev,
        assignedSubjects: exists
          ? prev.assignedSubjects.filter((item) => item !== id)
          : [...prev.assignedSubjects, id],
      };
    });
    if (fieldErrors.assignedSubjects) {
      setFieldErrors((prev) => ({ ...prev, assignedSubjects: '' }));
    }
  }

  function validateForm() {
    const errors = {};
    const isEdit = Boolean(editingTeacher);

    if (form.name.trim().length < 2) {
      errors.name = 'Full name must be at least 2 characters.';
    }
    if (form.teacherId.trim().length < 2) {
      errors.teacherId = 'Teacher ID is required.';
    }
    if (!EMAIL_REGEX.test(form.email.trim().toLowerCase())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!isEdit && form.password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    } else if (isEdit && form.password && form.password.length < 8) {
      errors.password = 'New password must be at least 8 characters.';
    }
    if (!form.departmentId) {
      errors.departmentId = 'Please select a department.';
    }
    if (form.designation.trim().length < 2) {
      errors.designation = 'Designation is required.';
    }
    if (!PHONE_REGEX.test(form.phone.trim())) {
      errors.phone = 'Please enter a valid phone number.';
    }

    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Please correct the highlighted fields below.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    setFieldErrors({});

    const payload = {
      name: form.name.trim(),
      teacherId: form.teacherId.trim().toUpperCase(),
      email: form.email.trim().toLowerCase(),
      departmentId: form.departmentId,
      designation: form.designation.trim(),
      assignedSubjects: form.assignedSubjects,
      phone: form.phone.trim(),
      photo: form.photo || null,
    };

    if (!editingTeacher || form.password) {
      payload.password = form.password;
    }

    try {
      if (editingTeacher) {
        const res = await fetchApi(`/admin/teachers/${editingTeacher._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success(res?.message || 'Teacher updated successfully.');
      } else {
        const res = await fetchApi('/admin/teachers', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(
          res?.message ||
            'Teacher account created. They can now log in immediately.'
        );
      }

      setFormOpen(false);
      await loadTeachers();
    } catch (err) {
      if (Array.isArray(err?.details) && err.details.length > 0) {
        const mapped = {};
        for (const item of err.details) {
          if (item?.field && item?.message) {
            mapped[item.field] = item.message;
          }
        }
        setFieldErrors(mapped);
      }
      const message = err?.message || 'Failed to save teacher record.';
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmStatusChange() {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'active' ? 'inactive' : 'active';
    setTogglingStatus(true);

    try {
      const res = await fetchApi(`/admin/teachers/${statusTarget._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(
        res?.message ||
          `Teacher ${nextStatus === 'active' ? 'activated' : 'deactivated'} successfully.`
      );
      setStatusTarget(null);
      await loadTeachers();
    } catch (err) {
      toast.error(err?.message || 'Failed to update teacher status.');
    } finally {
      setTogglingStatus(false);
    }
  }

  function resetFilters() {
    setSearchInput('');
    setSearch('');
    setDepartmentFilter('');
    setStatusFilter('');
    setPage(1);
  }

  const hasFilters = Boolean(search || departmentFilter || statusFilter);

  const columns = [
    {
      key: 'name',
      label: 'Teacher',
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar src={row.photo} name={row.name} size="md" />
          <div>
            <p className="font-semibold text-slate-900">{row.name}</p>
            <p className="text-xs text-slate-500">
              {row.teacherId} · {row.email}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'designation',
      label: 'Designation & Dept',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">{row.designation}</p>
          <p className="text-xs text-slate-500">
            {row.department?.code || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'subjects',
      label: 'Assigned Subjects',
      render: (row) =>
        row.subjects?.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {row.subjects.slice(0, 2).map((subj) => (
              <Badge key={subj._id} tone="navy">
                {subj.code}
              </Badge>
            ))}
            {row.subjects.length > 2 && (
              <Badge tone="slate">+{row.subjects.length - 2}</Badge>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-400">None assigned</span>
        ),
    },
    {
      key: 'phone',
      label: 'Phone',
      render: (row) => <span className="text-xs">{row.phone}</span>,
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
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setViewingTeacher(row)}
          >
            View
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => openEditModal(row)}
          >
            Edit
          </Button>
          <Button
            variant={row.status === 'active' ? 'danger' : 'secondary'}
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
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Teacher Management
            </h1>
            <Badge tone="navy">{pagination.total} total</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Create, update, and manage faculty accounts. Created teachers can
            log in immediately with their assigned email and password.
          </p>
        </div>

        <Button onClick={openCreateModal}>+ Add Teacher</Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search name, ID, email, designation..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-admin focus:ring-2 focus:ring-admin/20 xl:col-span-2"
          />

          <select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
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

      {/* Table */}
      <Card>
        <DataTable
          columns={columns}
          rows={teachers}
          loading={loading}
          emptyTitle={
            hasFilters ? 'No matching teachers found' : 'No teachers added yet'
          }
          emptyDescription={
            hasFilters
              ? 'Try clearing or adjusting your search and filter options.'
              : 'Click "+ Add Teacher" to register the first faculty account.'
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

      {/* Create / Edit Teacher Modal */}
      <Modal
        open={formOpen}
        onClose={submitting ? undefined : () => setFormOpen(false)}
        size="lg"
        title={editingTeacher ? 'Edit Teacher' : 'Add New Teacher'}
        subtitle={
          editingTeacher
            ? `Editing ${editingTeacher.teacherId}. Leave password blank to keep the current password.`
            : 'All credentials are stored securely with bcrypt hashing.'
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setFormOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="teacher-form"
              loading={submitting}
            >
              {editingTeacher ? 'Save Changes' : 'Create Teacher'}
            </Button>
          </>
        }
      >
        <form
          id="teacher-form"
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
                Full Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                placeholder="e.g. Engr. Mahmudul Hasan"
                className={inputClass(fieldErrors.name)}
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Teacher ID *
              </label>
              <input
                type="text"
                value={form.teacherId}
                onChange={(e) => handleFieldChange('teacherId', e.target.value)}
                placeholder="e.g. FPI-TCH-101"
                className={inputClass(fieldErrors.teacherId)}
              />
              {fieldErrors.teacherId && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.teacherId}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Email Address *
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                placeholder="teacher@fenipoly.edu.bd"
                className={inputClass(fieldErrors.email)}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                {editingTeacher ? 'New Password (optional)' : 'Password *'}
              </label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => handleFieldChange('password', e.target.value)}
                placeholder={
                  editingTeacher
                    ? 'Leave blank to keep existing'
                    : 'Minimum 8 characters'
                }
                className={inputClass(fieldErrors.password)}
              />
              {fieldErrors.password && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Department *
              </label>
              <select
                value={form.departmentId}
                onChange={(e) =>
                  handleFieldChange('departmentId', e.target.value)
                }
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
                Designation *
              </label>
              <input
                type="text"
                list="fpi-designations"
                value={form.designation}
                onChange={(e) =>
                  handleFieldChange('designation', e.target.value)
                }
                placeholder="e.g. Instructor"
                className={inputClass(fieldErrors.designation)}
              />
              <datalist id="fpi-designations">
                {DESIGNATION_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
              {fieldErrors.designation && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.designation}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Phone *
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => handleFieldChange('phone', e.target.value)}
                placeholder="+88017XXXXXXXX"
                className={inputClass(fieldErrors.phone)}
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.phone}</p>
              )}
            </div>
          </div>

          {/* Assigned Subjects Multi-Select */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-medium text-slate-700">
                Assigned Subjects{' '}
                <span className="text-slate-400">
                  ({form.assignedSubjects.length} selected)
                </span>
              </label>
              {form.departmentId && (
                <button
                  type="button"
                  onClick={() => setShowAllSubjects((prev) => !prev)}
                  className="text-xs font-medium text-admin-secondary hover:underline"
                >
                  {showAllSubjects
                    ? 'Filter by selected department'
                    : 'Show all subjects'}
                </button>
              )}
            </div>

            <div className="mt-1.5 max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              {visibleSubjects.length === 0 ? (
                <p className="py-3 text-center text-xs text-slate-500">
                  No subjects available for this department yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {visibleSubjects.map((subj) => {
                    const checked = form.assignedSubjects.includes(
                      String(subj._id)
                    );
                    return (
                      <label
                        key={subj._id}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition ${
                          checked
                            ? 'border-admin bg-admin-soft text-admin'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSubject(subj._id)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-admin focus:ring-admin"
                        />
                        <span className="min-w-0 truncate">
                          <span className="font-semibold">{subj.code}</span> —{' '}
                          {subj.name}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            {fieldErrors.assignedSubjects && (
              <p className="mt-1 text-xs text-red-600">
                {fieldErrors.assignedSubjects}
              </p>
            )}
          </div>

          <PhotoUploadField
            value={form.photo}
            displayName={form.name}
            error={fieldErrors.photo}
            onChange={(value, err) => {
              handleFieldChange('photo', value);
              if (err) {
                setFieldErrors((prev) => ({ ...prev, photo: err }));
              }
            }}
          />
        </form>
      </Modal>

      {/* View Teacher Details Modal */}
      <Modal
        open={Boolean(viewingTeacher)}
        onClose={() => setViewingTeacher(null)}
        size="md"
        title="Teacher Details"
        subtitle={viewingTeacher?.teacherId}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                const target = viewingTeacher;
                setViewingTeacher(null);
                openEditModal(target);
              }}
            >
              Edit Teacher
            </Button>
            <Button onClick={() => setViewingTeacher(null)}>Close</Button>
          </>
        }
      >
        {viewingTeacher && (
          <div className="space-y-5">
            <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
              <Avatar
                src={viewingTeacher.photo}
                name={viewingTeacher.name}
                size="xl"
              />
              <div className="min-w-0">
                <h3 className="truncate text-lg font-bold text-slate-900">
                  {viewingTeacher.name}
                </h3>
                <p className="truncate text-sm text-slate-600">
                  {viewingTeacher.designation}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge>{viewingTeacher.status}</Badge>
                  <Badge tone="navy">{viewingTeacher.teacherId}</Badge>
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">Email</dt>
                <dd className="truncate font-medium text-slate-900">
                  {viewingTeacher.email}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Phone</dt>
                <dd className="font-medium text-slate-900">
                  {viewingTeacher.phone}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Department</dt>
                <dd className="font-medium text-slate-900">
                  {viewingTeacher.department
                    ? `${viewingTeacher.department.code} — ${viewingTeacher.department.name}`
                    : '—'}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Assigned Subjects</dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                  {viewingTeacher.subjects?.length > 0 ? (
                    viewingTeacher.subjects.map((subj) => (
                      <Badge key={subj._id} tone="navy">
                        {subj.code} — {subj.name}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400">
                      No subjects assigned yet.
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Last Login</dt>
                <dd className="font-medium text-slate-900">
                  {formatDateTime(viewingTeacher.account?.lastLoginAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Created At</dt>
                <dd className="font-medium text-slate-900">
                  {formatDateTime(viewingTeacher.createdAt)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>

      {/* Activate / Deactivate Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleConfirmStatusChange}
        loading={togglingStatus}
        variant={statusTarget?.status === 'active' ? 'danger' : 'primary'}
        title={
          statusTarget?.status === 'active'
            ? 'Deactivate Teacher Account'
            : 'Activate Teacher Account'
        }
        confirmLabel={
          statusTarget?.status === 'active' ? 'Deactivate' : 'Activate'
        }
        message={
          statusTarget?.status === 'active'
            ? `Are you sure you want to deactivate ${statusTarget?.name}? They will immediately be unable to log in until reactivated.`
            : `Are you sure you want to activate ${statusTarget?.name}? They will regain access to the teacher portal.`
        }
      />
    </div>
  );
}
