const TONE_CLASSES = {
  navy: 'bg-admin-soft text-admin border-admin/15',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
};

const VALUE_TONE_MAP = {
  active: 'emerald',
  published: 'emerald',
  graduated: 'sky',
  inactive: 'slate',
  draft: 'amber',
  archived: 'slate',
  suspended: 'red',
  dropped: 'red',
  on_leave: 'amber',
  urgent: 'red',
  exam: 'amber',
  academic: 'navy',
  event: 'sky',
  general: 'slate',
  theory: 'navy',
  practical: 'amber',
  both: 'sky',
  lab: 'emerald',
  low: 'slate',
  normal: 'navy',
  high: 'amber',
  present: 'emerald',
  absent: 'red',
  late: 'amber',
  excused: 'sky',
  pass: 'emerald',
  fail: 'red',
};

export function Badge({ children, tone, className = '' }) {
  const key =
    tone ||
    (typeof children === 'string'
      ? VALUE_TONE_MAP[children.toLowerCase()] || 'slate'
      : 'slate');

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${TONE_CLASSES[key] || TONE_CLASSES.slate} ${className}`}
    >
      {children}
    </span>
  );
}
