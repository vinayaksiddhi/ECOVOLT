import React from 'react';
import { cn } from '../../lib/cn';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  tone?: 'default' | 'elevated' | 'sage' | 'dark';
}

const paddingMap = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

const toneMap = {
  default: 'border-surface-border bg-surface-card shadow-card',
  elevated: 'border-surface-border bg-surface-elevated shadow-elevated',
  sage: 'border-forest-100 bg-surface-muted/85 shadow-card',
  dark: 'border-forest-800/70 bg-forest-950 text-white shadow-dark',
};

export function Card({
  className,
  padding = 'md',
  tone = 'default',
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-xl border transition-shadow duration-200',
        toneMap[tone],
        paddingMap[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div>
        <h3 className="font-display text-base font-semibold tracking-tight text-charcoal-900">
          {title}
        </h3>
        {description && <p className="mt-0.5 text-sm text-charcoal-500">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
