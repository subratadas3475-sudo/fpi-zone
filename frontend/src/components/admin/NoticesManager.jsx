'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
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

const CATEGORIES = ['general', 'academic', 'exam', 'event', 'urgent'];
const PRIORITIES = ['low', 'normal', 'high', 'urgent'];
const AUDIENCES = [
  { value: 'all', label: 'Everyone' },
  { value: 'teacher', label: 'Teachers' },
  { value: 'student', label: 'Students' },
  { value: 'department', label: 'Specific department' },
];

const AUDIENCE_LABELS = Object.fromEntries(AUDIENCES.map((a) => [a.value, a.label]));

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
];

function toDateInputValue(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function inputClass(hasError) {
  return `mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs outline-none transition placeholder:text-slate-400 focus:ring-2 ${
    hasError
      ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
      : 'border-slate-300 focus:border-admin focus:ring-admin/20'
  }`;
}

const EMPTY_FORM = {
  title: '',
  content: '',
  category: 'general',
  priority: 'normal',
  targetAudience: 'all',
  departmentId: '',
  publishedAt: '',
  status: 'published',
  isPinned: false,
  attachments: [],
};

export default function NoticesManager() {
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [departments, setDepartments] = useState([]);
  const [notices, setNotices] = useState([]);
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
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [audienceFilter, setAudienceFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  // Delete Confirm Dialog
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    fetchApi('/admin/options', { cache: 'no-store' })
      .then((data) => {
        if (active) setDepartments(data?.departments || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadNotices = useCallback(async () => {
    setLoading(true);
    setListError('');
    const params = new URLSearchParams({ page: String(page), limit: '12' });
    if (search) params.set('search', search);
    if (categoryFilter) params.set('category', categoryFilter);
    if (priorityFilter) params.set('priority', priorityFilter);
    if (audienceFilter) params.set('targetAudience', audienceFilter);
    if (statusFilter) params.set('status', statusFilter);

    try {
      const data = await fetchApi(`/admin/notices?${params.toString()}`, {
        cache: 'no-store',
      });
      setNotices(data?.notices || []);
      setPagination(
        data?.pagination || { total: 0, page: 1, limit: 12, totalPages: 1 }
      );
    } catch (err) {
      setListError(err?.message || 'Failed to load notices.');
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter, priorityFilter, audienceFilter, statusFilter]);

  useEffect(() => {
    loadNotices();
  }, [loadNotices]);

  function openCreate() {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      publishedAt: new Date().toISOString().slice(0, 10),
    });
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(notice) {
    setEditing(notice);
    setForm({
      title: notice.title || '',
      content: notice.content || '',
      category: notice.category || 'general',
      priority: notice.priority || 'normal',
      targetAudience: notice.targetAudience || 'all',
      departmentId: notice.departmentIds?.[0] || notice.departments?.[0]?._id || '',
      publishedAt: toDateInputValue(notice.publishedAt || notice.createdAt),
      status: notice.status || 'draft',
      isPinned: Boolean(notice.isPinned),
      attachments: Array.isArray(notice.attachments) ? notice.attachments : [],
    });
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
  }

  function handleChange(name, value) {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'targetAudience' && value === 'all') {
        next.departmentId = '';
      }
      return next;
    });
    if (fieldErrors[name]) setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    if (formError) setFormError('');
  }

  async function handleFileUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';

    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error('Only PDF and image files (PNG, JPG, WEBP, GIF) are allowed.');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      toast.error('File must be under 5 MB.');
      return;
    }

    setUploadingFile(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });

      const res = await fetchApi('/admin/notices/upload', {
        method: 'POST',
        body: JSON.stringify({ name: file.name, dataUrl }),
      });

      if (res?.attachment) {
        setForm((prev) => ({
          ...prev,
          attachments: [...prev.attachments, res.attachment],
        }));
        toast.success('Attachment uploaded successfully.');
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to upload attachment.');
    } finally {
      setUploadingFile(false);
    }
  }

  function validateForm() {
    const errors = {};
    if (form.title.trim().length < 3) {
      errors.title = 'Title must be at least 3 characters.';
    }
    if (form.content.trim().length < 3) {
      errors.content = 'Description must be at least 3 characters.';
    }
    if (form.targetAudience === 'department' && !form.departmentId) {
      errors.departmentId = 'Select a department for department-specific notices.';
    }
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Please fix the highlighted fields.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    setFieldErrors({});

    const payload = {
      title: form.title.trim(),
      content: form.content.trim(),
      category: form.category,
      priority: form.priority,
      targetAudience: form.targetAudience,
      departmentId:
        form.targetAudience === 'all' ? null : form.departmentId || null,
      publishedAt: form.publishedAt
        ? `${form.publishedAt}T00:00:00.000Z`
        : null,
      status: form.status,
      isPinned: Boolean(form.isPinned),
      attachments: form.attachments,
    };

    try {
      if (editing) {
        const res = await fetchApi(`/admin/notices/${editing._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success(res?.message || 'Notice updated successfully.');
      } else {
        const res = await fetchApi('/admin/notices', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(res?.message || 'Notice created successfully.');
      }
      setFormOpen(false);
      await loadNotices();
    } catch (err) {
      if (Array.isArray(err?.details) && err.details.length > 0) {
        const mapped = {};
        for (const item of err.details) {
          if (item?.field && item?.message) mapped[item.field] = item.message;
        }
        setFieldErrors(mapped);
      }
      const message = err?.message || 'Failed to save notice.';
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTogglePublish(notice) {
    const nextStatus = notice.status === 'published' ? 'draft' : 'published';
    try {
      const res = await fetchApi(`/admin/notices/${notice._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(res?.message || 'Notice status updated.');
      await loadNotices();
    } catch (err) {
      toast.error(err?.message || 'Failed to update notice status.');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetchApi(`/admin/notices/${deleteTarget._id}`, {
        method: 'DELETE',
      });
      toast.success(res?.message || 'Notice deleted.');
      setDeleteTarget(null);
      await loadNotices();
    } catch (err) {
      toast.error(err?.message || 'Failed to delete notice.');
    } finally {
      setDeleting(false);
    }
  }

  const columns = [
    {
      key: 'title',
      label: 'Notice',
      render: (row) => (
        <div className="max-w-xs">
          <Link
            href={`/admin/notices/${row._id}`}
            className="line-clamp-1 font-semibold text-slate-900 hover:text-admin-secondary hover:underline"
          >
            {row.title}
          </Link>
          <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
            {row.attachments?.length > 0
              ? `📎 ${row.attachments.length} attachment(s) · `
              : ''}
            {formatDate(row.publishedAt || row.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category / Priority',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge>{row.category}</Badge>
          <Badge>{row.priority || 'normal'}</Badge>
        </div>
      ),
    },
    {
      key: 'audience',
      label: 'Audience',
      render: (row) => (
        <div>
          <p className="text-xs font-medium text-slate-800">
            {AUDIENCE_LABELS[row.targetAudience] || 'Everyone'}
          </p>
          {row.departments?.length > 0 && (
            <p className="text-[11px] text-slate-500">
              {row.departments.map((d) => d.code).join(', ')}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Badge>{row.status}</Badge>
          {row.isPinned && <Badge tone="navy">Pinned</Badge>}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          <Link
            href={`/admin/notices/${row._id}`}
            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            View
          </Link>
          <Button
            variant={row.status === 'published' ? 'outline' : 'secondary'}
            size="sm"
            onClick={() => handleTogglePublish(row)}
          >
            {row.status === 'published' ? 'Unpublish' : 'Publish'}
          </Button>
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
    search || categoryFilter || priorityFilter || audienceFilter || statusFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Notice Management
            </h1>
            <Badge tone="navy">{pagination.total} total</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Publish official announcements, attach PDFs or images, and target
            specific roles or departments.
          </p>
        </div>
        <Button onClick={openCreate}>+ Create Notice</Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search notice title or content..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-admin focus:ring-2 focus:ring-admin/20 xl:col-span-2"
          />

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-700 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c} className="capitalize">
                {c}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-700 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20"
          >
            <option value="">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p} className="capitalize">
                {p}
              </option>
            ))}
          </select>

          <select
            value={audienceFilter}
            onChange={(e) => {
              setAudienceFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20"
          >
            <option value="">All Audiences</option>
            {AUDIENCES.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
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
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchInput('');
                  setSearch('');
                  setCategoryFilter('');
                  setPriorityFilter('');
                  setAudienceFilter('');
                  setStatusFilter('');
                  setPage(1);
                }}
              >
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
          rows={notices}
          loading={loading}
          emptyTitle={hasFilters ? 'No matching notices' : 'No notices created yet'}
          emptyDescription='Click "+ Create Notice" to publish an announcement.'
        />
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pagination.limit}
          onPageChange={setPage}
        />
      </Card>

      {/* Create / Edit Notice Modal */}
      <Modal
        open={formOpen}
        onClose={submitting ? undefined : () => setFormOpen(false)}
        size="lg"
        title={editing ? 'Edit Notice' : 'Create Notice'}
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
              form="notice-form"
              loading={submitting || uploadingFile}
            >
              {editing ? 'Save Changes' : 'Save Notice'}
            </Button>
          </>
        }
      >
        <form
          id="notice-form"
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

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Title *
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => handleChange('title', e.target.value)}
              placeholder="e.g. Semester Final Examination Schedule"
              className={inputClass(fieldErrors.title)}
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Description *
            </label>
            <textarea
              rows={5}
              value={form.content}
              onChange={(e) => handleChange('content', e.target.value)}
              placeholder="Write the full announcement details here..."
              className={inputClass(fieldErrors.content)}
            />
            {fieldErrors.content && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.content}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Category *
              </label>
              <select
                value={form.category}
                onChange={(e) => handleChange('category', e.target.value)}
                className={inputClass(fieldErrors.category)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c} className="capitalize">
                    {c.charAt(0).toUpperCase() + c.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Priority *
              </label>
              <select
                value={form.priority}
                onChange={(e) => handleChange('priority', e.target.value)}
                className={inputClass(fieldErrors.priority)}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p} className="capitalize">
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Target Audience *
              </label>
              <select
                value={form.targetAudience}
                onChange={(e) => handleChange('targetAudience', e.target.value)}
                className={inputClass(fieldErrors.targetAudience)}
              >
                {AUDIENCES.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Department{' '}
                {form.targetAudience === 'department' ? '*' : '(optional)'}
              </label>
              <select
                value={form.departmentId}
                disabled={form.targetAudience === 'all'}
                onChange={(e) => handleChange('departmentId', e.target.value)}
                className={`${inputClass(fieldErrors.departmentId || fieldErrors.departmentIds)} disabled:bg-slate-100`}
              >
                <option value="">
                  {form.targetAudience === 'all'
                    ? 'Applies to all departments'
                    : form.targetAudience === 'department'
                      ? 'Select department'
                      : 'All departments'}
                </option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
              {(fieldErrors.departmentId || fieldErrors.departmentIds) && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.departmentId || fieldErrors.departmentIds}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Publish Date
              </label>
              <input
                type="date"
                value={form.publishedAt}
                onChange={(e) => handleChange('publishedAt', e.target.value)}
                className={inputClass(fieldErrors.publishedAt)}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => handleChange('status', e.target.value)}
                className={inputClass(fieldErrors.status)}
              >
                <option value="published">Published</option>
                <option value="draft">Draft (Unpublished)</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.isPinned}
              onChange={(e) => handleChange('isPinned', e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-admin focus:ring-admin"
            />
            Pin this notice to the top of the notice board
          </label>

          {/* Attachment Upload (PDF or Image) */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-700">
                  Attachment (PDF or Image)
                </p>
                <p className="text-[11px] text-slate-500">
                  Supports PDF, PNG, JPG, WEBP, GIF up to 5 MB.
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp,image/gif"
                onChange={handleFileUpload}
                className="hidden"
              />
              <Button
                variant="outline"
                size="sm"
                loading={uploadingFile}
                onClick={() => fileInputRef.current?.click()}
              >
                Upload PDF / Image
              </Button>
            </div>

            {form.attachments.length > 0 && (
              <ul className="space-y-1.5 pt-1">
                {form.attachments.map((att, idx) => (
                  <li
                    key={`${att.url}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    <span className="truncate font-medium text-slate-700">
                      {att.name}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          attachments: prev.attachments.filter((_, i) => i !== idx),
                        }))
                      }
                      className="font-semibold text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        variant="danger"
        title="Delete Notice"
        confirmLabel="Delete"
        message={`Permanently delete "${deleteTarget?.title}" and its uploaded attachments?`}
      />
    </div>
  );
}
