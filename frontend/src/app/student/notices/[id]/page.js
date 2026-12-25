'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { fetchApi } from '@/lib/api';
import NoticeDetailView from '@/components/notices/NoticeDetailView';
import { Card, CardSkeleton, ErrorState } from '@/components/ui';

export default function StudentNoticeDetailPage() {
  const { id } = useParams();
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotice = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchApi(`/student/notices/${id}`, { cache: 'no-store' });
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
            href="/student/notices"
            className="text-sm font-medium text-student hover:underline focus:outline-none focus:ring-2 focus:ring-student/20 rounded"
          >
            Back to Notices
          </Link>
        </div>
      </div>
    );
  }

  return <NoticeDetailView notice={notice} backHref="/student/notices" />;
}
