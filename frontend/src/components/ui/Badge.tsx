import React from 'react';
import { cn } from '../../lib/cn';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'forest' | 'volt';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-surface-muted text-charcoal-700 border-surface-border',
  success: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  warning: 'bg-amber-50 text-amber-900 border-amber-200',
  danger: 'bg-red-50 text-red-900 border-red-200',
  info: 'bg-sky-50 text-sky-900 border-sky-200',
  forest: 'bg-forest-50 text-forest-900 border-forest-200',
  volt: 'bg-forest-950 text-volt-400 border-forest-800',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight',
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
