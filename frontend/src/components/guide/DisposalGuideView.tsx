import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  BatteryCharging,
  BookOpen,
  CheckCircle2,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, Input, Modal, Skeleton } from '../ui';
import { fetchCategories, fetchCategoryBySlug } from '../../lib/api';
import type { EwasteCategory } from '../../types/category';

type PathwayFilter = 'all' | 'standard' | 'battery';

export function DisposalGuideView({ portalMode }: { portalMode: 'public' | 'citizen' }) {
  const [searchInput, setSearchInput] = useState('');
  const [pathwayFilter, setPathwayFilter] = useState<PathwayFilter>('all');
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  const batteryOnlyParam =
    pathwayFilter === 'battery' ? true : pathwayFilter === 'standard' ? false : undefined;

  const categoriesQuery = useQuery({
    queryKey: ['categories', searchInput.trim(), pathwayFilter],
    queryFn: () =>
      fetchCategories({
        search: searchInput.trim() || undefined,
        batteryOnly: batteryOnlyParam,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ['category-detail', selectedSlug],
    queryFn: () => fetchCategoryBySlug(selectedSlug!),
    enabled: Boolean(selectedSlug),
  });

  const categories = categoriesQuery.data?.categories ?? [];
  const batteryCategories = categories.filter((c) => c.isBatteryCategory);
  const standardCategories = categories.filter((c) => !c.isBatteryCategory);

  const recyclersBasePath = portalMode === 'citizen' ? '/dashboard/recyclers' : '/recyclers';

  const renderActionButtons = (cat: EwasteCategory) => (
    <div className="mt-4 flex flex-wrap gap-2 border-t border-surface-border pt-4">
      <Button variant="outline" size="sm" onClick={() => setSelectedSlug(cat.slug)}>
        View Full Guide
      </Button>
      <Link to={`${recyclersBasePath}?categoryId=${encodeURIComponent(cat.id)}`}>
        <Button variant="ghost" size="sm">
          <MapPin className="h-3.5 w-3.5" />
          Recyclers ({cat.verifiedPartnerCount})
        </Button>
      </Link>
      {portalMode === 'citizen' ? (
        <Link to={`/dashboard/raise-request?categoryId=${encodeURIComponent(cat.id)}`}>
          <Button size="sm">
            Raise Request
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      ) : (
        <Link to="/register">
          <Button size="sm">
            Dispose Item
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      )}
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Badge tone="forest">Category-Wise Safety &amp; Preparation</Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-charcoal-900 sm:text-3xl">
            E-Waste Disposal Guide
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-charcoal-700">
            Follow category-specific handling and preparation instructions before handover. Batteries
            and power banks follow a separate safety pathway and must never be mixed with general
            electronics.
          </p>
        </div>
      </div>

      <Card padding="sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-500"
              aria-hidden="true"
            />
            <Input
              aria-label="Search disposal guide categories"
              placeholder="Search laptops, phones, chargers, batteries, precautions..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter disposal pathway">
            <Button
              size="sm"
              variant={pathwayFilter === 'all' ? 'primary' : 'outline'}
              onClick={() => setPathwayFilter('all')}
            >
              All Categories
            </Button>
            <Button
              size="sm"
              variant={pathwayFilter === 'standard' ? 'primary' : 'outline'}
              onClick={() => setPathwayFilter('standard')}
            >
              Standard Electronics
            </Button>
            <Button
              size="sm"
              variant={pathwayFilter === 'battery' ? 'danger' : 'outline'}
              onClick={() => setPathwayFilter('battery')}
            >
              <BatteryCharging className="h-3.5 w-3.5" />
              Battery Pathway Only
            </Button>
          </div>
        </div>
      </Card>

      {categoriesQuery.isLoading && (
        <div className="grid gap-5 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Card key={idx} className="space-y-3">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-16 w-full" />
            </Card>
          ))}
        </div>
      )}

      {categoriesQuery.isError && (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
              <div>
                <h2 className="text-sm font-semibold text-red-950">
                  Unable to load disposal guide categories
                </h2>
                <p className="mt-1 text-xs text-red-800">
                  {categoriesQuery.error instanceof Error
                    ? categoriesQuery.error.message
                    : 'A network or database error occurred.'}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void categoriesQuery.refetch()}
              isLoading={categoriesQuery.isRefetching}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </Card>
      )}

      {!categoriesQuery.isLoading && !categoriesQuery.isError && categories.length === 0 && (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No matching disposal guides"
          description="No e-waste categories matched your current search or pathway filter."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearchInput('');
                setPathwayFilter('all');
              }}
            >
              Clear Filters
            </Button>
          }
        />
      )}

      {!categoriesQuery.isLoading && !categoriesQuery.isError && batteryCategories.length > 0 && (
        <section aria-labelledby="battery-pathway-heading" className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-red-200/80 bg-charcoal-950 text-white shadow-elevated">
            <div className="grid sm:grid-cols-12">
              <div className="sm:col-span-4 lg:col-span-3">
                <img
                  src="/images/battery-pathway.jpg"
                  alt="Insulated lithium-ion battery cells and power banks"
                  className="h-full max-h-48 w-full object-cover sm:max-h-none"
                />
              </div>
              <div className="flex items-start gap-3 p-5 sm:col-span-8 lg:col-span-9">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                <div>
                  <h2 id="battery-pathway-heading" className="font-display text-base font-bold text-white sm:text-lg">
                    Separate Battery Disposal Pathway
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-forest-100/85 sm:text-sm">
                    Batteries and power banks require isolated handling. Never mix them with general
                    e-waste, crush them, or discard them in household bins. Route them strictly through
                    verified partners authorised for battery collection.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-5">
            {batteryCategories.map((cat) => (
              <Card key={cat.id} className="border-red-200 bg-white">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="danger">
                        <BatteryCharging className="mr-1 h-3.5 w-3.5" />
                        Separate Battery Pathway
                      </Badge>
                      <Badge tone={cat.verifiedPartnerCount > 0 ? 'success' : 'warning'}>
                        {cat.verifiedPartnerCount} verified partner
                        {cat.verifiedPartnerCount === 1 ? '' : 's'}
                      </Badge>
                    </div>
                    <h3 className="mt-2.5 text-lg font-bold text-charcoal-900">{cat.name}</h3>
                    <p className="mt-1 text-sm text-charcoal-700">{cat.description}</p>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-surface-border bg-surface-canvas p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-700">
                      Safe Handling
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-charcoal-700">
                      {cat.handlingInstructions}
                    </p>
                  </div>
                  <div className="rounded-lg border border-surface-border bg-surface-canvas p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-700">
                      Preparation Before Disposal
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-charcoal-700">
                      {cat.preparationSteps}
                    </p>
                  </div>
                  <div className="rounded-lg border border-surface-border bg-surface-canvas p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-700">
                      Disposal Route
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-charcoal-700">
                      {cat.disposalRoute}
                    </p>
                  </div>
                  <div className="rounded-lg border border-red-200 bg-red-50/70 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-red-900">
                      Special Precautions
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-red-900">
                      {cat.specialPrecautions}
                    </p>
                  </div>
                </div>

                {renderActionButtons(cat)}
              </Card>
            ))}
          </div>
        </section>
      )}

      {!categoriesQuery.isLoading && !categoriesQuery.isError && standardCategories.length > 0 && (
        <section aria-labelledby="standard-categories-heading" className="space-y-4">
          <h2 id="standard-categories-heading" className="text-lg font-bold text-charcoal-900">
            Electronic Equipment Categories ({standardCategories.length})
          </h2>
          <div className="grid gap-5 md:grid-cols-2">
            {standardCategories.map((cat) => (
              <Card key={cat.id} className="flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone="forest">Standard E-Waste</Badge>
                    <Badge tone={cat.verifiedPartnerCount > 0 ? 'success' : 'neutral'}>
                      <CheckCircle2 className="mr-1 h-3 w-3" />
                      {cat.verifiedPartnerCount} verified partner
                      {cat.verifiedPartnerCount === 1 ? '' : 's'}
                    </Badge>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-charcoal-900">{cat.name}</h3>
                  <p className="mt-1 text-sm text-charcoal-700">{cat.description}</p>

                  <div className="mt-4 space-y-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-charcoal-900">Preparation: </span>
                      <span className="text-charcoal-700">{cat.preparationSteps}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-charcoal-900">Safe Handling: </span>
                      <span className="text-charcoal-700">{cat.handlingInstructions}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-charcoal-900">Special Precautions: </span>
                      <span className="text-charcoal-700">{cat.specialPrecautions}</span>
                    </div>
                  </div>
                </div>

                {renderActionButtons(cat)}
              </Card>
            ))}
          </div>
        </section>
      )}

      <p className="text-xs text-charcoal-500">
        Guidance Note: ECOVOLT provides general safe-handling preparation steps and connects citizens
        with verified partners. Physical handling and regulatory compliance remain the responsibility
        of authorised collection and recycling entities.
      </p>

      <Modal
        isOpen={Boolean(selectedSlug)}
        onClose={() => setSelectedSlug(null)}
        title={detailQuery.data?.category.name ?? 'Category Disposal Guide'}
        description={detailQuery.data?.category.description}
        size="lg"
      >
        {detailQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : detailQuery.isError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            Unable to load full category guide.{' '}
            <button
              type="button"
              onClick={() => void detailQuery.refetch()}
              className="font-semibold underline"
            >
              Retry
            </button>
          </div>
        ) : detailQuery.data?.category ? (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2">
              <Badge tone={detailQuery.data.category.isBatteryCategory ? 'danger' : 'forest'}>
                {detailQuery.data.category.isBatteryCategory
                  ? 'Separate Battery Pathway'
                  : 'Standard E-Waste'}
              </Badge>
              <Badge tone="success">
                {detailQuery.data.category.verifiedPartnerCount} verified partner(s) accepting
              </Badge>
            </div>

            <div className="space-y-3">
              <div className="rounded-lg border border-surface-border bg-surface-canvas p-3.5">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-charcoal-700">
                  Safe Handling Instructions
                </h4>
                <p className="mt-1 text-sm text-charcoal-800">
                  {detailQuery.data.category.handlingInstructions}
                </p>
              </div>

              <div className="rounded-lg border border-surface-border bg-surface-canvas p-3.5">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-charcoal-700">
                  Preparation Before Disposal
                </h4>
                <p className="mt-1 text-sm text-charcoal-800">
                  {detailQuery.data.category.preparationSteps}
                </p>
              </div>

              <div className="rounded-lg border border-surface-border bg-surface-canvas p-3.5">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-charcoal-700">
                  Recommended Disposal Route
                </h4>
                <p className="mt-1 text-sm text-charcoal-800">
                  {detailQuery.data.category.disposalRoute}
                </p>
              </div>

              <div
                className={
                  detailQuery.data.category.isBatteryCategory
                    ? 'rounded-lg border border-red-200 bg-red-50 p-3.5'
                    : 'rounded-lg border border-amber-200 bg-amber-50 p-3.5'
                }
              >
                <h4 className="text-xs font-semibold uppercase tracking-wide text-charcoal-900">
                  Special Precautions
                </h4>
                <p className="mt-1 text-sm text-charcoal-900">
                  {detailQuery.data.category.specialPrecautions}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Link
                to={`${recyclersBasePath}?categoryId=${encodeURIComponent(detailQuery.data.category.id)}`}
                onClick={() => setSelectedSlug(null)}
              >
                <Button variant="outline">Find Recyclers</Button>
              </Link>
              <Button onClick={() => setSelectedSlug(null)}>Close</Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
