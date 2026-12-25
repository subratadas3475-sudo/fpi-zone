'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE_URL, fetchApi } from '@/lib/api';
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

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
];

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const TYPE_LABELS = {
  pdf: 'PDF',
  doc: 'DOCX',
  slides: 'PPTX',
  image: 'Image',
  link: 'Link',
  video: 'Video',
  other: 'Other',
};

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function resolveFileUrl(url = '', { download = false } = {}) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const origin = API_BASE_URL.replace(/\/api\/?$/, '');
  const full = `${origin}${url}`;
  return download ? `${full}?download=1` : full;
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
      : 'border-slate-300 focus:border-teacher focus:ring-teacher/20'
  }`;
}

const EMPTY_FORM = {
  title: '',
  description: '',
  subjectId: '',
  departmentId: '',
  semesterId: '',
  sourceType: 'file', // 'file' | 'link'
  externalUrl: '',
  fileName: '',
  dataUrl: '',
  fileSizeBytes: 0,
};

export default function TeacherStudyMaterialsManager() {
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [subjects, setSubjects] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [storageProvider, setStorageProvider] = useState('local');
  const [optionsLoading, setOptionsLoading] = useState(true);

  const [materials, setMaterials] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 12,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
    fetchApi('/teacher/study-materials/options', { cache: 'no-store' })
      .then((data) => {
        if (!active) return;
        setSubjects(data?.subjects || []);
        setDepartments(data?.departments || []);
        setSemesters(data?.semesters || []);
        if (data?.storageProvider) setStorageProvider(data.storageProvider);
      })
      .catch((err) => {
        if (active) toast.error(err?.message || 'Failed to load subjects.');
      })
      .finally(() => {
        if (active) setOptionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const loadMaterials = useCallback(async () => {
    setLoading(true);
    setListError('');
    const params = new URLSearchParams({ page: String(page), limit: '12' });
    if (search) params.set('search', search);
    if (subjectFilter) params.set('subjectId', subjectFilter);
    if (typeFilter) params.set('materialType', typeFilter);

    try {
      const data = await fetchApi(
        `/teacher/study-materials?${params.toString()}`,
        { cache: 'no-store' }
      );
      setMaterials(data?.materials || []);
      setPagination(
        data?.pagination || { total: 0, page: 1, limit: 12, totalPages: 1 }
      );
    } catch (err) {
      setListError(err?.message || 'Failed to load study materials.');
    } finally {
      setLoading(false);
    }
  }, [page, search, subjectFilter, typeFilter]);

  useEffect(() => {
    loadMaterials();
  }, [loadMaterials]);

  function openCreate() {
    const first = subjects[0];
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      subjectId: first?._id || '',
      departmentId: first?.departmentId || '',
      semesterId: first?.semesterId || '',
    });
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
  }

  function openEdit(material) {
    setEditing(material);
    setForm({
      title: material.title || '',
      description: material.description || '',
      subjectId: material.subjectId || material.subject?._id || '',
      departmentId: material.departmentId || material.department?._id || '',
      semesterId: material.semesterId || material.semester?._id || '',
      sourceType: material.materialType === 'link' ? 'link' : 'file',
      externalUrl: material.materialType === 'link' ? material.fileUrl : '',
      fileName: material.fileName || '',
      dataUrl: '',
      fileSizeBytes: material.fileSizeBytes || 0,
    });
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
  }

  function handleSubjectSelect(subjectId) {
    const match = subjects.find((s) => String(s._id) === String(subjectId));
    setForm((prev) => ({
      ...prev,
      subjectId,
      departmentId: match?.departmentId || prev.departmentId,
      semesterId: match?.semesterId || prev.semesterId,
    }));
    if (fieldErrors.subjectId) {
      setFieldErrors((prev) => ({ ...prev, subjectId: '' }));
    }
  }

  async function handleFileSelect(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        file: 'Allowed types: PDF, DOCX, PPTX, PNG, JPG, WEBP, GIF.',
      }));
      event.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        file: 'File size must not exceed 10 MB.',
      }));
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        fileName: file.name,
        dataUrl: typeof reader.result === 'string' ? reader.result : '',
        fileSizeBytes: file.size,
      }));
      setFieldErrors((prev) => ({ ...prev, file: '' }));
    };
    reader.onerror = () => {
      setFieldErrors((prev) => ({ ...prev, file: 'Could not read file.' }));
    };
    reader.readAsDataURL(file);
  }

  function validateForm() {
    const errors = {};
    if (form.title.trim().length < 2) {
      errors.title = 'Title must be at least 2 characters.';
    }
    if (!form.subjectId) {
      errors.subjectId = 'Select an assigned subject.';
    }
    if (!form.departmentId) {
      errors.departmentId = 'Select a department.';
    }
    if (!form.semesterId) {
      errors.semesterId = 'Select a semester.';
    }

    if (form.sourceType === 'link') {
      if (!/^https?:\/\/.+/i.test(form.externalUrl.trim())) {
        errors.externalUrl = 'Enter a valid URL starting with http:// or https://';
      }
    } else if (!editing && !form.dataUrl) {
      errors.file = 'Please select a file to upload.';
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

    try {
      if (editing) {
        const res = await fetchApi(`/teacher/study-materials/${editing._id}`, {
          method: 'PUT',
          body: JSON.stringify({
            title: form.title.trim(),
            description: form.description.trim() || null,
            subjectId: form.subjectId,
            departmentId: form.departmentId,
            semesterId: form.semesterId,
            ...(editing.materialType === 'link' && {
              externalUrl: form.externalUrl.trim(),
            }),
          }),
        });
        toast.success(res?.message || 'Material updated successfully.');
      } else {
        const payload = {
          title: form.title.trim(),
          description: form.description.trim() || null,
          subjectId: form.subjectId,
          departmentId: form.departmentId,
          semesterId: form.semesterId,
          sourceType: form.sourceType,
          ...(form.sourceType === 'link'
            ? { externalUrl: form.externalUrl.trim() }
            : { fileName: form.fileName, dataUrl: form.dataUrl }),
        };

        const res = await fetchApi('/teacher/study-materials', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(res?.message || 'Study material uploaded successfully.');
      }

      setFormOpen(false);
      await loadMaterials();
    } catch (err) {
      const msg = err?.message || 'Failed to save study material.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetchApi(
        `/teacher/study-materials/${deleteTarget._id}`,
        { method: 'DELETE' }
      );
      toast.success(res?.message || 'Study material deleted.');
      setDeleteTarget(null);
      await loadMaterials();
    } catch (err) {
      toast.error(err?.message || 'Failed to delete study material.');
    } finally {
      setDeleting(false);
    }
  }

  const columns = [
    {
      key: 'title',
      label: 'Material',
      render: (row) => (
        <div className="max-w-xs">
          <p className="truncate font-semibold text-slate-900">{row.title}</p>
          {row.description && (
            <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
              {row.description}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'subject',
      label: 'Subject / Class',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">
            {row.subject?.code} — {row.subject?.name}
          </p>
          <p className="text-xs text-slate-500">
            {row.department?.code || '—'} · {row.semester?.name || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'type',
      label: 'Type / Size',
      render: (row) => (
        <div className="flex items-center gap-2">
          <Badge tone={row.materialType === 'link' ? 'sky' : 'emerald'}>
            {TYPE_LABELS[row.materialType] || row.materialType}
          </Badge>
          {row.materialType !== 'link' && (
            <span className="text-xs text-slate-500">
              {formatFileSize(row.fileSizeBytes)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'createdAt',
      label: 'Uploaded',
      render: (row) => (
        <span className="text-xs text-slate-600">
          {formatDate(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          <a
            href={resolveFileUrl(row.fileUrl, {
              download: row.materialType !== 'link',
            })}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {row.materialType === 'link' ? 'Open' : 'Download'}
          </a>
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Study Materials
            </h1>
            <Badge tone="emerald">{pagination.total} uploaded</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Upload PDF, DOCX, PPTX, images, or external resource links for your
            assigned subjects (storage: {storageProvider}).
          </p>
        </div>
        <Button
          onClick={openCreate}
          disabled={optionsLoading || subjects.length === 0}
          className="bg-teacher hover:bg-teacher-secondary"
        >
          + Upload Material
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search title, description, filename..."
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-teacher focus:ring-2 focus:ring-teacher/20 sm:col-span-2"
          />

          <select
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Assigned Subjects</option>
            {subjects.map((s) => (
              <option key={s._id} value={s._id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Types</option>
            <option value="pdf">PDF</option>
            <option value="doc">DOCX</option>
            <option value="slides">PPTX</option>
            <option value="image">Image</option>
            <option value="link">External Link</option>
          </select>
        </div>
      </Card>

      {listError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {listError}
        </div>
      )}

      <Card>
        <DataTable
          columns={columns}
          rows={materials}
          loading={loading}
          emptyTitle="No study materials uploaded yet"
          emptyDescription='Click "+ Upload Material" to share resources with your students.'
        />
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pagination.limit}
          onPageChange={setPage}
        />
      </Card>

      {/* Upload / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={submitting ? undefined : () => setFormOpen(false)}
        size="lg"
        title={editing ? 'Edit Study Material' : 'Upload Study Material'}
        subtitle="Supported: PDF, DOCX, PPTX, PNG, JPG, WEBP, GIF (max 10 MB) or external links."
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
              form="material-form"
              loading={submitting}
              className="bg-teacher hover:bg-teacher-secondary"
            >
              {editing ? 'Save Changes' : 'Upload Material'}
            </Button>
          </>
        }
      >
        <form
          id="material-form"
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4"
        >
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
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
              onChange={(e) => {
                setForm((prev) => ({ ...prev, title: e.target.value }));
                if (fieldErrors.title) setFieldErrors((p) => ({ ...p, title: '' }));
              }}
              placeholder="e.g. Chapter 3 - Normalization Lecture Slides"
              className={inputClass(fieldErrors.title)}
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Description <span className="text-slate-400">(optional)</span>
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Brief notes or instructions for students"
              className={inputClass(fieldErrors.description)}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Assigned Subject *
              </label>
              <select
                value={form.subjectId}
                onChange={(e) => handleSubjectSelect(e.target.value)}
                className={inputClass(fieldErrors.subjectId)}
              >
                <option value="">Select subject</option>
                {subjects.map((s) => (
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
              <label className="block text-xs font-medium text-slate-700">
                Department *
              </label>
              <select
                value={form.departmentId}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, departmentId: e.target.value }))
                }
                className={inputClass(fieldErrors.departmentId)}
              >
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Semester *
              </label>
              <select
                value={form.semesterId}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, semesterId: e.target.value }))
                }
                className={inputClass(fieldErrors.semesterId)}
              >
                <option value="">Select semester</option>
                {semesters.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!editing && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({ ...prev, sourceType: 'file' }))
                }
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                  form.sourceType === 'file'
                    ? 'border-teacher bg-teacher-soft text-teacher'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                Upload File (PDF/DOCX/PPTX/Image)
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({ ...prev, sourceType: 'link' }))
                }
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                  form.sourceType === 'link'
                    ? 'border-teacher bg-teacher-soft text-teacher'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                External Resource Link
              </button>
            </div>
          )}

          {form.sourceType === 'link' ? (
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Resource URL *
              </label>
              <input
                type="url"
                value={form.externalUrl}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, externalUrl: e.target.value }));
                  if (fieldErrors.externalUrl) {
                    setFieldErrors((p) => ({ ...p, externalUrl: '' }));
                  }
                }}
                placeholder="https://drive.google.com/... or https://..."
                className={inputClass(fieldErrors.externalUrl)}
              />
              {fieldErrors.externalUrl && (
                <p className="mt-1 text-xs text-red-600">
                  {fieldErrors.externalUrl}
                </p>
              )}
            </div>
          ) : !editing ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-700">
                    {form.fileName
                      ? `${form.fileName} (${formatFileSize(form.fileSizeBytes)})`
                      : 'Choose a file to upload'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    PDF, DOCX, PPTX, PNG, JPG, WEBP, GIF · Max 10 MB
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.pptx,image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Select File
                </Button>
              </div>
              {fieldErrors.file && (
                <p className="mt-2 text-xs font-medium text-red-600">
                  {fieldErrors.file}
                </p>
              )}
            </div>
          ) : (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Current file: <strong>{editing.fileName || editing.materialType}</strong>
            </p>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        variant="danger"
        title="Delete Study Material"
        confirmLabel="Delete"
        message={`Permanently delete "${deleteTarget?.title}"? Students will no longer be able to download it.`}
      />
    </div>
  );
}
