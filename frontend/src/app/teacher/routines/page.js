'use client';

import { useEffect, useState } from 'react';
import { fetchApi } from '@/lib/api';
import WeeklyTimetable from '@/components/routines/WeeklyTimetable';
import { Badge, Card, CardSkeleton, ErrorState } from '@/components/ui';

export default function TeacherRoutinesPage() {
  const [state, setState] = useState({
    loading: true,
    error: '',
    teacher: null,
    routines: [],
    workingDays: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday'],
  });

  useEffect(() => {
    let active = true;
    fetchApi('/teacher/routines', { cache: 'no-store' })
      .then((data) => {
        if (!active) return;
        setState({
          loading: false,
          error: '',
          teacher: data?.teacher || null,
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
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              My Routine
            </h1>
            <Badge tone="emerald">{state.routines.length} classes</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Published weekly timetable assigned exclusively to you.
          </p>
        </div>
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
          role="teacher"
          showBatchInfo
          showTeacherInfo={false}
        />
      )}
    </div>
  );
}
