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
  useToast,
} from '@/components/ui';

const EMPTY_FORM = {
  name: '',
  number: '',
  status: 'active',
};

function inputClass(hasError) {
  return `mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:ring-2 ${
    hasError
      ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
      : 'border-slate-300 focus:border-admin focus:ring-admin/20'
  }`;
}

export default function SemestersManager() {
  const toast = useToast();

  const [semesters, setSemesters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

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
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadSemesters = useCallback(async () => {
    setLoading(true);
    setListError('');
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (statusFilter) params.set('status', statusFilter);

    try {
      const data = await fetchApi(`/admin/semesters?${params.toString()}`, {
        cache: 'no-store',
      });
      setSemesters(data?.semesters || []);
    } catch (err) {
      setListError(err?.message || 'Failed to load semesters.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadSemesters();
  }, [loadSemesters]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(sem) {
    setEditing(sem);
    setForm({
      name: sem.name || '',
      number: String(sem.number ?? ''),
      status: sem.status || 'active',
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
    const num = Number(form.number);
    if (form.name.trim().length < 2) {
      errors.name = 'Semester name must be at least 2 characters.';
    }
    if (!Number.isInteger(num) || num < 1 || num > 8) {
      errors.number = 'Semester number must be an integer between 1 and 8.';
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
      number: Number(form.number),
      status: form.status,
    };

    try {
      if (editing) {
        const res = await fetchApi(`/admin/semesters/${editing._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success(res?.message || 'Semester updated successfully.');
      } else {
        const res = await fetchApi('/admin/semesters', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(res?.message || 'Semester created successfully.');
      }
      setFormOpen(false);
      await loadSemesters();
    } catch (err) {
      if (Array.isArray(err?.details) && err.details.length > 0) {
        const mapped = {};
        for (const item of err.details) {
          if (item?.field && item?.message) mapped[item.field] = item.message;
        }
        setFieldErrors(mapped);
      }
      const message = err?.message || 'Failed to save semester.';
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
        `/admin/semesters/${statusTarget._id}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      toast.success(
        res?.message ||
          `Semester ${nextStatus === 'active' ? 'activated' : 'deactivated'}.`
      );
      setStatusTarget(null);
      await loadSemesters();
    } catch (err) {
      toast.error(err?.message || 'Failed to update semester status.');
    } finally {
      setTogglingStatus(false);
    }
  }

  const columns = [
    {
      key: 'number',
      label: 'Number',
      render: (row) => <Badge tone="navy">Semester {row.number}</Badge>,
    },
    {
      key: 'name',
      label: 'Semester Name',
      render: (row) => (
        <span className="font-semibold text-slate-900">{row.name}</span>
      ),
    },
    {
      key: 'counts',
      label: 'Usage',
      render: (row) => (
        <div className="flex gap-2 text-xs text-slate-600">
          <span>{row.studentCount || 0} students</span>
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
              Semester Management
            </h1>
            <Badge tone="navy">{semesters.length} total</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Configure academic semesters (1st through 8th) for Diploma in
            Engineering programs.
          </p>
        </div>
        <Button onClick={openCreate}>+ Add Semester</Button>
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search semester name or number..."
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-admin focus:ring-2 focus:ring-admin/20"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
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
          rows={semesters}
          loading={loading}
          emptyTitle="No semesters found"
          emptyDescription="Create semesters 1–8 or adjust your filters."
        />
      </Card>

      <Modal
        open={formOpen}
        onClose={submitting ? undefined : () => setFormOpen(false)}
        size="sm"
        title={editing ? 'Edit Semester' : 'Add Semester'}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setFormOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" form="semester-form" loading={submitting}>
              {editing ? 'Save Changes' : 'Create Semester'}
            </Button>
          </>
        }
      >
        <form id="semester-form" onSubmit={handleSubmit} noValidate className="space-y-4">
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
              Semester Name *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="e.g. 1st Semester"
              className={inputClass(fieldErrors.name)}
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Semester Number (1–8) *
            </label>
            <input
              type="number"
              min={1}
              max={8}
              step={1}
              value={form.number}
              onChange={(e) => handleChange('number', e.target.value)}
              placeholder="1"
              className={inputClass(fieldErrors.number)}
            />
            {fieldErrors.number && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.number}</p>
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
        </form>
      </Modal>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        size="sm"
        title={viewing?.name || 'Semester Details'}
        subtitle={viewing ? `Semester #${viewing.number}` : undefined}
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
              Edit Semester
            </Button>
            <Button onClick={() => setViewing(null)}>Close</Button>
          </>
        }
      >
        {viewing && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <Badge tone="navy">Number: {viewing.number}</Badge>
              <Badge>{viewing.status}</Badge>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Students</dt>
                <dd className="mt-1 text-xl font-bold text-admin">
                  {viewing.studentCount || 0}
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
            ? 'Deactivate Semester'
            : 'Activate Semester'
        }
        confirmLabel={
          statusTarget?.status === 'active' ? 'Deactivate' : 'Activate'
        }
        message={
          statusTarget?.status === 'active'
            ? `Deactivate "${statusTarget?.name}"? It will no longer appear in active dropdowns.`
            : `Activate "${statusTarget?.name}"?`
        }
      />
    </div>
  );
}
