import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  BatteryCharging,
  Building2,
  CheckCircle2,
  Clock,
  LayoutGrid,
  List,
  Mail,
  Map as MapIcon,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, Input, Modal, Select, Skeleton } from '../ui';
import { fetchCategories, fetchPartnerById, fetchPartners } from '../../lib/api';
import type { PublicPartner } from '../../types/partner';
import { PartnerMap } from './PartnerMap';

type ViewMode = 'split' | 'list' | 'map';

export function PartnerDirectoryView({ portalMode }: { portalMode: 'public' | 'citizen' }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategoryId = searchParams.get('categoryId') ?? '';

  const [search, setSearch] = useState('');
  const [city, setCity] = useState('');
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [pickupOnly, setPickupOnly] = useState(false);
  const [dropoffOnly, setDropoffOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(true);
  const [includeDemo, setIncludeDemo] = useState(true);
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [selectedMapPartnerId, setSelectedMapPartnerId] = useState<string | null>(null);
  const [detailPartnerId, setDetailPartnerId] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['categories-directory-filter'],
    queryFn: () => fetchCategories(),
  });

  const partnersQuery = useQuery({
    queryKey: [
      'partners-directory',
      page,
      search.trim(),
      city.trim(),
      categoryId,
      pickupOnly,
      dropoffOnly,
      verifiedOnly,
      includeDemo,
    ],
    queryFn: () =>
      fetchPartners({
        page,
        limit: 12,
        search: search.trim() || undefined,
        city: city.trim() || undefined,
        categoryId: categoryId || undefined,
        pickup: pickupOnly || undefined,
        dropoff: dropoffOnly || undefined,
        verifiedOnly,
        includeDemo,
      }),
  });

  const partnerDetailQuery = useQuery({
    queryKey: ['partner-detail', detailPartnerId],
    queryFn: () => fetchPartnerById(detailPartnerId!),
    enabled: Boolean(detailPartnerId),
  });

  const partners = partnersQuery.data?.partners ?? [];
  const pagination = partnersQuery.data?.pagination;
  const categories = categoriesQuery.data?.categories ?? [];

  const handleCategoryChange = (nextCategoryId: string) => {
    setCategoryId(nextCategoryId);
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (nextCategoryId) {
      nextParams.set('categoryId', nextCategoryId);
    } else {
      nextParams.delete('categoryId');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const clearAllFilters = () => {
    setSearch('');
    setCity('');
    handleCategoryChange('');
    setPickupOnly(false);
    setDropoffOnly(false);
    setVerifiedOnly(true);
    setIncludeDemo(true);
    setPage(1);
  };

  const renderPartnerCard = (partner: PublicPartner) => (
    <Card
      key={partner.id}
      className={
        selectedMapPartnerId === partner.id
          ? 'border-forest-700 ring-2 ring-forest-700/20'
          : undefined
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {partner.isVerified ? (
            <Badge tone="success">
              <CheckCircle2 className="mr-1 h-3 w-3" />
              Verified Partner
            </Badge>
          ) : (
            <Badge tone="warning">
              <ShieldAlert className="mr-1 h-3 w-3" />
              Pending Verification
            </Badge>
          )}
          {partner.isDemo && <Badge tone="info">Demo Partner</Badge>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {partner.supportsPickup && <Badge tone="forest">Pickup</Badge>}
          {partner.supportsDropoff && <Badge tone="neutral">Drop-off</Badge>}
        </div>
      </div>

      <h3 className="mt-3 text-base font-bold text-charcoal-900">{partner.organizationName}</h3>
      <p className="mt-1 flex items-start gap-1.5 text-xs text-charcoal-700">
        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-charcoal-500" />
        <span>
          {partner.address}, {partner.city}, {partner.state} {partner.postalCode}
        </span>
      </p>

      {partner.operatingHours && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-charcoal-500">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>{partner.operatingHours}</span>
        </p>
      )}

      {partner.serviceAreas.length > 0 && (
        <p className="mt-2 text-xs text-charcoal-600">
          <span className="font-medium text-charcoal-800">Service areas: </span>
          {partner.serviceAreas.join(', ')}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {partner.categories.slice(0, 5).map((cat) => (
          <Badge key={cat.id} tone={cat.isBatteryCategory ? 'danger' : 'neutral'}>
            {cat.isBatteryCategory && <BatteryCharging className="mr-1 h-3 w-3" />}
            {cat.name}
          </Badge>
        ))}
        {partner.categories.length > 5 && (
          <Badge tone="neutral">+{partner.categories.length - 5} more</Badge>
        )}
      </div>

      {!partner.isVerified && (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          This listing is awaiting administrator verification and is not eligible to receive
          disposal requests.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setDetailPartnerId(partner.id)}>
            View Details
          </Button>
          {typeof partner.latitude === 'number' && typeof partner.longitude === 'number' && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedMapPartnerId(partner.id);
                if (viewMode === 'list') setViewMode('split');
              }}
            >
              <MapPin className="h-3.5 w-3.5" />
              Focus on Map
            </Button>
          )}
        </div>

        {partner.isEligibleForCollection &&
          (portalMode === 'citizen' ? (
            <Link to={`/dashboard/raise-request?partnerId=${encodeURIComponent(partner.id)}`}>
              <Button size="sm">Select Partner</Button>
            </Link>
          ) : (
            <Link to="/register">
              <Button size="sm">Request Disposal</Button>
            </Link>
          ))}
      </div>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Badge tone="forest">OpenStreetMap Partner Network</Badge>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-charcoal-900 sm:text-3xl">
            Find Authorised E-Waste Recyclers
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-charcoal-700">
            Search verified collection and recycling partners by accepted waste category, pickup or
            drop-off capability, and service area. Seeded demo records are visibly marked as Demo
            Partners.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 rounded-lg border border-surface-border bg-white p-1">
          <Button
            size="sm"
            variant={viewMode === 'split' ? 'primary' : 'ghost'}
            onClick={() => setViewMode('split')}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Split
          </Button>
          <Button
            size="sm"
            variant={viewMode === 'list' ? 'primary' : 'ghost'}
            onClick={() => setViewMode('list')}
          >
            <List className="h-3.5 w-3.5" />
            List
          </Button>
          <Button
            size="sm"
            variant={viewMode === 'map' ? 'primary' : 'ghost'}
            onClick={() => setViewMode('map')}
          >
            <MapIcon className="h-3.5 w-3.5" />
            Map
          </Button>
        </div>
      </div>

      <Card padding="sm">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-500"
              aria-hidden="true"
            />
            <Input
              aria-label="Search partners by name, address, or service area"
              placeholder="Search partner name, locality, or address..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>

          <Input
            aria-label="Filter by city"
            placeholder="Filter by city (e.g., Bengaluru)"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setPage(1);
            }}
          />

          <Select
            aria-label="Filter by e-waste category"
            value={categoryId}
            onChange={(e) => handleCategoryChange(e.target.value)}
            placeholder="All Waste Categories"
            options={categories.map((cat) => ({
              value: cat.id,
              label: cat.isBatteryCategory ? `${cat.name} (Battery Pathway)` : cat.name,
            }))}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-surface-border pt-3">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={pickupOnly ? 'primary' : 'outline'}
              onClick={() => {
                setPickupOnly((prev) => !prev);
                setPage(1);
              }}
            >
              <Truck className="h-3.5 w-3.5" />
              Pickup Available
            </Button>
            <Button
              size="sm"
              variant={dropoffOnly ? 'primary' : 'outline'}
              onClick={() => {
                setDropoffOnly((prev) => !prev);
                setPage(1);
              }}
            >
              <Building2 className="h-3.5 w-3.5" />
              Drop-off Available
            </Button>
            <Button
              size="sm"
              variant={verifiedOnly ? 'secondary' : 'outline'}
              onClick={() => {
                setVerifiedOnly((prev) => !prev);
                setPage(1);
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {verifiedOnly ? 'Verified Only' : 'Showing Verified + Pending'}
            </Button>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-charcoal-700">
            <input
              type="checkbox"
              checked={includeDemo}
              onChange={(e) => {
                setIncludeDemo(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-surface-border text-forest-900 focus:ring-forest-700"
            />
            Include Demo Partners
          </label>
        </div>
      </Card>

      {partnersQuery.isLoading && (
        <div className="grid gap-5 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Card key={idx} className="space-y-3">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-5 w-64" />
              <Skeleton className="h-12 w-full" />
            </Card>
          ))}
        </div>
      )}

      {partnersQuery.isError && (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
              <div>
                <h2 className="text-sm font-semibold text-red-950">
                  Unable to load recycler directory
                </h2>
                <p className="mt-1 text-xs text-red-800">
                  {partnersQuery.error instanceof Error
                    ? partnersQuery.error.message
                    : 'Unable to fetch partners.'}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void partnersQuery.refetch()}
              isLoading={partnersQuery.isRefetching}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </Card>
      )}

      {!partnersQuery.isLoading && !partnersQuery.isError && partners.length === 0 && (
        <EmptyState
          icon={<MapPin className="h-6 w-6" />}
          title="No recycler partners match your filters"
          description="Try broadening your city, category, or verification filters, or enable Demo Partners to preview sample listings."
          action={
            <Button variant="outline" onClick={clearAllFilters}>
              Reset All Filters
            </Button>
          }
        />
      )}

      {!partnersQuery.isLoading && !partnersQuery.isError && partners.length > 0 && (
        <>
          <div
            className={
              viewMode === 'split'
                ? 'grid gap-6 lg:grid-cols-12 lg:items-start'
                : 'space-y-6'
            }
          >
            {viewMode !== 'map' && (
              <div className={viewMode === 'split' ? 'space-y-4 lg:col-span-6' : 'grid gap-5 md:grid-cols-2'}>
                {partners.map(renderPartnerCard)}
              </div>
            )}

            {viewMode !== 'list' && (
              <div className={viewMode === 'split' ? 'lg:sticky lg:top-20 lg:col-span-6' : ''}>
                <PartnerMap
                  partners={partners}
                  selectedPartnerId={selectedMapPartnerId}
                  onSelectPartner={(id) => setDetailPartnerId(id)}
                />
              </div>
            )}
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-surface-border pt-4 text-sm">
              <span className="text-charcoal-500">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} partner
                {pagination.total === 1 ? '' : 's'})
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <Modal
        isOpen={Boolean(detailPartnerId)}
        onClose={() => setDetailPartnerId(null)}
        title={partnerDetailQuery.data?.partner.organizationName ?? 'Partner Profile'}
        size="lg"
      >
        {partnerDetailQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : partnerDetailQuery.isError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            Unable to load partner details.
          </div>
        ) : partnerDetailQuery.data?.partner ? (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2">
              <Badge tone={partnerDetailQuery.data.partner.isVerified ? 'success' : 'warning'}>
                {partnerDetailQuery.data.partner.isVerified
                  ? 'Verified Partner'
                  : 'Pending Verification'}
              </Badge>
              {partnerDetailQuery.data.partner.isDemo && <Badge tone="info">Demo Partner</Badge>}
              {partnerDetailQuery.data.partner.supportsPickup && (
                <Badge tone="forest">Doorstep Pickup</Badge>
              )}
              {partnerDetailQuery.data.partner.supportsDropoff && (
                <Badge tone="neutral">Facility Drop-off</Badge>
              )}
            </div>

            <div className="grid gap-3 rounded-lg border border-surface-border bg-surface-canvas p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="font-semibold text-charcoal-900">Facility Address</p>
                <p className="mt-1 text-charcoal-700">
                  {partnerDetailQuery.data.partner.address}, {partnerDetailQuery.data.partner.city},{' '}
                  {partnerDetailQuery.data.partner.state}{' '}
                  {partnerDetailQuery.data.partner.postalCode}
                </p>
              </div>
              <div>
                <p className="font-semibold text-charcoal-900">Operating Hours</p>
                <p className="mt-1 text-charcoal-700">
                  {partnerDetailQuery.data.partner.operatingHours ?? 'Contact partner for hours'}
                </p>
              </div>
              {partnerDetailQuery.data.partner.isVerified ? (
                <>
                  <div>
                    <p className="font-semibold text-charcoal-900">Contact Details</p>
                    <div className="mt-1 space-y-1 text-charcoal-700">
                      {partnerDetailQuery.data.partner.phone && (
                        <p className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5" />
                          {partnerDetailQuery.data.partner.phone}
                        </p>
                      )}
                      {partnerDetailQuery.data.partner.email && (
                        <p className="flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5" />
                          {partnerDetailQuery.data.partner.email}
                        </p>
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="font-semibold text-charcoal-900">Registration Reference</p>
                    <p className="mt-1 text-charcoal-700">
                      {partnerDetailQuery.data.partner.registrationNumber ?? 'Not listed'}
                    </p>
                  </div>
                </>
              ) : (
                <div className="sm:col-span-2">
                  <p className="text-amber-900">
                    Contact details and collection eligibility are withheld until administrator
                    verification is completed.
                  </p>
                </div>
              )}
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-charcoal-700">
                Accepted E-Waste Categories
              </p>
              <div className="flex flex-wrap gap-1.5">
                {partnerDetailQuery.data.partner.categories.map((cat) => (
                  <Badge key={cat.id} tone={cat.isBatteryCategory ? 'danger' : 'neutral'}>
                    {cat.isBatteryCategory && <BatteryCharging className="mr-1 h-3 w-3" />}
                    {cat.name}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              {partnerDetailQuery.data.partner.isEligibleForCollection &&
                (portalMode === 'citizen' ? (
                  <Link
                    to={`/dashboard/raise-request?partnerId=${encodeURIComponent(
                      partnerDetailQuery.data.partner.id,
                    )}`}
                    onClick={() => setDetailPartnerId(null)}
                  >
                    <Button>Raise Request With This Partner</Button>
                  </Link>
                ) : (
                  <Link to="/register" onClick={() => setDetailPartnerId(null)}>
                    <Button>Register to Request</Button>
                  </Link>
                ))}
              <Button variant="outline" onClick={() => setDetailPartnerId(null)}>
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
