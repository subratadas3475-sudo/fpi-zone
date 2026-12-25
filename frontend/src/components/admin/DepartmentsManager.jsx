'use client';

import { useCallback, useEffect, useState } from 'react';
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
  shortName: '',
  description: '',
  status: 'active',
};

function inputClass(hasError) {
  return `mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:ring-2 ${
    hasError
      ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
      : 'border-slate-300 focus:border-admin focus:ring-admin/20'
  }`;
}

export default function DepartmentsManager() {
  const toast = useToast();

  const [departments, setDepartments] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [viewing, setViewing] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [togglingStatus, setTogglingStatus] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    setListError('');

    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (search) params.set('search', search);
    if (statusFilter) params.set('status', statusFilter);

    try {
      const data = await fetchApi(`/admin/departments?${params.toString()}`, {
        cache: 'no-store',
      });
      setDepartments(data?.departments || []);
      setPagination(
        data?.pagination || { total: 0, page: 1, limit: 20, totalPages: 1 }
      );
    } catch (err) {
      setListError(err?.message || 'Failed to load departments.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(dept) {
    setEditing(dept);
    setForm({
      name: dept.name || '',
      code: dept.code || '',
      shortName: dept.shortName || '',
      description: dept.description || '',
      status: dept.status || 'active',
    });
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
  }

  function handleChange(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    if (formError) setFormError('');
  }

  function validate() {
    const errors = {};
    if (form.name.trim().length < 2) {
      errors.name = 'Department name must be at least 2 characters.';
    }
    if (form.code.trim().length < 2 || form.code.trim().length > 20) {
      errors.code = 'Department code must be 2–20 characters.';
    }
    if (!['active', 'inactive'].includes(form.status)) {
      errors.status = 'Select a valid status.';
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
      shortName: form.shortName.trim() || null,
      description: form.description.trim() || null,
      status: form.status,
    };

    try {
      if (editing) {
        const res = await fetchApi(`/admin/departments/${editing._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success(res?.message || 'Department updated successfully.');
      } else {
        const res = await fetchApi('/admin/departments', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(res?.message || 'Department created successfully.');
      }
      setFormOpen(false);
      await loadDepartments();
    } catch (err) {
      if (Array.isArray(err?.details) && err.details.length > 0) {
        const mapped = {};
        for (const item of err.details) {
          if (item?.field && item?.message) mapped[item.field] = item.message;
        }
        setFieldErrors(mapped);
      }
      const message = err?.message || 'Failed to save department.';
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmStatus() {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'active' ? 'inactive' : 'active';
    setTogglingStatus(true);
    try {
      const res = await fetchApi(
        `/admin/departments/${statusTarget._id}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      toast.success(
        res?.message ||
          `Department ${nextStatus === 'active' ? 'activated' : 'deactivated'}.`
      );
      setStatusTarget(null);
      await loadDepartments();
    } catch (err) {
      toast.error(err?.message || 'Failed to update department status.');
    } finally {
      setTogglingStatus(false);
    }
  }

  const columns = [
    {
      key: 'code',
      label: 'Code',
      render: (row) => <Badge tone="navy">{row.code}</Badge>,
    },
    {
      key: 'name',
      label: 'Department Name',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          {row.shortName && (
            <p className="text-xs text-slate-500">{row.shortName}</p>
          )}
        </div>
      ),
    },
    {
      key: 'counts',
      label: 'Usage',
      render: (row) => (
        <div className="flex flex-wrap gap-2 text-xs text-slate-600">
          <span>{row.studentCount || 0} students</span>
          <span>·</span>
          <span>{row.teacherCount || 0} teachers</span>
          <span>·</span>
          <span>{row.subjectCount || 0} subjects</span>
        </div>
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
          <Button variant="outline" size="sm" onClick={() => openEdit(row)}>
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Department Management
            </h1>
            <Badge tone="navy">{pagination.total} total</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Create, update, and manage academic departments across the
            institute.
          </p>
        </div>
        <Button onClick={openCreate}>+ Add Department</Button>
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search department name or code..."
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-admin focus:ring-2 focus:ring-admin/20"
          />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20 sm:w-44"
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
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
          rows={departments}
          loading={loading}
          emptyTitle="No departments found"
          emptyDescription="Add a department or adjust your search filter."
        />
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pagination.limit}
          onPageChange={setPage}
        />
      </Card>

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={submitting ? undefined : () => setFormOpen(false)}
        title={editing ? 'Edit Department' : 'Add Department'}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setFormOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" form="department-form" loading={submitting}>
              {editing ? 'Save Changes' : 'Create Department'}
            </Button>
          </>
        }
      >
        <form id="department-form" onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Department Name *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="e.g. Computer Science & Technology"
              className={inputClass(fieldErrors.name)}
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Department Code *
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => handleChange('code', e.target.value)}
                placeholder="e.g. CST"
                className={inputClass(fieldErrors.code)}
              />
              {fieldErrors.code && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.code}</p>
              )}
            </div>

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
              {fieldErrors.status && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.status}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Short Name <span className="text-slate-400">(optional)</span>
            </label>
            <input
              type="text"
              value={form.shortName}
              onChange={(e) => handleChange('shortName', e.target.value)}
              placeholder="e.g. Computer"
              className={inputClass(fieldErrors.shortName)}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Description <span className="text-slate-400">(optional)</span>
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => handleChange('description', e.target.value)}
              placeholder="Brief department overview"
              className={inputClass(fieldErrors.description)}
            />
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.name || 'Department Details'}
        subtitle={viewing ? `Code: ${viewing.code}` : undefined}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                const target = viewing;
                setViewing(null);
                openEdit(target);
              }}
            >
              Edit Department
            </Button>
            <Button onClick={() => setViewing(null)}>Close</Button>
          </>
        }
      >
        {viewing && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone="navy">{viewing.code}</Badge>
              <Badge>{viewing.status}</Badge>
            </div>
            {viewing.description && (
              <p className="text-sm text-slate-600">{viewing.description}</p>
            )}
            <dl className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Students</dt>
                <dd className="mt-1 text-xl font-bold text-admin">
                  {viewing.studentCount || 0}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Teachers</dt>
                <dd className="mt-1 text-xl font-bold text-admin">
                  {viewing.teacherCount || 0}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Subjects</dt>
                <dd className="mt-1 text-xl font-bold text-admin">
                  {viewing.subjectCount || 0}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleConfirmStatus}
        loading={togglingStatus}
        variant={statusTarget?.status === 'active' ? 'danger' : 'primary'}
        title={
          statusTarget?.status === 'active'
            ? 'Deactivate Department'
            : 'Activate Department'
        }
        confirmLabel={
          statusTarget?.status === 'active' ? 'Deactivate' : 'Activate'
        }
        message={
          statusTarget?.status === 'active'
            ? `Deactivate "${statusTarget?.name}" (${statusTarget?.code})? It will no longer appear in active dropdowns.`
            : `Activate "${statusTarget?.name}" (${statusTarget?.code})?`
        }
      />
    </div>
  );
}
