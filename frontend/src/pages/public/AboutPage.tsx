import {
  ArrowRight,
  BatteryCharging,
  Building2,
  CheckCircle2,
  Info,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  ParallaxFrame,
  RevealOnScroll,
  StaggerGroup,
  StaggerItem,
} from '../../components/motion/MotionPrimitives';
import { Badge, Button, Card } from '../../components/ui';

export function AboutPage() {
  return (
    <div className="bg-surface-canvas">
      {/* Dark Mineral Header Composition */}
      <section className="relative overflow-hidden border-b border-forest-800/30 bg-forest-950 py-14 text-white sm:py-20">
        <div className="bg-topo-grid-dark pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Badge tone="volt">About ECOVOLT</Badge>
              <h1 className="mt-4 font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
                Making electronic waste disposal structured, safe, and transparent.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-forest-100/85 sm:text-lg">
                ECOVOLT is an electronic waste coordination, disposal guidance, and partner discovery
                platform built for citizens, authorised recyclers, and operational coordinators. It
                bridges households holding obsolete devices with verified organisations equipped to
                handle them responsibly.
              </p>
            </div>
            <div className="lg:col-span-5">
              <ParallaxFrame className="rounded-2xl border border-forest-800 shadow-dark">
                <img
                  src="/images/facility-hub.jpg"
                  alt="Authorised electronics sorting interior"
                  className="aspect-[16/10] w-full object-cover"
                />
              </ParallaxFrame>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-16 px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        {/* Mandatory Compliance Boundary Notice */}
        <RevealOnScroll>
          <div className="rounded-2xl border border-amber-300/80 bg-amber-50 p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-900">
                <Info className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-amber-950 sm:text-lg">
                  Platform Scope &amp; Coordination Boundary
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-amber-900/90 sm:text-base">
                  ECOVOLT is strictly a <strong>coordination and information platform</strong>. It
                  does not independently collect, transport, dismantle, recycle, or legally certify
                  electronic waste. All physical collection, handover verification, and downstream
                  processing are carried out exclusively by authorised external partners. A request
                  is never marked as recycled or disposed simply because a citizen submitted it.
                </p>
              </div>
            </div>
          </div>
        </RevealOnScroll>

        {/* Core Operational Principles */}
        <section>
          <RevealOnScroll>
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-forest-700">
              Platform Architecture
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold text-charcoal-950 sm:text-3xl">
              Why structured e-waste coordination matters
            </h2>
          </RevealOnScroll>

          <StaggerGroup className="mt-6 grid gap-6 md:grid-cols-3">
            <StaggerItem>
              <Card tone="elevated" className="h-full">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-forest-100 bg-forest-50 text-forest-900">
                  <BatteryCharging className="h-5 w-5" />
                </div>
                <h3 className="font-display text-lg font-semibold text-charcoal-950">
                  Dedicated Battery Pathway
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-charcoal-700">
                  Lithium-ion cells and power banks carry thermal and chemical risks. ECOVOLT
                  separates battery categories with explicit terminal-taping and containment
                  warnings before collection.
                </p>
              </Card>
            </StaggerItem>

            <StaggerItem>
              <Card tone="elevated" className="h-full">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-forest-100 bg-forest-50 text-forest-900">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="font-display text-lg font-semibold text-charcoal-950">
                  Verified Partner Transparency
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-charcoal-700">
                  Only administrator-verified partners appear as eligible for disposal requests, and
                  demonstration sample entries remain visibly badged so preview records are never
                  confused with certified operators.
                </p>
              </Card>
            </StaggerItem>

            <StaggerItem>
              <Card tone="elevated" className="h-full">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-forest-100 bg-forest-50 text-forest-900">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <h3 className="font-display text-lg font-semibold text-charcoal-950">
                  Auditable Lifecycle Tracking
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-charcoal-700">
                  Every state transition—from submission through pickup scheduling, physical
                  handover, and partner processing—is persisted with timestamps, actor roles, and
                  verifiable remarks.
                </p>
              </Card>
            </StaggerItem>
          </StaggerGroup>
        </section>

        {/* Role-Isolated Portal Ecosystem */}
        <section>
          <RevealOnScroll>
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-forest-700">
              Three Role-Isolated Consoles
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold text-charcoal-950 sm:text-3xl">
              Coordinated across every participant
            </h2>
          </RevealOnScroll>

          <div className="mt-6 divide-y divide-surface-border overflow-hidden rounded-2xl border border-surface-border bg-white shadow-card md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
            <div className="p-6 sm:p-7">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-forest-950 text-volt-400">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-charcoal-950">Citizens</h3>
              <p className="mt-2 text-sm leading-relaxed text-charcoal-700">
                Register electronic items, review item-specific prep instructions, discover verified
                partners on OpenStreetMap, and track every handover update.
              </p>
            </div>

            <div className="p-6 sm:p-7">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-forest-950 text-volt-400">
                <Building2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-charcoal-950">
                Authorised Recyclers
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-charcoal-700">
                Review incoming requests, accept or reject with clear reasons, assign pickup
                windows, confirm physical receipt, and log processing outcomes.
              </p>
            </div>

            <div className="p-6 sm:p-7">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-forest-950 text-volt-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-charcoal-950">
                Administrators
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-charcoal-700">
                Verify partner credentials, maintain category disposal rules, oversee requests and
                disposal records, and inspect real PostgreSQL metrics.
              </p>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <RevealOnScroll>
          <Card tone="dark" padding="lg">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
                  Ready to dispose responsibly?
                </h2>
                <p className="mt-1.5 text-sm text-forest-200/85">
                  Review safe device preparation guidelines or explore how every handover moves
                  through our validated workflow.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                <Link to="/disposal-guide">
                  <Button variant="outline-dark">Disposal Guide</Button>
                </Link>
                <Link to="/how-it-works">
                  <Button variant="volt">
                    How It Works
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </Card>
        </RevealOnScroll>
      </div>
    </div>
  );
}
