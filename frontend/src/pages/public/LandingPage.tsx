import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BatteryCharging, CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, Skeleton } from '../../components/ui';
import { fetchHealth } from '../../lib/api';

export function LandingPage() {
  const healthQuery = useQuery({
    queryKey: ['backend-health'],
    queryFn: fetchHealth,
    retry: 1,
  });

  return (
    <div className="space-y-12 pb-16">
      <section className="border-b border-surface-border bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-3xl">
            <Badge tone="forest">BMSIT&amp;M CSE Societal Mini-Project</Badge>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-charcoal-900 sm:text-5xl">
              Responsible e-waste coordination, from safe prep to verified handover.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-charcoal-700 sm:text-lg">
              E-Cycle connects citizens with authorised e-waste recyclers and collection partners,
              provides item-specific disposal guidance with a separate battery pathway, and tracks
              every stage transparently.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register">
                <Button size="lg">
                  Register as Citizen
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/disposal-guide">
                <Button variant="outline" size="lg">
                  View Disposal Guide
                </Button>
              </Link>
              <Link to="/recyclers">
                <Button variant="ghost" size="lg">
                  Find Recyclers
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          <Card>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-forest-50 text-forest-900">
              <BatteryCharging className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold text-charcoal-900">Separate Battery Pathway</h2>
            <p className="mt-2 text-sm text-charcoal-700">
              Dedicated safe-handling and terminal-isolation guidance for lithium-ion batteries and
              power banks before collection.
            </p>
          </Card>

          <Card>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-forest-50 text-forest-900">
              <MapPin className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold text-charcoal-900">Verified Partner Directory</h2>
            <p className="mt-2 text-sm text-charcoal-700">
              Search verified recyclers by accepted waste category, pickup availability, and
              drop-off options—with demo entries clearly marked.
            </p>
          </Card>

          <Card>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-forest-50 text-forest-900">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold text-charcoal-900">Auditable Request Lifecycle</h2>
            <p className="mt-2 text-sm text-charcoal-700">
              Controlled status transitions from submission to physical handover confirmation and
              partner processing updates.
            </p>
          </Card>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Card>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-semibold text-charcoal-900">
                Live Backend API Health Status
              </h2>
              <p className="mt-1 text-sm text-charcoal-500">
                Real-time check against the Express REST API (`/health`).
              </p>
            </div>
            <div>
              {healthQuery.isLoading ? (
                <Skeleton className="h-8 w-44" />
              ) : healthQuery.isError ? (
                <Badge tone="danger">API Unreachable</Badge>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="success">
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                    API: {healthQuery.data?.status}
                  </Badge>
                  <Badge tone={healthQuery.data?.database === 'connected' ? 'success' : 'warning'}>
                    DB: {healthQuery.data?.database}
                  </Badge>
                </div>
              )}
            </div>
          </div>
        </Card>
      </section>
    </div>
  );
}
