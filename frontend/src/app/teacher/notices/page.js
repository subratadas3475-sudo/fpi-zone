'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchApi } from '@/lib/api';
import {
  Badge,
  Card,
  CardSkeleton,
  EmptyState,
  ErrorState,
  Pagination,
} from '@/components/ui';
import { NoticesIcon } from '@/components/icons/Icons';

const CATEGORIES = ['general', 'academic', 'exam', 'event', 'urgent'];
const PRIORITIES = ['low', 'normal', 'high', 'urgent'];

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

export default function TeacherNoticesPage() {
  const [notices, setNotices] = useState([]);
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
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadNotices = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '12' });
    if (search) params.set('search', search);
    if (categoryFilter) params.set('category', categoryFilter);
    if (priorityFilter) params.set('priority', priorityFilter);

    try {
      const data = await fetchApi(`/teacher/notices?${params.toString()}`, {
        cache: 'no-store',
      });
      setNotices(data?.notices || []);
      setPagination(
        data?.pagination || { total: 0, page: 1, limit: 12, totalPages: 1 }
      );
    } catch (err) {
      setError(err?.message || 'Failed to load notices.');
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter, priorityFilter]);

  useEffect(() => {
    loadNotices();
  }, [loadNotices]);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Notices
          </h1>
          <Badge tone="emerald">{pagination.total} published</Badge>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Published institutional and department announcements for teachers.
        </p>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input
            type="search"
            aria-label="Search notices"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search notices..."
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-teacher focus:ring-2 focus:ring-teacher/20 sm:col-span-2"
          />
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-700 outline-none focus:border-teacher focus:ring-2 focus:ring-teacher/20"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-700 outline-none focus:border-teacher focus:ring-2 focus:ring-teacher/20"
          >
            <option value="">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {error && (
        <ErrorState
          title="Unable to load notices"
          message={error}
          onRetry={loadNotices}
        />
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <CardSkeleton rows={4} />
        ) : notices.length === 0 ? (
          <EmptyState
            icon={NoticesIcon}
            title="No notices available"
            description="Published notices for faculty will appear here."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {notices.map((notice) => (
              <li key={notice._id}>
                <Link
                  href={`/teacher/notices/${notice._id}`}
                  className="block px-5 py-4 transition hover:bg-slate-50"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="text-base font-semibold text-slate-900">
                      {notice.title}
                    </h2>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge>{notice.category}</Badge>
                      <Badge>{notice.priority || 'normal'}</Badge>
                      {notice.isPinned && <Badge tone="emerald">Pinned</Badge>}
                    </div>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
                    {notice.content}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    Published {formatDate(notice.publishedAt || notice.createdAt)}
                    {notice.attachments?.length > 0
                      ? ` · ${notice.attachments.length} attachment(s)`
                      : ''}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pagination.limit}
          onPageChange={setPage}
        />
      </Card>
    </div>
  );
}
