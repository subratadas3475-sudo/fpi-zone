'use client';

import { useEffect, useState } from 'react';
import { fetchApi } from '@/lib/api';
import WeeklyTimetable from '@/components/routines/WeeklyTimetable';
import { Badge, Card, CardSkeleton, ErrorState } from '@/components/ui';

export default function StudentRoutinesPage() {
  const [state, setState] = useState({
    loading: true,
    error: '',
    student: null,
    routines: [],
    workingDays: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday'],
  });

  useEffect(() => {
    let active = true;
    fetchApi('/student/routines', { cache: 'no-store' })
      .then((data) => {
        if (!active) return;
        setState({
          loading: false,
          error: '',
          student: data?.student || null,
          routines: data?.routines || [],
          workingDays:
            data?.workingDays || [
              'sunday',
              'monday',
              'tuesday',
              'wednesday',
              'thursday',
            ],
        });
      })
      .catch((err) => {
        if (!active) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: err?.message || 'Failed to load your class routine.',
        }));
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Class Routine
          </h1>
          <Badge tone="amber">{state.routines.length} classes</Badge>
        </div>
        {state.student && (
          <p className="mt-1 text-sm text-slate-600">
            {[
              state.student.departmentCode,
              state.student.semesterName,
              `Session ${state.student.session}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
      </div>

      {state.loading ? (
        <Card>
          <CardSkeleton rows={4} />
        </Card>
      ) : state.error ? (
        <ErrorState
          title="Unable to Load Routine"
          message={state.error}
          onRetry={() => window.location.reload()}
        />
      ) : (
        <WeeklyTimetable
          routines={state.routines}
          workingDays={state.workingDays}
          role="student"
          showBatchInfo={false}
          showTeacherInfo
        />
      )}
    </div>
  );
}
