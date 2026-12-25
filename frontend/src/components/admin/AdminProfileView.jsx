'use client';

import { useDashboardUser } from '@/components/layout/DashboardLayout';
import { Badge, Card, CardBody, CardHeader } from '@/components/ui';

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

export default function AdminProfileView() {
  const user = useDashboardUser();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Admin Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Account details for the currently signed-in administrator.
        </p>
      </div>

      <Card>
        <CardHeader
          title={user?.name || 'Administrator'}
          subtitle={user?.email}
          action={<Badge>{user?.status || 'active'}</Badge>}
        />
        <CardBody>
          <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">Full Name</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {user?.name || '—'}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">
                Email Address
              </dt>
              <dd className="mt-1 truncate text-sm font-semibold text-slate-900">
                {user?.email || '—'}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">Role</dt>
              <dd className="mt-1 text-sm font-semibold capitalize text-admin">
                {user?.role || '—'}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">
                Account Status
              </dt>
              <dd className="mt-1 text-sm font-semibold capitalize text-slate-900">
                {user?.status || '—'}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">Last Login</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {formatDateTime(user?.lastLoginAt)}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">
                Account Created
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {formatDateTime(user?.createdAt)}
              </dd>
            </div>
          </dl>
        </CardBody>
      </Card>
    </div>
  );
}
