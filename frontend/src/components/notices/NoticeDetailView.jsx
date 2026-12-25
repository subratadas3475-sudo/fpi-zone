'use client';

import Link from 'next/link';
import { API_BASE_URL } from '@/lib/api';
import { Badge, Card, CardBody } from '@/components/ui';

const AUDIENCE_LABELS = {
  all: 'Everyone',
  teacher: 'Teachers',
  student: 'Students',
  department: 'Specific Department',
};

function resolveAttachmentUrl(url = '') {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  // Strip trailing /api from API_BASE_URL when attachment URL already starts with /api/
  const origin = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${origin}${url}`;
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function NoticeDetailView({
  notice,
  backHref = '/admin/notices',
  actions,
}) {
  if (!notice) return null;

  const audienceLabel =
    AUDIENCE_LABELS[notice.targetAudience] || notice.targetAudience || 'Everyone';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="text-sm font-medium text-slate-600 transition hover:text-admin"
        >
          ← Back to Notices
        </Link>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>

      <Card>
        <CardBody className="space-y-6 p-6 sm:p-8">
          <div className="space-y-3 border-b border-slate-100 pb-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{notice.category}</Badge>
              <Badge>{notice.priority || 'normal'} priority</Badge>
              <Badge tone="navy">{audienceLabel}</Badge>
              <Badge>{notice.status}</Badge>
              {notice.isPinned && <Badge tone="navy">Pinned</Badge>}
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {notice.title}
            </h1>

            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
              <span>
                Publish Date:{' '}
                <strong className="font-medium text-slate-700">
                  {formatDateTime(notice.publishedAt || notice.createdAt)}
                </strong>
              </span>
              {notice.author?.name && (
                <span>
                  Posted by:{' '}
                  <strong className="font-medium text-slate-700">
                    {notice.author.name}
                  </strong>
                </span>
              )}
              {notice.departments?.length > 0 && (
                <span>
                  Department:{' '}
                  <strong className="font-medium text-slate-700">
                    {notice.departments
                      .map((d) => `${d.code} — ${d.name}`)
                      .join(', ')}
                  </strong>
                </span>
              )}
            </div>
          </div>

          <div className="prose max-w-none">
            <p className="whitespace-pre-line text-sm leading-7 text-slate-700 sm:text-base">
              {notice.content}
            </p>
          </div>

          {Array.isArray(notice.attachments) && notice.attachments.length > 0 && (
            <div className="space-y-4 border-t border-slate-100 pt-6">
              <h2 className="text-sm font-semibold text-slate-900">
                Attachments ({notice.attachments.length})
              </h2>

              <div className="space-y-4">
                {notice.attachments.map((att, idx) => {
                  const fullUrl = resolveAttachmentUrl(att.url);
                  const isPdf =
                    att.mimeType === 'application/pdf' ||
                    att.url?.toLowerCase().endsWith('.pdf');
                  const isImage =
                    att.mimeType?.startsWith('image/') ||
                    /\.(png|jpg|jpeg|webp|gif)$/i.test(att.url || '');

                  return (
                    <div
                      key={`${att.url}-${idx}`}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {att.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {isPdf ? 'PDF Document' : isImage ? 'Image' : 'File'}
                          </p>
                        </div>
                        <a
                          href={fullUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center rounded-lg bg-admin px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-admin-secondary"
                        >
                          Open / Download
                        </a>
                      </div>

                      {isImage && (
                        <div className="p-4 text-center">
                          <img
                            src={fullUrl}
                            alt={att.name}
                            className="mx-auto max-h-[500px] rounded-lg border border-slate-200 object-contain"
                          />
                        </div>
                      )}

                      {isPdf && (
                        <iframe
                          src={fullUrl}
                          title={att.name}
                          className="h-[520px] w-full bg-white"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
