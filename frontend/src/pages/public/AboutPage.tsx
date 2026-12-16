import { ArrowRight, BatteryCharging, Building2, CheckCircle2, Info, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card } from '../../components/ui';

export function AboutPage() {
  return (
    <div className="space-y-12 py-12 sm:py-16">
      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Badge tone="forest">About E-Cycle • BMSIT&amp;M CSE Societal Mini-Project</Badge>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-charcoal-900 sm:text-4xl">
          Making electronic waste disposal structured, safe, and transparent.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-charcoal-700">
          E-Cycle (ECOVOLT) is a smart e-waste collection, disposal, and management platform built
          for citizens, authorised recycling partners, and municipal or campus coordinators. It bridges
          the gap between households holding obsolete electronics and verified partners equipped to
          handle them responsibly.
        </p>
      </section>

      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" />
            <div>
              <h2 className="text-sm font-semibold text-amber-950">
                Platform Scope &amp; Coordination Boundary
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-amber-900">
                E-Cycle is strictly a <strong>coordination and information platform</strong>. It
                does not independently collect, transport, dismantle, recycle, or legally certify
                electronic waste. All physical collection, handover verification, and downstream
                processing are carried out exclusively by authorised external partners. A request is
                never marked as recycled or disposed simply because a citizen submitted it.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-xl font-bold text-charcoal-900">Why E-Cycle Matters</h2>
        <div className="mt-5 grid gap-6 md:grid-cols-3">
          <Card>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-forest-50 text-forest-900">
              <BatteryCharging className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-charcoal-900">
              Dedicated Battery Pathway
            </h3>
            <p className="mt-2 text-sm text-charcoal-700">
              Lithium-ion cells and power banks carry thermal and chemical risks. E-Cycle separates
              battery categories with explicit terminal-taping and containment warnings before
              collection.
            </p>
          </Card>

          <Card>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-forest-50 text-forest-900">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-charcoal-900">
              Verified Partner Transparency
            </h3>
            <p className="mt-2 text-sm text-charcoal-700">
              Only administrator-verified partners appear as eligible for disposal requests, and
              demonstration records are visibly badged so academic test data is never confused with
              certified real-world facilities.
            </p>
          </Card>

          <Card>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-forest-50 text-forest-900">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-charcoal-900">
              Auditable Lifecycle Tracking
            </h3>
            <p className="mt-2 text-sm text-charcoal-700">
              Every state transition—from submission through pickup scheduling, physical handover,
              and partner processing—is recorded with timestamps, actor roles, and remarks.
            </p>
          </Card>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-xl font-bold text-charcoal-900">Three Coordinated Portals</h2>
        <div className="mt-5 grid gap-6 md:grid-cols-3">
          <Card>
            <Users className="h-5 w-5 text-forest-900" />
            <h3 className="mt-3 text-base font-semibold text-charcoal-900">Citizens</h3>
            <p className="mt-1.5 text-sm text-charcoal-700">
              Register electronic items, view item-specific prep instructions, discover verified
              partners on OpenStreetMap, and track every handover update.
            </p>
          </Card>
          <Card>
            <Building2 className="h-5 w-5 text-forest-900" />
            <h3 className="mt-3 text-base font-semibold text-charcoal-900">Authorised Recyclers</h3>
            <p className="mt-1.5 text-sm text-charcoal-700">
              Review incoming requests, accept or reject with clear reasons, assign pickup slots,
              confirm physical receipt, and log processing outcomes.
            </p>
          </Card>
          <Card>
            <ShieldCheck className="h-5 w-5 text-forest-900" />
            <h3 className="mt-3 text-base font-semibold text-charcoal-900">Administrators</h3>
            <p className="mt-1.5 text-sm text-charcoal-700">
              Verify partner credentials, manage e-waste categories, oversee requests and disposal
              records, and inspect real PostgreSQL analytics.
            </p>
          </Card>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Card className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-charcoal-900">Ready to dispose responsibly?</h2>
            <p className="mt-1 text-sm text-charcoal-600">
              Review our safe preparation steps or find an authorised collection partner nearby.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/disposal-guide">
              <Button variant="outline">Disposal Guide</Button>
            </Link>
            <Link to="/how-it-works">
              <Button>
                How It Works
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </Card>
      </section>
    </div>
  );
}
