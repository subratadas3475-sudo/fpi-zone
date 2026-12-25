'use client';

import { useCallback, useEffect, useState } from 'react';
import { API_BASE_URL, fetchApi } from '@/lib/api';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  Pagination,
  useToast,
} from '@/components/ui';

const TYPE_LABELS = {
  pdf: 'PDF',
  doc: 'DOCX',
  slides: 'PPTX',
  image: 'Image',
  link: 'Link',
  video: 'Video',
  other: 'Other',
};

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

export default function AdminStudyMaterialsManager() {
  const toast = useToast();

  const [departments, setDepartments] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [semFilter, setSemFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);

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
        if (!active) return;
        setDepartments(data?.departments || []);
        setSemesters(data?.semesters || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadMaterials = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: '15' });
    if (search) params.set('search', search);
    if (deptFilter) params.set('departmentId', deptFilter);
    if (semFilter) params.set('semesterId', semFilter);
    if (typeFilter) params.set('materialType', typeFilter);

    try {
      const data = await fetchApi(
        `/admin/study-materials?${params.toString()}`,
        { cache: 'no-store' }
      );
      setMaterials(data?.materials || []);
      setPagination(
        data?.pagination || { total: 0, page: 1, limit: 15, totalPages: 1 }
      );
    } catch (err) {
      toast.error(err?.message || 'Failed to load study materials.');
    } finally {
      setLoading(false);
    }
  }, [page, search, deptFilter, semFilter, typeFilter, toast]);

  useEffect(() => {
    loadMaterials();
  }, [loadMaterials]);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetchApi(`/admin/study-materials/${deleteTarget._id}`, {
        method: 'DELETE',
      });
      toast.success(res?.message || 'Study material deleted.');
      setDeleteTarget(null);
      await loadMaterials();
    } catch (err) {
      toast.error(err?.message || 'Failed to delete material.');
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
          <p className="truncate text-xs text-slate-500">
            By {row.teacher?.name || '—'} · {formatDate(row.createdAt)}
          </p>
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
      label: 'Type',
      render: (row) => (
        <Badge tone={row.materialType === 'link' ? 'sky' : 'navy'}>
          {TYPE_LABELS[row.materialType] || row.materialType}
        </Badge>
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
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Study Materials Overview
          </h1>
          <Badge tone="navy">{pagination.total} materials</Badge>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Review and moderate all study materials uploaded across departments.
        </p>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search study materials..."
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm xl:col-span-2"
          />
          <select
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Semesters</option>
            {semesters.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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

      <Card>
        <DataTable
          columns={columns}
          rows={materials}
          loading={loading}
          emptyTitle="No study materials uploaded yet"
          emptyDescription="Materials uploaded by teachers will appear here."
        />
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pagination.limit}
          onPageChange={setPage}
        />
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        variant="danger"
        title="Delete Study Material"
        confirmLabel="Delete"
        message={`Permanently delete "${deleteTarget?.title}"?`}
      />
    </div>
  );
}
