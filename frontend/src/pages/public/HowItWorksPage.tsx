import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck2,
  ClipboardCheck,
  MapPin,
  PackageCheck,
  Search,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  RevealOnScroll,
  StaggerGroup,
  StaggerItem,
} from '../../components/motion/MotionPrimitives';
import { Badge, Button } from '../../components/ui';

const workflowSteps = [
  {
    step: '01',
    stateLabel: 'PREP_CHECK',
    title: 'Identify Category & Review Safety Steps',
    description:
      'Select your waste category (laptop, mobile handset, monitor, charger, or batteries) and follow preparation steps such as wiping personal storage or taping exposed battery terminals.',
    icon: <Search className="h-5 w-5" />,
  },
  {
    step: '02',
    stateLabel: 'ITEM_REGISTERED',
    title: 'Register Your Item Specifications',
    description:
      'Enter quantity, physical condition, description, optional item photograph (magic-byte validated JPG, PNG, or WEBP), and approximate pickup/drop-off location.',
    icon: <ClipboardCheck className="h-5 w-5" />,
  },
  {
    step: '03',
    stateLabel: 'SUBMITTED',
    title: 'Select a Verified Collection Partner',
    description:
      'Filter verified partners accepting your waste category on the interactive OpenStreetMap directory and choose Doorstep Pickup or Facility Drop-off based on partner support.',
    icon: <MapPin className="h-5 w-5" />,
  },
  {
    step: '04',
    stateLabel: 'ACCEPTED -> PICKUP_SCHEDULED',
    title: 'Partner Review & Pickup Scheduling',
    description:
      'Your selected partner inspects the brief and either accepts it (assigning a scheduled pickup slot when pickup is selected) or rejects it with a documented explanation.',
    icon: <CalendarCheck2 className="h-5 w-5" />,
  },
  {
    step: '05',
    stateLabel: 'COLLECTED -> RECEIVED',
    title: 'Physical Handover Confirmation',
    description:
      'During doorstep collection or facility drop-off, the authorised partner confirms physical receipt and logs verified handover quantities.',
    icon: <Truck className="h-5 w-5" />,
  },
  {
    step: '06',
    stateLabel: 'PROCESSING -> COMPLETED',
    title: 'Processing Updates & Transparent History',
    description:
      'Follow every state transition on your request timeline alongside timestamps, actor roles, notifications, and final disposal outcome records.',
    icon: <PackageCheck className="h-5 w-5" />,
  },
];

const stateChain = [
  'Submitted',
  'Under Review',
  'Accepted',
  'Pickup Scheduled',
  'Collected',
  'Received',
  'Processing',
  'Completed',
];

export function HowItWorksPage() {
  return (
    <div className="bg-surface-canvas bg-mineral-wash">
      {/* Header Section with State Lifecycle Chain */}
      <section className="border-b border-surface-border bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <Badge tone="forest">End-to-End Disposal Workflow</Badge>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-charcoal-950 sm:text-5xl">
              How ECOVOLT Works
            </h1>
            <p className="mt-4 text-base leading-relaxed text-charcoal-700 sm:text-lg">
              Every disposal request follows a validated, server-enforced lifecycle state machine.
              Items are never shown as recycled upon submission—statuses progress solely when
              authorised partners confirm collection, receipt, and processing.
            </p>
          </div>

          {/* Monospace State Chain Ribbon */}
          <div className="mt-8 rounded-xl border border-surface-border bg-surface-canvas p-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
              Validated Lifecycle Progression
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {stateChain.map((state, idx) => (
                <div key={state} className="flex items-center gap-2">
                  <span className="rounded-md border border-surface-border bg-white px-2.5 py-1 font-mono text-xs font-medium text-forest-950">
                    {state}
                  </span>
                  {idx < stateChain.length - 1 && (
                    <ArrowRight className="h-3.5 w-3.5 text-charcoal-500" aria-hidden="true" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-14 px-4 py-14 sm:px-6 lg:px-8">
        {/* Vertical Structured Two-Column Step Rail */}
        <StaggerGroup className="grid gap-5 md:grid-cols-2">
          {workflowSteps.map((item) => (
            <StaggerItem key={item.step}>
              <div className="flex h-full gap-4 rounded-2xl border border-surface-border bg-white p-6 shadow-card transition-all duration-200 hover:border-forest-700/35 hover:shadow-elevated">
                <div className="flex flex-col items-center">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-forest-950 text-volt-400">
                    {item.icon}
                  </span>
                  <span className="mt-2 font-mono text-xs font-semibold text-charcoal-500">
                    {item.step}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="inline-block rounded bg-forest-50 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-forest-900">
                    {item.stateLabel}
                  </span>
                  <h2 className="mt-2 font-display text-lg font-semibold text-charcoal-950">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-charcoal-700">
                    {item.description}
                  </p>
                </div>
              </div>
            </StaggerItem>
          ))}
        </StaggerGroup>

        {/* Visual Separate Battery Handling Feature */}
        <RevealOnScroll>
          <div className="overflow-hidden rounded-2xl border border-red-200 bg-charcoal-950 text-white shadow-dark">
            <div className="grid lg:grid-cols-12">
              <div className="lg:col-span-5">
                <img
                  src="/images/battery-pathway.jpg"
                  alt="Separated lithium-ion cells with terminal insulation"
                  className="h-full min-h-[210px] w-full object-cover"
                />
              </div>
              <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-7">
                <div className="inline-flex w-fit items-center gap-2 rounded-full border border-red-400/40 bg-red-950/70 px-3 py-1 text-xs font-semibold text-red-200">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Mandatory Hazard Isolation
                </div>
                <h2 className="mt-3 font-display text-2xl font-bold text-white">
                  Separate Pathway for Batteries &amp; Power Banks
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-forest-100/85">
                  Batteries must never be mixed with general electronics or municipal waste bins. Tape
                  exposed terminals, isolate swollen or damaged cells inside a non-flammable
                  container, and submit exclusively to verified battery-handling partners.
                </p>
                <div className="mt-5">
                  <Link to="/disposal-guide">
                    <Button variant="volt" size="sm">
                      Read Battery Disposal Instructions
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </RevealOnScroll>

        {/* Bottom CTA */}
        <RevealOnScroll>
          <div className="flex flex-col justify-between gap-5 rounded-2xl border border-surface-border bg-white p-6 shadow-card sm:flex-row sm:items-center sm:p-8">
            <div>
              <h2 className="font-display text-xl font-bold text-charcoal-950">
                Start your first verified disposal request
              </h2>
              <p className="mt-1 text-sm text-charcoal-600">
                Create a citizen account or inspect verified collection facilities near your city.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/recyclers">
                <Button variant="outline">Find Recyclers</Button>
              </Link>
              <Link to="/register">
                <Button>
                  Register as Citizen
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </RevealOnScroll>
      </div>
    </div>
  );
}
