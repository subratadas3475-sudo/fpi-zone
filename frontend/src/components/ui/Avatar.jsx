export function Avatar({ src, name = '', size = 'md', className = '' }) {
  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-xs',
    lg: 'h-16 w-16 text-lg',
    xl: 'h-20 w-20 text-xl',
  };

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || '?';

  if (src) {
    return (
      <img
        src={src}
        alt={name || 'Profile photo'}
        className={`shrink-0 rounded-full border border-slate-200 object-cover ${sizes[size] || sizes.md} ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-admin-soft font-semibold text-admin ${sizes[size] || sizes.md} ${className}`}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}
