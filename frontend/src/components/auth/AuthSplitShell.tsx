import React from 'react';
import { CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { EcovoltMark } from '../brand/EcovoltMark';
import { Card } from '../ui';

interface AuthSplitShellProps {
  badge: string;
  heading: string;
  subheading: string;
  highlights: string[];
  children: React.ReactNode;
}

export function AuthSplitShell({
  badge,
  heading,
  subheading,
  highlights,
  children,
}: AuthSplitShellProps) {
  return (
    <div className="bg-surface-canvas bg-mineral-wash py-10 sm:py-14 lg:py-16">
      <div className="mx-auto grid max-w-5xl items-stretch gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Left Mineral Forest Brand Panel */}
        <div className="hidden flex-col justify-between overflow-hidden rounded-2xl border border-forest-800/30 bg-forest-950 p-8 text-white shadow-dark lg:col-span-5 lg:flex">
          <div className="space-y-6">
            <EcovoltMark variant="dark" />
            <div className="inline-flex items-center gap-2 rounded-full border border-forest-700 bg-forest-900 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-volt-400">
              <Lock className="h-3 w-3" />
              {badge}
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold leading-snug text-white">
                {heading}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-forest-200/80">{subheading}</p>
            </div>

            <div className="overflow-hidden rounded-xl border border-forest-800">
              <img
                src="/images/hero-recovery.jpg"
                alt="Sorted hardware components in mineral studio tray"
                className="h-36 w-full object-cover"
              />
            </div>

            <ul className="space-y-2.5">
              {highlights.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-xs text-forest-100/90">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-volt-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 flex items-center gap-2 border-t border-forest-800 pt-4 text-[11px] text-forest-200/75">
            <ShieldCheck className="h-4 w-4 shrink-0 text-volt-400" />
            <span>Supabase email-confirmed authentication &amp; backend RBAC</span>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="flex items-center lg:col-span-7">
          <Card tone="elevated" padding="lg" className="w-full">
            {children}
          </Card>
        </div>
      </div>
    </div>
  );
}
