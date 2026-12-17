import React from 'react';
import { cn } from '../../lib/cn';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'volt'
  | 'outline'
  | 'outline-dark'
  | 'ghost'
  | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-forest-950 text-white shadow-sm hover:bg-forest-800 focus-visible:ring-forest-700',
  secondary:
    'bg-emeraldBrand-600 text-white shadow-sm hover:bg-emeraldBrand-700 focus-visible:ring-emeraldBrand-600',
  volt:
    'bg-volt-400 text-forest-950 font-semibold shadow-sm hover:bg-volt-300 focus-visible:ring-volt-500',
  outline:
    'border border-surface-border bg-white text-charcoal-900 hover:border-forest-700/40 hover:bg-surface-muted focus-visible:ring-forest-700',
  'outline-dark':
    'border border-forest-700 bg-forest-900/75 text-white hover:border-volt-400/60 hover:bg-forest-800 focus-visible:ring-volt-400',
  ghost:
    'text-charcoal-700 hover:bg-surface-muted hover:text-forest-950 focus-visible:ring-forest-700',
  danger: 'bg-red-600 text-white shadow-sm hover:bg-red-700 focus-visible:ring-red-600',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
  lg: 'h-11 px-5 text-sm sm:text-base',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', isLoading = false, disabled, children, ...props }, ref) => (
    <button
      ref={ref}
      disabled={disabled || isLoading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-150',
        'active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        'disabled:pointer-events-none disabled:opacity-50',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {isLoading && (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  ),
);

Button.displayName = 'Button';
