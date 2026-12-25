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

export default function StudentProfilePage() {
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProfile = useCallback(() => {
    setLoading(true);
    setError('');
    fetchApi('/student/profile', { cache: 'no-store' })
      .then((data) => setStudent(data?.student || null))
      .catch((err) => setError(err?.message || 'Failed to load profile.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  if (loading) {
    return <ProfileSkeleton />;
  }

  if (error || !student) {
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
          Your personal academic registration details.
        </p>
      </div>

      <Card>
        <CardHeader
          title={student.name}
          subtitle={student.studentId}
          action={<Badge>{student.status}</Badge>}
        />
        <CardBody className="space-y-6">
          <div className="flex items-center gap-4">
            <Avatar
              src={student.photo}
              name={student.name}
              size="xl"
              className="border-2 border-student-soft"
            />
            <div>
              <p className="text-sm font-semibold text-student">
                {student.studentId}
              </p>
              <p className="text-sm text-slate-600">{student.email}</p>
              <p className="text-xs text-slate-500">{student.phone}</p>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs text-slate-500">Roll Number</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {student.roll}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs text-slate-500">Registration Number</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {student.registrationNumber}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs text-slate-500">Session</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {student.session}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs text-slate-500">Department</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {student.department
                  ? `${student.department.code} — ${student.department.name}`
                  : '—'}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs text-slate-500">Semester</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {student.semester?.name || '—'}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <dt className="text-xs text-slate-500">Phone</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {student.phone}
              </dd>
            </div>
          </dl>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Current Semester Subjects ({student.subjects?.length || 0})
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {student.subjects?.length > 0 ? (
                student.subjects.map((subj) => (
                  <Badge key={subj._id} tone="amber">
                    {subj.code} — {subj.name}
                  </Badge>
                ))
              ) : (
                <p className="text-xs text-slate-500">
                  No subjects configured for your semester yet.
                </p>
              )}
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
