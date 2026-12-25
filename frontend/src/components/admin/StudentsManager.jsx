'use client';

import { useCallback, useEffect, useState } from 'react';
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
const SESSION_REGEX = /^\d{4}-\d{2,4}$/;

const EMPTY_FORM = {
  name: '',
  studentId: '',
  roll: '',
  registrationNumber: '',
  email: '',
  password: '',
  departmentId: '',
  semesterId: '',
  session: '',
  phone: '',
  photo: '',
};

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

export default function StudentsManager() {
  const toast = useToast();

  // Reference dropdown options
  const [departments, setDepartments] = useState([]);
  const [semesters, setSemesters] = useState([]);

  // List state
  const [students, setStudents] = useState([]);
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
  const [semesterFilter, setSemesterFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // View Details Modal
  const [viewingStudent, setViewingStudent] = useState(null);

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

  // Load real academic reference options
  useEffect(() => {
    let active = true;
    fetchApi('/admin/options', { cache: 'no-store' })
      .then((data) => {
        if (!active) return;
        setDepartments(data?.departments || []);
        setSemesters(data?.semesters || []);
      })
      .catch(() => {
        if (!active) return;
        toast.error('Failed to load departments and semesters.');
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setListError('');

    const params = new URLSearchParams({
      page: String(page),
      limit: '10',
    });
    if (search) params.set('search', search);
    if (departmentFilter) params.set('departmentId', departmentFilter);
    if (semesterFilter) params.set('semesterId', semesterFilter);
    if (statusFilter) params.set('status', statusFilter);

    try {
      const data = await fetchApi(`/admin/students?${params.toString()}`, {
        cache: 'no-store',
      });
      setStudents(data?.students || []);
      setPagination(
        data?.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 }
      );
    } catch (err) {
      setListError(err?.message || 'Failed to load students.');
    } finally {
      setLoading(false);
    }
  }, [page, search, departmentFilter, semesterFilter, statusFilter]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  function openCreateModal() {
    setEditingStudent(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
  }

  function openEditModal(student) {
    setEditingStudent(student);
    setForm({
      name: student.name || '',
      studentId: student.studentId || '',
      roll: student.roll || '',
      registrationNumber: student.registrationNumber || '',
      email: student.email || '',
      password: '',
      departmentId: student.departmentId || student.department?._id || '',
      semesterId: student.semesterId || student.semester?._id || '',
      session: student.session || '',
      phone: student.phone || '',
      photo: student.photo || '',
    });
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

  function validateForm() {
    const errors = {};
    const isEdit = Boolean(editingStudent);

    if (form.name.trim().length < 2) {
      errors.name = 'Full name must be at least 2 characters.';
    }
    if (form.studentId.trim().length < 2) {
      errors.studentId = 'Student ID is required.';
    }
    if (!form.roll.trim()) {
      errors.roll = 'Roll number is required.';
    }
    if (!form.registrationNumber.trim()) {
      errors.registrationNumber = 'Registration number is required.';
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
    if (!form.semesterId) {
      errors.semesterId = 'Please select a semester.';
    }
    if (!SESSION_REGEX.test(form.session.trim())) {
      errors.session = 'Use format YYYY-YY (e.g. 2022-23).';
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
      studentId: form.studentId.trim().toUpperCase(),
      roll: form.roll.trim(),
      registrationNumber: form.registrationNumber.trim(),
      email: form.email.trim().toLowerCase(),
      departmentId: form.departmentId,
      semesterId: form.semesterId,
      session: form.session.trim(),
      phone: form.phone.trim(),
      photo: form.photo || null,
    };

    if (!editingStudent || form.password) {
      payload.password = form.password;
    }

    try {
      if (editingStudent) {
        const res = await fetchApi(`/admin/students/${editingStudent._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success(res?.message || 'Student updated successfully.');
      } else {
        const res = await fetchApi('/admin/students', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(
          res?.message ||
            'Student account created. They can now log in immediately.'
        );
      }

      setFormOpen(false);
      await loadStudents();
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
      const message = err?.message || 'Failed to save student record.';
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
      const res = await fetchApi(`/admin/students/${statusTarget._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(
        res?.message ||
          `Student ${nextStatus === 'active' ? 'activated' : 'deactivated'} successfully.`
      );
      setStatusTarget(null);
      await loadStudents();
    } catch (err) {
      toast.error(err?.message || 'Failed to update student status.');
    } finally {
      setTogglingStatus(false);
    }
  }

  function resetFilters() {
    setSearchInput('');
    setSearch('');
    setDepartmentFilter('');
    setSemesterFilter('');
    setStatusFilter('');
    setPage(1);
  }

  const hasFilters = Boolean(
    search || departmentFilter || semesterFilter || statusFilter
  );

  const columns = [
    {
      key: 'name',
      label: 'Student',
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar src={row.photo} name={row.name} size="md" />
          <div>
            <p className="font-semibold text-slate-900">{row.name}</p>
            <p className="text-xs text-slate-500">
              {row.studentId} · {row.email}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'roll',
      label: 'Roll / Reg.',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">Roll: {row.roll}</p>
          <p className="text-xs text-slate-500">Reg: {row.registrationNumber}</p>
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
          <p className="text-xs text-slate-500">
            {row.semester?.name || '—'} · {row.session}
          </p>
        </div>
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
            onClick={() => setViewingStudent(row)}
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
              Student Management
            </h1>
            <Badge tone="navy">{pagination.total} total</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Create, update, and manage student accounts. Created students can
            log in immediately with their assigned email and password.
          </p>
        </div>

        <Button onClick={openCreateModal}>+ Add Student</Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search name, ID, roll, reg, email..."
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

          <select
            value={semesterFilter}
            onChange={(e) => {
              setSemesterFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20"
          >
            <option value="">All Semesters</option>
            {semesters.map((sem) => (
              <option key={sem._id} value={sem._id}>
                {sem.name}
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
          rows={students}
          loading={loading}
          emptyTitle={
            hasFilters ? 'No matching students found' : 'No students added yet'
          }
          emptyDescription={
            hasFilters
              ? 'Try clearing or adjusting your search and filter options.'
              : 'Click "+ Add Student" to register the first student account.'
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

      {/* Create / Edit Student Modal */}
      <Modal
        open={formOpen}
        onClose={submitting ? undefined : () => setFormOpen(false)}
        size="lg"
        title={editingStudent ? 'Edit Student' : 'Add New Student'}
        subtitle={
          editingStudent
            ? `Editing ${editingStudent.studentId}. Leave password blank to keep the current password.`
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
              form="student-form"
              loading={submitting}
            >
              {editingStudent ? 'Save Changes' : 'Create Student'}
            </Button>
          </>
        }
      >
        <form
          id="student-form"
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
                placeholder="e.g. MD. Rafiqul Islam"
                className={inputClass(fieldErrors.name)}
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Student ID *
              </label>
              <input
                type="text"
                value={form.studentId}
                onChange={(e) => handleFieldChange('studentId', e.target.value)}
                placeholder="e.g. FPI-CST-2201"
                className={inputClass(fieldErrors.studentId)}
              />
              {fieldErrors.studentId && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.studentId}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Roll Number *
              </label>
              <input
                type="text"
                value={form.roll}
                onChange={(e) => handleFieldChange('roll', e.target.value)}
                placeholder="e.g. 654321"
                className={inputClass(fieldErrors.roll)}
              />
              {fieldErrors.roll && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.roll}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Registration Number *
              </label>
              <input
                type="text"
                value={form.registrationNumber}
                onChange={(e) =>
                  handleFieldChange('registrationNumber', e.target.value)
                }
                placeholder="e.g. 1502145678"
                className={inputClass(fieldErrors.registrationNumber)}
              />
              {fieldErrors.registrationNumber && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.registrationNumber}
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
                placeholder="student@fenipoly.edu.bd"
                className={inputClass(fieldErrors.email)}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                {editingStudent ? 'New Password (optional)' : 'Password *'}
              </label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => handleFieldChange('password', e.target.value)}
                placeholder={
                  editingStudent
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
                Semester *
              </label>
              <select
                value={form.semesterId}
                onChange={(e) => handleFieldChange('semesterId', e.target.value)}
                className={inputClass(fieldErrors.semesterId)}
              >
                <option value="">Select semester</option>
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
                Session *
              </label>
              <input
                type="text"
                value={form.session}
                onChange={(e) => handleFieldChange('session', e.target.value)}
                placeholder="e.g. 2022-23"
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

      {/* View Student Details Modal */}
      <Modal
        open={Boolean(viewingStudent)}
        onClose={() => setViewingStudent(null)}
        size="md"
        title="Student Details"
        subtitle={viewingStudent?.studentId}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                const target = viewingStudent;
                setViewingStudent(null);
                openEditModal(target);
              }}
            >
              Edit Student
            </Button>
            <Button onClick={() => setViewingStudent(null)}>Close</Button>
          </>
        }
      >
        {viewingStudent && (
          <div className="space-y-5">
            <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
              <Avatar
                src={viewingStudent.photo}
                name={viewingStudent.name}
                size="xl"
              />
              <div className="min-w-0">
                <h3 className="truncate text-lg font-bold text-slate-900">
                  {viewingStudent.name}
                </h3>
                <p className="truncate text-sm text-slate-600">
                  {viewingStudent.email}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge>{viewingStudent.status}</Badge>
                  <Badge tone="navy">{viewingStudent.studentId}</Badge>
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">Roll Number</dt>
                <dd className="font-medium text-slate-900">
                  {viewingStudent.roll}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Registration Number</dt>
                <dd className="font-medium text-slate-900">
                  {viewingStudent.registrationNumber}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Department</dt>
                <dd className="font-medium text-slate-900">
                  {viewingStudent.department
                    ? `${viewingStudent.department.code} — ${viewingStudent.department.name}`
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Semester</dt>
                <dd className="font-medium text-slate-900">
                  {viewingStudent.semester?.name || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Session</dt>
                <dd className="font-medium text-slate-900">
                  {viewingStudent.session}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Phone</dt>
                <dd className="font-medium text-slate-900">
                  {viewingStudent.phone}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Last Login</dt>
                <dd className="font-medium text-slate-900">
                  {formatDateTime(viewingStudent.account?.lastLoginAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Created At</dt>
                <dd className="font-medium text-slate-900">
                  {formatDateTime(viewingStudent.createdAt)}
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
            ? 'Deactivate Student Account'
            : 'Activate Student Account'
        }
        confirmLabel={
          statusTarget?.status === 'active' ? 'Deactivate' : 'Activate'
        }
        message={
          statusTarget?.status === 'active'
            ? `Are you sure you want to deactivate ${statusTarget?.name}? They will immediately be unable to log in until reactivated.`
            : `Are you sure you want to activate ${statusTarget?.name}? They will regain access to the student portal.`
        }
      />
    </div>
  );
}
