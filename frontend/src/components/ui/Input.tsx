import React from 'react';
import { cn } from '../../lib/cn';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ id, label, error, hint, className, ...props }, ref) => {
    const inputId = id ?? props.name;
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-sm font-medium text-charcoal-900">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            'w-full rounded-lg border bg-surface-elevated px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-500 transition-colors',
            'focus:border-forest-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest-700/15',
            'disabled:bg-surface-muted disabled:text-charcoal-500',
            error ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : 'border-surface-border',
            className,
          )}
          aria-invalid={Boolean(error)}
          {...props}
        />
        {error ? (
          <p className="text-xs text-red-600">{error}</p>
        ) : hint ? (
          <p className="text-xs text-charcoal-500">{hint}</p>
        ) : null}
      </div>
    );
  },
);

Input.displayName = 'Input';
