'use client';

import { useMemo, useState } from 'react';
import { Badge, Button } from '@/components/ui';

const DEFAULT_DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday'];

const ROLE_HEADER_STYLES = {
  admin: 'bg-admin text-white',
  teacher: 'bg-teacher text-white',
  student: 'bg-student text-white',
};

const ROLE_PILL_ACTIVE = {
  admin: 'bg-admin text-white border-admin',
  teacher: 'bg-teacher text-white border-teacher',
  student: 'bg-student text-white border-student',
};

const CLASS_TYPE_CARD_STYLES = {
  theory: 'border-l-4 border-l-admin bg-blue-50/50 border-blue-200/80',
  practical: 'border-l-4 border-l-amber-500 bg-amber-50/60 border-amber-200/80',
  lab: 'border-l-4 border-l-emerald-600 bg-emerald-50/60 border-emerald-200/80',
};

function formatDayLabel(day) {
  return day.charAt(0).toUpperCase() + day.slice(1);
}

function formatTime12h(time24) {
  if (!time24 || !time24.includes(':')) return time24;
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${period}`;
}

export default function WeeklyTimetable({
  routines = [],
  workingDays = DEFAULT_DAYS,
  role = 'admin',
  showBatchInfo = true,
  showTeacherInfo = true,
  onEdit,
  onDelete,
  onPublish,
}) {
  const days = workingDays.length > 0 ? workingDays : DEFAULT_DAYS;
  const [mobileDay, setMobileDay] = useState(days[0]);

  const activeMobileDay = days.includes(mobileDay) ? mobileDay : days[0];

  // Collect all unique time slots sorted chronologically
  const timeSlots = useMemo(() => {
    const slotMap = new Map();
    for (const r of routines) {
      const key = `${r.startTime}-${r.endTime}`;
      if (!slotMap.has(key)) {
        slotMap.set(key, { key, startTime: r.startTime, endTime: r.endTime });
      }
    }
    return Array.from(slotMap.values()).sort((a, b) =>
      a.startTime === b.startTime
        ? a.endTime.localeCompare(b.endTime)
        : a.startTime.localeCompare(b.startTime)
    );
  }, [routines]);

  // Group routines by `${dayOfWeek}|${startTime}-${endTime}`
  const grid = useMemo(() => {
    const map = new Map();
    for (const r of routines) {
      const cellKey = `${r.dayOfWeek}|${r.startTime}-${r.endTime}`;
      if (!map.has(cellKey)) map.set(cellKey, []);
      map.get(cellKey).push(r);
    }
    return map;
  }, [routines]);

  const mobileDayRoutines = useMemo(
    () =>
      routines
        .filter((r) => r.dayOfWeek === activeMobileDay)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [routines, activeMobileDay]
  );

  function renderRoutineCard(item) {
    const cardTone =
      CLASS_TYPE_CARD_STYLES[item.classType] || CLASS_TYPE_CARD_STYLES.theory;

    return (
      <div
        key={item._id}
        className={`rounded-lg border p-2.5 text-left shadow-2xs transition ${cardTone}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-slate-900">
              {item.subject?.name || 'Subject'}
            </p>
            <p className="text-[11px] font-medium text-slate-600">
              {item.subject?.code || '—'} · Room {item.room}
            </p>
          </div>
          <Badge>{item.classType}</Badge>
        </div>

        <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-600">
          {showTeacherInfo && (
            <p className="truncate">
              <span className="font-medium text-slate-700">Teacher:</span>{' '}
              {item.teacher?.name || '—'}
            </p>
          )}
          {showBatchInfo && (
            <p className="truncate">
              <span className="font-medium text-slate-700">Class:</span>{' '}
              {[item.department?.code, item.semester?.name]
                .filter(Boolean)
                .join(' · ') || '—'}{' '}
              ({item.session})
            </p>
          )}
          <p className="text-[10px] capitalize text-slate-500">
            {formatTime12h(item.startTime)} – {formatTime12h(item.endTime)} ·{' '}
            {item.shift} shift
          </p>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
          {role === 'admin' ? (
            <Badge>{item.status}</Badge>
          ) : (
            <span />
          )}

          {role === 'admin' && (onEdit || onDelete || onPublish) && (
            <div className="flex flex-wrap items-center gap-1">
              {onPublish && item.status === 'draft' && (
                <button
                  type="button"
                  onClick={() => onPublish(item)}
                  className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-700"
                >
                  Publish
                </button>
              )}
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Edit
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(item)}
                  className="rounded border border-red-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-red-600 hover:bg-red-50"
                >
                  Delete
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (routines.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
        <p className="text-sm font-semibold text-slate-700">
          No classes scheduled yet
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {role === 'admin'
            ? 'Click "+ Add Routine" to build the weekly class timetable.'
            : 'Published class routines matching your profile will appear here.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Class type legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-admin" /> Theory
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Practical
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" /> Lab
        </span>
      </div>

      {/* Desktop / Tablet Timetable Grid */}
      <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs md:block">
        <table className="min-w-[820px] w-full border-collapse text-sm">
          <thead>
            <tr className={ROLE_HEADER_STYLES[role] || ROLE_HEADER_STYLES.admin}>
              <th className="w-36 border-r border-white/15 px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide">
                Time
              </th>
              {days.map((day) => (
                <th
                  key={day}
                  className="border-r border-white/15 px-3 py-3 text-center text-xs font-semibold uppercase tracking-wide last:border-r-0"
                >
                  {formatDayLabel(day)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {timeSlots.map((slot) => (
              <tr key={slot.key} className="align-top">
                <td className="whitespace-nowrap border-r border-slate-200 bg-slate-50 px-3 py-3 text-xs font-semibold text-slate-700">
                  <div>{formatTime12h(slot.startTime)}</div>
                  <div className="text-[11px] font-normal text-slate-500">
                    to {formatTime12h(slot.endTime)}
                  </div>
                </td>
                {days.map((day) => {
                  const items = grid.get(`${day}|${slot.key}`) || [];
                  return (
                    <td
                      key={`${day}|${slot.key}`}
                      className="min-w-[170px] border-r border-slate-100 p-2 last:border-r-0"
                    >
                      {items.length > 0 ? (
                        <div className="space-y-2">
                          {items.map((item) => renderRoutineCard(item))}
                        </div>
                      ) : (
                        <div className="py-5 text-center text-[11px] text-slate-300">
                          —
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Day-by-Day View */}
      <div className="space-y-3 md:hidden">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {days.map((day) => {
            const active = day === activeMobileDay;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setMobileDay(day)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                  active
                    ? ROLE_PILL_ACTIVE[role] || ROLE_PILL_ACTIVE.admin
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {formatDayLabel(day)}
              </button>
            );
          })}
        </div>

        {mobileDayRoutines.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-xs text-slate-500">
            No classes scheduled on {formatDayLabel(activeMobileDay)}.
          </div>
        ) : (
          <div className="space-y-2.5">
            {mobileDayRoutines.map((item) => renderRoutineCard(item))}
          </div>
        )}
      </div>
    </div>
  );
}
