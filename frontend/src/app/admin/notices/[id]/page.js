'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { fetchApi } from '@/lib/api';
import NoticeDetailView from '@/components/notices/NoticeDetailView';
import {
  Button,
  Card,
  CardSkeleton,
  ConfirmDialog,
  ErrorState,
  useToast,
} from '@/components/ui';

export default function AdminNoticeDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const toast = useToast();

  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadNotice = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchApi(`/admin/notices/${id}`, { cache: 'no-store' });
      setNotice(data?.notice || null);
    } catch (err) {
      setError(err?.message || 'Notice not found.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadNotice();
  }, [loadNotice]);

  async function handleToggleStatus() {
    if (!notice) return;
    const nextStatus = notice.status === 'published' ? 'draft' : 'published';
    try {
      const res = await fetchApi(`/admin/notices/${notice._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setNotice(res?.notice || notice);
      toast.success(res?.message || 'Notice status updated.');
    } catch (err) {
      toast.error(err?.message || 'Failed to update status.');
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await fetchApi(`/admin/notices/${notice._id}`, { method: 'DELETE' });
      toast.success('Notice deleted successfully.');
      router.replace('/admin/notices');
    } catch (err) {
      toast.error(err?.message || 'Failed to delete notice.');
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <Card>
        <CardSkeleton rows={4} />
      </Card>
    );
  }

  if (error || !notice) {
    return (
      <div className="space-y-4">
        <ErrorState
          title="Unable to load notice"
          message={error || 'Notice not found.'}
          onRetry={loadNotice}
        />
        <div className="text-center">
          <Link
            href="/admin/notices"
            className="text-sm font-medium text-admin hover:underline focus:outline-none focus:ring-2 focus:ring-admin/20 rounded"
          >
            Back to Notices
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <NoticeDetailView
        notice={notice}
        backHref="/admin/notices"
        actions={
          <>
            <Button
              variant={notice.status === 'published' ? 'outline' : 'secondary'}
              size="sm"
              onClick={handleToggleStatus}
            >
              {notice.status === 'published' ? 'Unpublish' : 'Publish'}
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setConfirmOpen(true)}
            >
              Delete
            </Button>
          </>
        }
      />

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
        loading={deleting}
        variant="danger"
        title="Delete Notice"
        confirmLabel="Delete"
        message={`Permanently delete "${notice.title}"?`}
      />
    </>
  );
}
