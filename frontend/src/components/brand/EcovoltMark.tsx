import { cn } from '../../lib/cn';

interface EcovoltMarkProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
  className?: string;
}

export function EcovoltMark({
  variant = 'light',
  compact = false,
  className,
}: EcovoltMarkProps) {
  const isDark = variant === 'dark';

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className={cn(
          'relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-transform duration-200',
          isDark
            ? 'border-volt-400/30 bg-forest-900 text-volt-400'
            : 'border-forest-800/15 bg-forest-950 text-volt-400 shadow-card',
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <path
            d="M14.2 3.5L6.5 13H12L9.8 20.5L17.5 11H12L14.2 3.5Z"
            fill="currentColor"
          />
          <circle cx="18.5" cy="5.5" r="1.5" fill="#10B981" />
        </svg>
      </span>
      <div className="leading-none">
        <span
          className={cn(
            'block font-display text-base font-bold tracking-[0.06em]',
            isDark ? 'text-white' : 'text-forest-950',
          )}
        >
          ECOVOLT
        </span>
        {!compact && (
          <span
            className={cn(
              'mt-0.5 block text-[11px] font-medium tracking-wide',
              isDark ? 'text-forest-200/80' : 'text-charcoal-500',
            )}
          >
            E-Waste Recovery Network
          </span>
        )}
      </div>
    </div>
  );
}
