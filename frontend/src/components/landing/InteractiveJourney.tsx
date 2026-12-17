import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  MapPin,
  PackageCheck,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button } from '../ui';
import { cn } from '../../lib/cn';

interface JourneyStage {
  id: string;
  step: string;
  label: string;
  headline: string;
  summary: string;
  actor: string;
  statusTag: string;
  safeguard: string;
  ctaLabel: string;
  ctaTo: string;
  icon: React.ReactNode;
}

const STAGES: JourneyStage[] = [
  {
    id: 'identify',
    step: '01',
    label: 'Identify Waste',
    headline: 'Separate electronics and isolate lithium-ion cells early',
    summary:
      'Classify devices into verified categories—from laptops and displays to chargers and power banks—and complete device-specific preparation before handover.',
    actor: 'Citizen Preparation',
    statusTag: 'CATEGORY_GUIDED',
    safeguard: 'Batteries follow an isolated pathway with terminal insulation and rigid containment checks.',
    ctaLabel: 'Explore Disposal Guide',
    ctaTo: '/disposal-guide',
    icon: <Search className="h-4 w-4" />,
  },
  {
    id: 'submit',
    step: '02',
    label: 'Submit Request',
    headline: 'Log item specifications, photo evidence, and pin location',
    summary:
      'Register condition, quantity, an authenticated item image, and approximate coordinates on an OpenStreetMap picker with zero forced private street disclosure.',
    actor: 'Citizen Submission',
    statusTag: 'SUBMITTED',
    safeguard: 'Uploads enforce magic-byte verification and private bucket signed URLs.',
    ctaLabel: 'Start a Request',
    ctaTo: '/register',
    icon: <ClipboardCheck className="h-4 w-4" />,
  },
  {
    id: 'match',
    step: '03',
    label: 'Verified Recycler',
    headline: 'Connect only with administrator-verified collection facilities',
    summary:
      'Filter verified organisations by accepted waste category and pickup or drop-off support. Unverified or suspended entities cannot receive citizen requests.',
    actor: 'Directory Eligibility',
    statusTag: 'UNDER_REVIEW',
    safeguard: 'Demo sample entries are visibly marked so real verified facilities stay distinct.',
    ctaLabel: 'Browse Recycler Map',
    ctaTo: '/recyclers',
    icon: <MapPin className="h-4 w-4" />,
  },
  {
    id: 'collection',
    step: '04',
    label: 'Arrange Collection',
    headline: 'Partner confirmation and scheduled doorstep pickup or drop-off',
    summary:
      'Your chosen recycler reviews the item brief, either accepts with an assigned collection schedule or states a transparent rejection reason, then confirms physical handover.',
    actor: 'Authorised Partner',
    statusTag: 'PICKUP_SCHEDULED',
    safeguard: 'Citizen phone contact stays masked until the partner accepts the request.',
    ctaLabel: 'See Full Workflow',
    ctaTo: '/how-it-works',
    icon: <CalendarClock className="h-4 w-4" />,
  },
  {
    id: 'processing',
    step: '05',
    label: 'Track Processing',
    headline: 'Auditable state-machine history through completion',
    summary:
      'Every handover step—Collected, Received, Processing, and Completed—appends an actor-attributed record and notification without ever fabricating disposal completion upfront.',
    actor: 'Handover Verification',
    statusTag: 'COMPLETED',
    safeguard: 'Disposal records capture verified quantities and partner outcome notes.',
    ctaLabel: 'Create Citizen Account',
    ctaTo: '/register',
    icon: <PackageCheck className="h-4 w-4" />,
  },
];

export function InteractiveJourney() {
  const [activeIndex, setActiveIndex] = useState(0);
  const prefersReduced = useReducedMotion();
  const activeStage = STAGES[activeIndex];

  return (
    <div className="overflow-hidden rounded-2xl border border-forest-800/15 bg-forest-950 text-white shadow-dark">
      <div className="border-b border-forest-800/80 px-5 py-6 sm:px-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-volt-400">
              End-to-End Coordination Architecture
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              From retired hardware to verified handover.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-forest-200/80">
            Select a stage below to inspect how ECOVOLT enforces safety rules, partner verification,
            and transparent lifecycle states.
          </p>
        </div>

        <div
          className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-5"
          role="tablist"
          aria-label="E-waste lifecycle stages"
        >
          {STAGES.map((stage, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  'relative flex min-w-0 items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-400 sm:py-3',
                  isActive
                    ? 'border-volt-400/50 bg-forest-900 text-white'
                    : 'border-forest-800/70 bg-forest-950/60 text-forest-200/75 hover:border-forest-700 hover:bg-forest-900/50 hover:text-white',
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-semibold',
                    isActive ? 'bg-volt-400 text-forest-950' : 'bg-forest-900 text-forest-200',
                  )}
                >
                  {stage.step}
                </span>
                <span className="min-w-0 truncate text-xs font-semibold sm:text-sm">
                  {stage.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-topo-grid-dark p-5 sm:p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeStage.id}
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.19, 1, 0.22, 1] }}
            className="grid gap-6 lg:grid-cols-12 lg:items-center"
          >
            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge tone="volt">
                  {activeStage.icon}
                  <span className="ml-1.5 font-mono">STEP {activeStage.step}</span>
                </Badge>
                <span className="rounded-md border border-forest-700 bg-forest-900/80 px-2.5 py-0.5 font-mono text-[11px] text-forest-200">
                  STATE: {activeStage.statusTag}
                </span>
              </div>

              <h3 className="font-display text-2xl font-bold leading-snug text-white sm:text-3xl">
                {activeStage.headline}
              </h3>

              <p className="text-sm leading-relaxed text-forest-100/85 sm:text-base">
                {activeStage.summary}
              </p>

              <div className="pt-2">
                <Link to={activeStage.ctaTo}>
                  <Button variant="volt" size="md">
                    {activeStage.ctaLabel}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-5">
              <div className="rounded-xl border border-forest-800 bg-forest-900/85 p-5">
                <div className="flex items-center justify-between border-b border-forest-800 pb-3">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-forest-200/70">
                    Verification Protocol
                  </span>
                  <span className="text-xs font-semibold text-volt-400">{activeStage.actor}</span>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-volt-400" />
                    <p className="text-xs leading-relaxed text-forest-100/90 sm:text-sm">
                      {activeStage.safeguard}
                    </p>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5 pt-2" aria-hidden="true">
                    {STAGES.map((item, idx) => (
                      <div
                        key={item.id}
                        className={cn(
                          'h-1.5 rounded-full transition-colors',
                          idx <= activeIndex ? 'bg-volt-400' : 'bg-forest-800',
                        )}
                      />
                    ))}
                  </div>
                  <p className="font-mono text-[11px] text-forest-200/70">
                    Lifecycle Checkpoint {activeIndex + 1} of {STAGES.length}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
