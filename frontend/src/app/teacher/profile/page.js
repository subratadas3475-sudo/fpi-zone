'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchApi } from '@/lib/api';
import {
  Avatar,
  Badge,
  Card,
  CardBody,
  CardHeader,
  ErrorState,
  ProfileSkeleton,
} from '@/components/ui';

export default function TeacherProfilePage() {
  const [teacher, setTeacher] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProfile = useCallback(() => {
    setLoading(true);
    setError('');
    fetchApi('/teacher/profile', { cache: 'no-store' })
      .then((data) => setTeacher(data?.teacher || null))
      .catch((err) => setError(err?.message || 'Failed to load profile.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  if (loading) {
    return <ProfileSkeleton />;
  }

  if (error || !teacher) {
    return (
      <ErrorState
        title="Unable to Load Profile"
        message={error || 'Profile not found.'}
        onRetry={loadProfile}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          My Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Faculty account details and assigned subjects.
        </p>
      </div>

      <Card>
        <CardHeader
          title={teacher.name}
          subtitle={teacher.designation}
          action={<Badge>{teacher.status}</Badge>}
        />
        <CardBody className="space-y-6">
          <div className="flex items-center gap-4">
            <Avatar src={teacher.photo} name={teacher.name} size="xl" />
            <div>
              <p className="text-sm font-semibold text-teacher">
                {teacher.teacherId}
              </p>
              <p className="text-sm text-slate-600">{teacher.email}</p>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs text-slate-500">Department</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {teacher.department
                  ? `${teacher.department.code} — ${teacher.department.name}`
                  : '—'}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs text-slate-500">Phone</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {teacher.phone}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs text-slate-500">Designation</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {teacher.designation}
              </dd>
            </div>
          </dl>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Assigned Subjects ({teacher.subjects?.length || 0})
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {teacher.subjects?.length > 0 ? (
                teacher.subjects.map((subj) => (
                  <Badge key={subj._id} tone="emerald">
                    {subj.code} — {subj.name}
                  </Badge>
                ))
              ) : (
                <p className="text-xs text-slate-500">No subjects assigned yet.</p>
              )}
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
