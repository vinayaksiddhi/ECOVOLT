import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  Laptop,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { InteractiveJourney } from '../../components/landing/InteractiveJourney';
import {
  ParallaxFrame,
  RevealOnScroll,
  StaggerGroup,
  StaggerItem,
} from '../../components/motion/MotionPrimitives';
import { Badge, Button, Card, Skeleton } from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import { fetchCategories, fetchHealth, fetchPartners } from '../../lib/api';

function getCategoryGlyph(slug: string, isBattery: boolean) {
  if (isBattery) return <BatteryCharging className="h-5 w-5" />;
  if (slug.includes('laptop') || slug.includes('desktop')) return <Laptop className="h-5 w-5" />;
  if (slug.includes('phone') || slug.includes('tablet')) return <Smartphone className="h-5 w-5" />;
  return <Cpu className="h-5 w-5" />;
}

export function LandingPage() {
  const { user } = useAuth();
  const prefersReduced = useReducedMotion();

  const healthQuery = useQuery({
    queryKey: ['backend-health'],
    queryFn: fetchHealth,
    retry: 1,
  });

  const categoriesQuery = useQuery({
    queryKey: ['landing-categories'],
    queryFn: () => fetchCategories(),
    retry: 1,
  });

  const partnersQuery = useQuery({
    queryKey: ['landing-partners-preview'],
    queryFn: () => fetchPartners({ verifiedOnly: true, limit: 4 }),
    retry: 1,
  });

  const categories = categoriesQuery.data?.categories ?? [];
  const batteryCategory = categories.find((cat) => cat.isBatteryCategory);
  const featuredStandardCategories = categories.filter((cat) => !cat.isBatteryCategory).slice(0, 6);
  const partners = partnersQuery.data?.partners ?? [];
  const verifiedTotal = partnersQuery.data?.pagination.total ?? partners.length;

  const schedulePath = user?.role === 'CITIZEN' ? '/dashboard/raise-request' : '/register';

  return (
    <div className="bg-surface-canvas">
      {/* Editorial Deep-Forest Hero */}
      <section className="relative overflow-hidden border-b border-forest-800/30 bg-forest-950 text-white">
        <div className="bg-topo-grid-dark pointer-events-none absolute inset-0 opacity-70" />
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-emeraldBrand-500/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.19, 1, 0.22, 1] }}
              className="min-w-0 lg:col-span-7"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-forest-700 bg-forest-900/90 px-3.5 py-1 text-xs font-medium text-volt-300">
                <span className="h-1.5 w-1.5 rounded-full bg-volt-400" />
                Verified E-Waste Coordination Platform
              </div>

              <h1 className="mt-5 font-display text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-[3.5rem]">
                Responsible e-waste coordination, from safe prep to{' '}
                <span className="text-volt-400">verified handover.</span>
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-forest-100/85 sm:text-lg">
                ECOVOLT connects households and organisations with verified electronic waste
                recyclers, enforces a dedicated safety pathway for lithium-ion batteries, and tracks
                every collection milestone in an auditable lifecycle.
              </p>

              <div className="mt-8 flex flex-wrap gap-3.5">
                <Link to={schedulePath}>
                  <Button variant="volt" size="lg">
                    Schedule E-Waste Pickup
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/disposal-guide">
                  <Button variant="outline-dark" size="lg">
                    Explore Recycling
                  </Button>
                </Link>
              </div>

              {/* Grounded Live System Telemetry Strip */}
              <div className="mt-10 grid grid-cols-2 gap-3 border-t border-forest-800/80 pt-6 sm:grid-cols-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-forest-200/70">
                    Supported Streams
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-white">
                    {categoriesQuery.isLoading ? '—' : categories.length || '10'}
                    <span className="ml-1.5 text-xs font-normal text-forest-200/70">categories</span>
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-forest-200/70">
                    Verified Directory
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold text-white">
                    {partnersQuery.isLoading ? '—' : verifiedTotal}
                    <span className="ml-1.5 text-xs font-normal text-forest-200/70">
                      eligible partners
                    </span>
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-forest-200/70">
                    Platform API
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    {healthQuery.isLoading ? (
                      <Skeleton className="h-5 w-28 bg-forest-800" />
                    ) : healthQuery.isError ? (
                      <Badge tone="danger">API Offline</Badge>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-volt-400">
                        <Activity className="h-4 w-4" />
                        Online • PostgreSQL Linked
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Studio Hardware Recovery Composition */}
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.1, ease: [0.19, 1, 0.22, 1] }}
              className="min-w-0 lg:col-span-5"
            >
              <div className="relative overflow-hidden rounded-2xl border border-forest-800 bg-forest-900 shadow-dark">
                <img
                  src="/images/hero-recovery.jpg"
                  alt="Sorted laptop frame, motherboard PCB, copper coils, and recovery tools"
                  className="aspect-[16/11] w-full object-cover object-center"
                />
                <div className="border-t border-forest-800 bg-forest-950/95 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-volt-400">
                        Hardware Accountability
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-white">
                        Every submission enters a verified 10-state partner lifecycle.
                      </p>
                    </div>
                    <Link
                      to="/recyclers"
                      className="shrink-0 rounded-lg border border-forest-700 bg-forest-900 px-3 py-1.5 text-xs font-medium text-forest-100 transition-colors hover:border-volt-400/50 hover:text-white"
                    >
                      Map View
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Interactive E-Waste Coordination Journey */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <RevealOnScroll>
          <InteractiveJourney />
        </RevealOnScroll>
      </section>

      {/* Separate Battery Safety Highlight + Category Stream Explorer */}
      <section className="border-y border-surface-border bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealOnScroll>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="font-mono text-xs font-semibold uppercase tracking-widest text-forest-700">
                  Waste Stream Classification
                </span>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-charcoal-950 sm:text-3xl">
                  Item-specific disposal pathways
                </h2>
              </div>
              <Link to="/disposal-guide">
                <Button variant="outline" size="sm">
                  View Complete Disposal Guide
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </RevealOnScroll>

          {/* Dedicated Battery Pathway Feature Card */}
          <RevealOnScroll delay={0.08} className="mt-8">
            <div className="overflow-hidden rounded-2xl border border-red-200 bg-charcoal-950 text-white shadow-elevated">
              <div className="grid lg:grid-cols-12">
                <div className="relative min-w-0 lg:col-span-5">
                  <img
                    src="/images/battery-pathway.jpg"
                    alt="Insulated lithium-ion cells and power banks in fire-retardant containment tray"
                    className="h-full min-h-[220px] w-full object-cover"
                  />
                </div>
                <div className="flex min-w-0 flex-col justify-between p-6 sm:p-8 lg:col-span-7">
                  <div>
                    <div className="inline-flex items-center gap-2 rounded-full border border-red-400/40 bg-red-950/60 px-3 py-1 text-xs font-semibold text-red-200">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Dedicated High-Safety Pathway
                    </div>
                    <h3 className="mt-3 font-display text-2xl font-bold text-white">
                      {batteryCategory?.name ?? 'Batteries & Power Banks'}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-forest-100/85">
                      {batteryCategory?.specialPrecautions ??
                        'Lithium-ion cells and power banks require insulated terminals and must never enter household waste streams or standard mixed hardware bins.'}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
                    <span className="font-mono text-xs text-forest-200/80">
                      {batteryCategory
                        ? `${batteryCategory.verifiedPartnerCount} verified battery-capable partner(s) active`
                        : 'Separate handling instructions enforced'}
                    </span>
                    <Link to="/disposal-guide">
                      <Button variant="volt" size="sm">
                        Read Battery Protocol
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </RevealOnScroll>

          {/* Database-Driven Standard Electronics Grid */}
          {categoriesQuery.isLoading ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Card key={idx} className="space-y-3">
                  <Skeleton className="h-9 w-9" />
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-10 w-full" />
                </Card>
              ))}
            </div>
          ) : categoriesQuery.isError ? (
            <Card className="mt-6 border-amber-200 bg-amber-50">
              <p className="text-sm text-amber-900">
                Live category specifications could not be loaded right now. Visit the Disposal Guide
                or retry shortly.
              </p>
            </Card>
          ) : (
            <StaggerGroup className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featuredStandardCategories.map((cat) => (
                <StaggerItem key={cat.id}>
                  <Link
                    to={`/disposal-guide`}
                    className="group block h-full rounded-xl border border-surface-border bg-surface-elevated p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-forest-700/40 hover:bg-white hover:shadow-elevated"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-forest-100 bg-forest-50 text-forest-900 transition-colors group-hover:bg-forest-950 group-hover:text-volt-400">
                        {getCategoryGlyph(cat.slug, cat.isBatteryCategory)}
                      </span>
                      <span className="rounded-md bg-surface-muted px-2 py-1 font-mono text-[11px] font-medium text-charcoal-700">
                        {cat.verifiedPartnerCount} verified
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-base font-semibold text-charcoal-950">
                      {cat.name}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-charcoal-700">
                      {cat.description}
                    </p>
                  </Link>
                </StaggerItem>
              ))}
            </StaggerGroup>
          )}
        </div>
      </section>

      {/* Authorised Recycler Network Preview */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <RevealOnScroll className="min-w-0 lg:col-span-6">
            <ParallaxFrame className="rounded-2xl border border-surface-border shadow-elevated">
              <img
                src="/images/facility-hub.jpg"
                alt="Modern e-waste sorting workspace with green containment crates and workbenches"
                className="aspect-[16/10] w-full object-cover"
              />
            </ParallaxFrame>
          </RevealOnScroll>

          <RevealOnScroll delay={0.08} className="min-w-0 space-y-6 lg:col-span-6">
            <div>
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-forest-700">
                Verified Facility Network
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-charcoal-950 sm:text-3xl">
                Interactive map &amp; verified recycler directory
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-charcoal-700 sm:text-base">
                Locate verified collection organisations filtered by city, accepted waste stream,
                and collection method. Demo sample entries remain visibly flagged so citizens never
                confuse preview listings with approved operators.
              </p>
            </div>

            {partnersQuery.isLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : partners.length > 0 ? (
              <div className="space-y-2.5">
                {partners.slice(0, 3).map((partner) => (
                  <div
                    key={partner.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-surface-border bg-white px-4 py-3 shadow-card"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-display text-sm font-semibold text-charcoal-950">
                          {partner.organizationName}
                        </p>
                        {partner.isDemo && <Badge tone="info">Demo Partner</Badge>}
                      </div>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-charcoal-500">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {partner.city}, {partner.state}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {partner.supportsPickup && (
                        <Badge tone="forest">
                          <Truck className="mr-1 h-3 w-3" />
                          Pickup
                        </Badge>
                      )}
                      <CheckCircle2 className="h-4 w-4 text-emeraldBrand-600" />
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-3">
              <Link to="/recyclers">
                <Button size="lg">
                  Explore Partner Directory &amp; Map
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/about">
                <Button variant="outline" size="lg">
                  Platform Boundaries
                </Button>
              </Link>
            </div>
          </RevealOnScroll>
        </div>
      </section>

      {/* Final Editorial Call-To-Action Band */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
        <RevealOnScroll>
          <div className="relative overflow-hidden rounded-2xl border border-forest-800/40 bg-forest-950 px-6 py-10 text-white shadow-dark sm:px-10 sm:py-12">
            <div className="bg-topo-grid-dark pointer-events-none absolute inset-0 opacity-60" />
            <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-volt-400">
                  <ShieldCheck className="h-4 w-4" />
                  Role-Verified Coordination • OpenStreetMap Enabled
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Ready to schedule an accountable handover?
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-forest-200/85">
                  Create a citizen account to register electronics, follow safety preparation steps,
                  and track recycler verification and collection updates in real time.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                <Link to="/register">
                  <Button variant="volt" size="lg">
                    Create Citizen Account
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/login">
                  <Button variant="outline-dark" size="lg">
                    Sign In
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </section>
    </div>
  );
}
