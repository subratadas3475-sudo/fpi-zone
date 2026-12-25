'use client';

import { useCallback, useEffect, useState } from 'react';
import { API_BASE_URL, fetchApi } from '@/lib/api';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Pagination,
} from '@/components/ui';
import { StudyMaterialsIcon } from '@/components/icons/Icons';

const TYPE_LABELS = {
  pdf: 'PDF',
  doc: 'DOCX',
  slides: 'PPTX',
  image: 'Image',
  link: 'External Link',
  video: 'Video',
  other: 'Other',
};

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '';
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

export default function StudentStudyMaterialsPage() {
  const [student, setStudent] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 12,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadMaterials = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '12' });
    if (search) params.set('search', search);
    if (subjectFilter) params.set('subjectId', subjectFilter);
    if (typeFilter) params.set('materialType', typeFilter);

    try {
      const data = await fetchApi(
        `/student/study-materials?${params.toString()}`,
        { cache: 'no-store' }
      );
      setStudent(data?.student || null);
      setSubjects(data?.subjects || []);
      setMaterials(data?.materials || []);
      setPagination(
        data?.pagination || { total: 0, page: 1, limit: 12, totalPages: 1 }
      );
    } catch (err) {
      setError(err?.message || 'Failed to load study materials.');
    } finally {
      setLoading(false);
    }
  }, [page, search, subjectFilter, typeFilter]);

  useEffect(() => {
    loadMaterials();
  }, [loadMaterials]);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Study Materials
          </h1>
          <Badge tone="amber">{pagination.total} resources</Badge>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Course notes, slides, PDFs, images, and links shared for{' '}
          {student
            ? `${student.departmentCode || ''} · ${student.semesterName || ''}`
            : 'your class'}
          .
        </p>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input
            type="search"
            aria-label="Search study materials"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search study materials..."
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-student focus:ring-2 focus:ring-student/20 sm:col-span-2"
          />
          <select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-student focus:ring-2 focus:ring-student/20"
          >
            <option value="">All Subjects</option>
            {subjects.map((s) => (
              <option key={s._id} value={s._id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by material type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-student focus:ring-2 focus:ring-student/20"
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

      {error && (
        <ErrorState
          title="Unable to load study materials"
          message={error}
          onRetry={loadMaterials}
        />
      )}

      {loading ? (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
          aria-label="Loading study materials"
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="space-y-3 p-5">
              <div className="flex items-center justify-between">
                <div className="h-5 w-16 animate-pulse rounded-full bg-slate-200" />
                <div className="h-3 w-20 animate-pulse rounded bg-slate-100" />
              </div>
              <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
              <div className="h-10 w-full animate-pulse rounded bg-slate-100" />
              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
                <div className="h-7 w-20 animate-pulse rounded-lg bg-slate-200" />
              </div>
            </Card>
          ))}
        </div>
      ) : materials.length === 0 ? (
        <Card>
          <EmptyState
            icon={StudyMaterialsIcon}
            title="No study materials available yet"
            description="Resources uploaded by your teachers will appear here."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {materials.map((item) => {
              const isLink = item.materialType === 'link';
              return (
                <article
                  key={item._id}
                  className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-student/40 hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Badge tone={isLink ? 'sky' : 'amber'}>
                      {TYPE_LABELS[item.materialType] || item.materialType}
                    </Badge>
                    <span className="text-[11px] text-slate-500">
                      {formatDate(item.createdAt)}
                    </span>
                  </div>
                  <h2 className="mt-3 text-base font-semibold text-slate-900">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs font-medium text-student">
                    {item.subject?.code} — {item.subject?.name}
                  </p>
                  {item.description && (
                    <p className="mt-2 line-clamp-3 flex-1 text-xs leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                  )}
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div className="min-w-0 text-[11px] text-slate-500">
                      <p className="truncate">{item.teacher?.name || 'Faculty'}</p>
                      {!isLink && item.fileSizeBytes > 0 && (
                        <p>{formatFileSize(item.fileSizeBytes)}</p>
                      )}
                    </div>
                    <a
                      href={resolveFileUrl(item.fileUrl, { download: !isLink })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center rounded-lg bg-student px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-student-secondary"
                    >
                      {isLink ? 'Open Link' : 'Download'}
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
          <Card className="overflow-hidden">
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              limit={pagination.limit}
              onPageChange={setPage}
            />
          </Card>
        </div>
      )}
    </div>
  );
}
