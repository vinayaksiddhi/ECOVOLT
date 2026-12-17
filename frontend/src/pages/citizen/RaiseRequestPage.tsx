import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BatteryCharging,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { ImageUploadField } from '../../components/items/ImageUploadField';
import { LocationPickerMap } from '../../components/maps/LocationPickerMap';
import {
  filterEligiblePartnersForCategory,
  getSupportedCollectionModes,
  getTodayDateInputValue,
  itemDetailsStepSchema,
  locationStepSchema,
  partnerAndScheduleStepSchema,
} from '../../components/citizen/wizardUtils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import {
  createDisposalRequest,
  createEwasteItem,
  fetchCategories,
  fetchMyItems,
  fetchPartners,
} from '../../lib/api';
import type { ItemCondition } from '../../types/item';
import type { CollectionMode, DisposalRequest } from '../../types/request';

type WizardStep = 1 | 2 | 3 | 4 | 5;

const STEP_LABELS: Array<{ step: WizardStep; title: string }> = [
  { step: 1, title: 'Category & Guide' },
  { step: 2, title: 'Item & Photo' },
  { step: 3, title: 'Location' },
  { step: 4, title: 'Verified Partner' },
  { step: 5, title: 'Review & Submit' },
];

const CONDITION_OPTIONS: Array<{ value: ItemCondition; label: string }> = [
  { value: 'WORKING', label: 'Working (Reusable / Functional)' },
  { value: 'PARTIALLY_WORKING', label: 'Partially Working (Minor Defect)' },
  { value: 'NON_WORKING', label: 'Non-Working (Dead / Obsolete)' },
  { value: 'DAMAGED', label: 'Damaged (Cracked / Broken / Swollen)' },
];

export function RaiseRequestPage() {
  const { accessToken, user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const initialCategoryId = searchParams.get('categoryId') ?? '';
  const initialPartnerId = searchParams.get('partnerId') ?? '';

  const [step, setStep] = useState<WizardStep>(1);
  const [itemSourceMode, setItemSourceMode] = useState<'new' | 'existing'>('new');
  const [selectedExistingItemId, setSelectedExistingItemId] = useState<string>('');
  const [createdItemId, setCreatedItemId] = useState<string | null>(null);

  // Step 1
  const [categoryId, setCategoryId] = useState<string>(initialCategoryId);

  // Step 2
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState<string>('1');
  const [condition, setCondition] = useState<ItemCondition>('NON_WORKING');
  const [description, setDescription] = useState('');
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Step 3
  const defaultProfileAddress = [user?.profile?.addressLine, user?.profile?.city]
    .filter(Boolean)
    .join(', ');
  const [approxAddress, setApproxAddress] = useState(defaultProfileAddress);
  const [latitude, setLatitude] = useState<number | null>(user?.profile?.latitude ?? null);
  const [longitude, setLongitude] = useState<number | null>(user?.profile?.longitude ?? null);

  // Step 4
  const [partnerId, setPartnerId] = useState<string>(initialPartnerId);
  const [collectionMode, setCollectionMode] = useState<CollectionMode>('DROPOFF');
  const [preferredDate, setPreferredDate] = useState<string>(getTodayDateInputValue());
  const [pickupAddress, setPickupAddress] = useState<string>('');
  const [userNotes, setUserNotes] = useState<string>('');

  // Validation & submission
  const [stepError, setStepError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const [submittedRequest, setSubmittedRequest] = useState<DisposalRequest | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['categories-wizard'],
    queryFn: () => fetchCategories(),
  });

  const myItemsQuery = useQuery({
    queryKey: ['my-items-available'],
    queryFn: () => fetchMyItems(accessToken!, { limit: 50 }),
    enabled: Boolean(accessToken),
  });

  const categories = useMemo(
    () => categoriesQuery.data?.categories ?? [],
    [categoriesQuery.data?.categories],
  );
  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? null,
    [categories, categoryId],
  );

  const availableExistingItems = useMemo(
    () => (myItemsQuery.data?.items ?? []).filter((item) => item.requestCount === 0),
    [myItemsQuery.data?.items],
  );

  const selectedExistingItem = useMemo(
    () => availableExistingItems.find((i) => i.id === selectedExistingItemId) ?? null,
    [availableExistingItems, selectedExistingItemId],
  );

  const effectiveCategoryId =
    itemSourceMode === 'existing' && selectedExistingItem
      ? selectedExistingItem.categoryId
      : categoryId;

  const effectiveCategory = useMemo(
    () => categories.find((c) => c.id === effectiveCategoryId) ?? selectedCategory,
    [categories, effectiveCategoryId, selectedCategory],
  );

  const partnersQuery = useQuery({
    queryKey: ['verified-partners-for-category', effectiveCategoryId],
    queryFn: () =>
      fetchPartners({
        categoryId: effectiveCategoryId,
        verifiedOnly: true,
        includeDemo: true,
        limit: 50,
      }),
    enabled: Boolean(effectiveCategoryId),
  });

  const eligiblePartners = useMemo(
    () =>
      filterEligiblePartnersForCategory(
        partnersQuery.data?.partners ?? [],
        effectiveCategoryId,
      ),
    [partnersQuery.data?.partners, effectiveCategoryId],
  );

  const selectedPartner = useMemo(
    () => eligiblePartners.find((p) => p.id === partnerId) ?? null,
    [eligiblePartners, partnerId],
  );

  const supportedModes = useMemo(
    () => getSupportedCollectionModes(selectedPartner),
    [selectedPartner],
  );

  // Sync collection mode when partner changes
  useEffect(() => {
    if (!selectedPartner) return;
    if (!supportedModes.includes(collectionMode)) {
      if (supportedModes.length > 0) {
        setCollectionMode(supportedModes[0]);
      }
    }
  }, [selectedPartner, supportedModes, collectionMode]);

  // Pre-fill pickupAddress from Step 3 approxAddress when switching to PICKUP
  useEffect(() => {
    if (collectionMode === 'PICKUP' && !pickupAddress.trim() && approxAddress.trim()) {
      setPickupAddress(approxAddress.trim());
    }
  }, [collectionMode, pickupAddress, approxAddress]);

  const clearErrors = () => {
    setStepError(null);
    setFieldErrors({});
  };

  const handleNext = () => {
    clearErrors();

    if (step === 1) {
      if (itemSourceMode === 'existing') {
        if (!selectedExistingItem) {
          setStepError('Please select one of your registered items or switch to Register New Item.');
          return;
        }
        setStep(4);
        return;
      }

      if (!categoryId) {
        setStepError('Please select an e-waste category before continuing.');
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      const parsed = itemDetailsStepSchema.safeParse({
        itemName,
        quantity,
        condition,
        description,
      });
      if (!parsed.success) {
        const errs: Record<string, string> = {};
        const flat = parsed.error.flatten().fieldErrors;
        if (flat.itemName?.[0]) errs.itemName = flat.itemName[0];
        if (flat.quantity?.[0]) errs.quantity = flat.quantity[0];
        if (flat.condition?.[0]) errs.condition = flat.condition[0];
        if (flat.description?.[0]) errs.description = flat.description[0];
        setFieldErrors(errs);
        setStepError('Please fix the highlighted item details before continuing.');
        return;
      }
      setStep(3);
      return;
    }

    if (step === 3) {
      const parsed = locationStepSchema.safeParse({
        approxAddress,
        latitude,
        longitude,
      });
      if (!parsed.success) {
        const flat = parsed.error.flatten().fieldErrors;
        setFieldErrors({
          ...(flat.approxAddress?.[0] ? { approxAddress: flat.approxAddress[0] } : {}),
        });
        setStepError(
          flat.approxAddress?.[0] ?? flat.latitude?.[0] ?? 'Please provide an approximate address.',
        );
        return;
      }
      setStep(4);
      return;
    }

    if (step === 4) {
      if (!selectedPartner) {
        setStepError('Please select an eligible verified partner.');
        return;
      }
      if (!supportedModes.includes(collectionMode)) {
        setStepError('Selected partner does not support this collection mode.');
        return;
      }

      const parsed = partnerAndScheduleStepSchema.safeParse({
        partnerId: selectedPartner.id,
        collectionMode,
        preferredDate,
        pickupAddress: collectionMode === 'PICKUP' ? pickupAddress : '',
        userNotes,
      });

      if (!parsed.success) {
        const flat = parsed.error.flatten().fieldErrors;
        const errs: Record<string, string> = {};
        if (flat.preferredDate?.[0]) errs.preferredDate = flat.preferredDate[0];
        if (flat.pickupAddress?.[0]) errs.pickupAddress = flat.pickupAddress[0];
        if (flat.userNotes?.[0]) errs.userNotes = flat.userNotes[0];
        setFieldErrors(errs);
        setStepError(
          flat.preferredDate?.[0] ??
            flat.pickupAddress?.[0] ??
            'Please verify partner and schedule details.',
        );
        return;
      }
      setStep(5);
    }
  };

  const handleBack = () => {
    clearErrors();
    if (step === 4 && itemSourceMode === 'existing') {
      setStep(1);
      return;
    }
    if (step > 1) {
      setStep((s) => (s - 1) as WizardStep);
    }
  };

  const handleSubmitRequest = async () => {
    if (submitLockRef.current || isSubmitting) return;
    if (!accessToken) {
      setStepError('Your session expired. Please sign in again.');
      return;
    }
    if (!selectedPartner) {
      setStepError('Please select an eligible verified partner.');
      return;
    }

    clearErrors();
    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      let targetItemId =
        itemSourceMode === 'existing' ? selectedExistingItem?.id ?? null : createdItemId;

      if (!targetItemId) {
        const createdItemRes = await createEwasteItem(accessToken, {
          categoryId,
          itemName: itemName.trim(),
          quantity: Number(quantity),
          description: description.trim(),
          condition,
          imagePath,
          approxAddress: approxAddress.trim(),
          latitude,
          longitude,
        });
        targetItemId = createdItemRes.item.id;
        setCreatedItemId(targetItemId);
      }

      const requestRes = await createDisposalRequest(accessToken, {
        itemId: targetItemId,
        partnerId: selectedPartner.id,
        collectionMode,
        preferredDate,
        pickupAddress: collectionMode === 'PICKUP' ? pickupAddress.trim() : null,
        latitude: collectionMode === 'PICKUP' ? latitude : null,
        longitude: collectionMode === 'PICKUP' ? longitude : null,
        userNotes: userNotes.trim() || null,
      });

      setSubmittedRequest(requestRes.request);
      void queryClient.invalidateQueries({ queryKey: ['my-items'] });
      void queryClient.invalidateQueries({ queryKey: ['my-items-available'] });
      void queryClient.invalidateQueries({ queryKey: ['my-requests'] });
      void queryClient.invalidateQueries({ queryKey: ['citizen-dashboard-requests'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      showToast(`Disposal request ${requestRes.request.requestNumber} submitted.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit disposal request.';
      setStepError(msg);
      showToast(msg, 'error');
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const resetWizard = () => {
    setSubmittedRequest(null);
    setCreatedItemId(null);
    setStep(1);
    setItemSourceMode('new');
    setSelectedExistingItemId('');
    setCategoryId('');
    setItemName('');
    setQuantity('1');
    setCondition('NON_WORKING');
    setDescription('');
    setImagePath(null);
    setPreviewUrl(null);
    setPartnerId('');
    setPickupAddress('');
    setUserNotes('');
    setPreferredDate(getTodayDateInputValue());
    clearErrors();
  };

  if (submittedRequest) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Card padding="lg" className="border-emerald-200 bg-white">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="info">{submittedRequest.status}</Badge>
                <span className="text-xs font-semibold text-charcoal-500">
                  Reference: {submittedRequest.requestNumber}
                </span>
              </div>
              <h1 className="mt-2 text-2xl font-bold text-charcoal-900">
                Disposal Request Submitted
              </h1>
              <p className="mt-1 text-sm text-charcoal-700">
                Your request has been sent to{' '}
                <strong>{submittedRequest.partner.organizationName}</strong> for review. Your item is{' '}
                <strong>not marked as recycled yet</strong>—statuses update as the partner reviews,
                schedules collection, and confirms handover.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-3 rounded-xl border border-surface-border bg-surface-canvas p-4 text-xs sm:grid-cols-2">
            <div>
              <p className="font-semibold text-charcoal-900">Item</p>
              <p className="mt-0.5 text-charcoal-700">
                {submittedRequest.item.itemName} (Qty {submittedRequest.item.quantity})
              </p>
            </div>
            <div>
              <p className="font-semibold text-charcoal-900">Category</p>
              <p className="mt-0.5 text-charcoal-700">{submittedRequest.item.category.name}</p>
            </div>
            <div>
              <p className="font-semibold text-charcoal-900">Collection Mode</p>
              <p className="mt-0.5 text-charcoal-700">{submittedRequest.collectionMode}</p>
            </div>
            <div>
              <p className="font-semibold text-charcoal-900">Preferred Date</p>
              <p className="mt-0.5 text-charcoal-700">
                {submittedRequest.preferredDate.slice(0, 10)}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link to={`/dashboard/requests/${encodeURIComponent(submittedRequest.id)}`}>
              <Button>
                View Request Details
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/dashboard/requests">
              <Button variant="outline">Go to My Requests</Button>
            </Link>
            <Button variant="ghost" onClick={resetWizard}>
              Raise Another Request
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Badge tone="forest">Citizen Disposal Wizard</Badge>
        <h1 className="mt-2 text-2xl font-bold text-charcoal-900">Raise Disposal Request</h1>
        <p className="mt-1 text-sm text-charcoal-600">
          Register your electronic item, confirm safe preparation, choose an eligible verified
          partner, and submit your disposal request.
        </p>
      </div>

      {/* Stepper */}
      <nav aria-label="Wizard progress" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {STEP_LABELS.map((item) => {
          const isSkipped =
            itemSourceMode === 'existing' && (item.step === 2 || item.step === 3);
          const isCurrent = step === item.step;
          const isCompleted = step > item.step && !isSkipped;
          return (
            <div
              key={item.step}
              className={`rounded-xl border px-3 py-2.5 text-xs ${
                isCurrent
                  ? 'border-forest-900 bg-forest-900 text-white'
                  : isCompleted
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : isSkipped
                      ? 'border-surface-border bg-surface-muted text-charcoal-500 opacity-60'
                      : 'border-surface-border bg-white text-charcoal-700'
              }`}
            >
              <span className="block text-[10px] font-bold uppercase tracking-wider opacity-80">
                Step {item.step}
              </span>
              <span className="mt-0.5 block font-semibold">{item.title}</span>
            </div>
          );
        })}
      </nav>

      {stepError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          <span>{stepError}</span>
        </div>
      )}

      {/* STEP 1 */}
      {step === 1 && (
        <Card className="space-y-6">
          <div className="flex flex-wrap gap-2 border-b border-surface-border pb-4">
            <Button
              type="button"
              size="sm"
              variant={itemSourceMode === 'new' ? 'primary' : 'outline'}
              onClick={() => {
                setItemSourceMode('new');
                clearErrors();
              }}
            >
              Register New E-Waste Item
            </Button>
            <Button
              type="button"
              size="sm"
              variant={itemSourceMode === 'existing' ? 'primary' : 'outline'}
              onClick={() => {
                setItemSourceMode('existing');
                clearErrors();
              }}
            >
              Use Existing Item ({availableExistingItems.length})
            </Button>
          </div>

          {itemSourceMode === 'existing' ? (
            myItemsQuery.isLoading ? (
              <Skeleton className="h-28 w-full" />
            ) : availableExistingItems.length === 0 ? (
              <EmptyState
                title="No unrequested registered items"
                description="All your registered items already have requests, or you haven't registered an item yet."
                action={
                  <Button variant="outline" onClick={() => setItemSourceMode('new')}>
                    Register a New Item
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                <p className="text-sm font-medium text-charcoal-900">
                  Select an unlinked item to request disposal:
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {availableExistingItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedExistingItemId(item.id);
                        setApproxAddress(item.approxAddress);
                        setLatitude(item.latitude);
                        setLongitude(item.longitude);
                        clearErrors();
                      }}
                      className={`rounded-xl border p-4 text-left transition-colors ${
                        selectedExistingItemId === item.id
                          ? 'border-forest-900 bg-forest-50/70 ring-2 ring-forest-700/20'
                          : 'border-surface-border bg-white hover:bg-surface-canvas'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone={item.category.isBatteryCategory ? 'danger' : 'forest'}>
                          {item.category.name}
                        </Badge>
                        <span className="text-xs text-charcoal-500">Qty {item.quantity}</span>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-charcoal-900">{item.itemName}</p>
                      <p className="mt-1 text-xs text-charcoal-600">{item.approxAddress}</p>
                    </button>
                  ))}
                </div>
              </div>
            )
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-charcoal-900">
                  1. Select E-Waste Category
                </h2>
                <p className="mt-0.5 text-xs text-charcoal-500">
                  Categories are loaded from PostgreSQL with item-specific safe handling steps.
                </p>
              </div>

              {categoriesQuery.isLoading ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : categoriesQuery.isError ? (
                <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                  <span>Unable to load e-waste categories.</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void categoriesQuery.refetch()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </Button>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {categories.map((cat) => {
                    const selected = categoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setCategoryId(cat.id);
                          setPartnerId('');
                          clearErrors();
                        }}
                        className={`rounded-xl border p-4 text-left transition-colors ${
                          selected
                            ? cat.isBatteryCategory
                              ? 'border-red-600 bg-red-50/70 ring-2 ring-red-500/20'
                              : 'border-forest-900 bg-forest-50/70 ring-2 ring-forest-700/20'
                            : 'border-surface-border bg-white hover:bg-surface-canvas'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-charcoal-900">{cat.name}</span>
                          {cat.isBatteryCategory && (
                            <Badge tone="danger">
                              <BatteryCharging className="mr-1 h-3 w-3" />
                              Battery Pathway
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs text-charcoal-600">{cat.description}</p>
                        <p className="mt-2 text-[11px] font-medium text-forest-900">
                          {cat.verifiedPartnerCount} verified partner(s) accepting
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {effectiveCategory && (
            <div
              className={`rounded-xl border p-4 ${
                effectiveCategory.isBatteryCategory
                  ? 'border-red-300 bg-red-50/80'
                  : 'border-forest-100 bg-forest-50/50'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {effectiveCategory.isBatteryCategory ? (
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
                ) : (
                  <ClipboardCheck className="mt-0.5 h-5 w-5 shrink-0 text-forest-900" />
                )}
                <div className="space-y-1.5 text-xs">
                  <p className="font-bold text-charcoal-900">
                    {effectiveCategory.isBatteryCategory
                      ? 'Separate Battery Disposal Pathway Required'
                      : `Preparation Guidance for ${effectiveCategory.name}`}
                  </p>
                  <p className="text-charcoal-800">
                    <strong>Handling:</strong> {effectiveCategory.handlingInstructions}
                  </p>
                  <p className="text-charcoal-800">
                    <strong>Preparation:</strong> {effectiveCategory.preparationSteps}
                  </p>
                  <p className="text-charcoal-800">
                    <strong>Precautions:</strong> {effectiveCategory.specialPrecautions}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end border-t border-surface-border pt-4">
            <Button type="button" onClick={handleNext}>
              Continue
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <Card className="space-y-5">
          <div>
            <h2 className="text-base font-semibold text-charcoal-900">
              2. Item Details &amp; Secure Photo Upload
            </h2>
            <p className="mt-0.5 text-xs text-charcoal-500">
              Category: <strong>{selectedCategory?.name}</strong>
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Item Name / Model"
              placeholder="e.g., Dell Latitude E7470 or Anker 10000mAh Power Bank"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              error={fieldErrors.itemName}
            />
            <Input
              label="Quantity"
              type="number"
              min={1}
              max={1000}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              error={fieldErrors.quantity}
            />
          </div>

          <Select
            label="Physical Condition"
            value={condition}
            onChange={(e) => setCondition(e.target.value as ItemCondition)}
            options={CONDITION_OPTIONS}
            error={fieldErrors.condition}
          />

          <Textarea
            label="Item Description & Safety Notes"
            placeholder="Describe condition, accessories included, or damage (e.g., cracked screen, swollen battery)..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            error={fieldErrors.description}
          />

          <ImageUploadField
            accessToken={accessToken}
            imagePath={imagePath}
            previewUrl={previewUrl}
            onUploaded={({ imagePath: p, imageUrl: u }) => {
              setImagePath(p);
              setPreviewUrl(u);
            }}
            onCleared={() => {
              setImagePath(null);
              setPreviewUrl(null);
            }}
          />

          <div className="flex justify-between border-t border-surface-border pt-4">
            <Button type="button" variant="outline" onClick={handleBack}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button type="button" onClick={handleNext}>
              Continue
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 3 */}
      {step === 3 && (
        <Card className="space-y-5">
          <div>
            <h2 className="text-base font-semibold text-charcoal-900">
              3. Approximate Item Location
            </h2>
            <p className="mt-0.5 text-xs text-charcoal-500">
              Provide your locality or area for collection coordination. Map pinning is optional and
              only shared with your selected partner upon submission.
            </p>
          </div>

          <Input
            label="Approximate Address / Locality"
            placeholder="e.g., BMSIT&M Campus, Avalahalli, Yelahanka, Bengaluru"
            value={approxAddress}
            onChange={(e) => setApproxAddress(e.target.value)}
            error={fieldErrors.approxAddress}
          />

          <LocationPickerMap
            latitude={latitude}
            longitude={longitude}
            onChange={({ latitude: lat, longitude: lng }) => {
              setLatitude(lat);
              setLongitude(lng);
            }}
          />

          <div className="flex justify-between border-t border-surface-border pt-4">
            <Button type="button" variant="outline" onClick={handleBack}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button type="button" onClick={handleNext}>
              Continue
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 4 */}
      {step === 4 && (
        <Card className="space-y-6">
          <div>
            <h2 className="text-base font-semibold text-charcoal-900">
              4. Choose Eligible Verified Partner &amp; Collection Mode
            </h2>
            <p className="mt-0.5 text-xs text-charcoal-500">
              Only active verified partners accepting{' '}
              <strong>{effectiveCategory?.name ?? 'this category'}</strong> are eligible.
            </p>
          </div>

          {partnersQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : partnersQuery.isError ? (
            <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              <span>Unable to fetch verified partners for this category.</span>
              <Button size="sm" variant="outline" onClick={() => void partnersQuery.refetch()}>
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          ) : eligiblePartners.length === 0 ? (
            <EmptyState
              icon={<MapPin className="h-6 w-6" />}
              title="No verified partners currently accept this category"
              description="Try selecting another category or check back after an administrator verifies additional partners."
              action={
                <Button variant="outline" onClick={handleBack}>
                  Go Back
                </Button>
              }
            />
          ) : (
            <div className="grid gap-3">
              {eligiblePartners.map((partner) => {
                const isSelected = partner.id === partnerId;
                return (
                  <button
                    key={partner.id}
                    type="button"
                    onClick={() => {
                      setPartnerId(partner.id);
                      clearErrors();
                    }}
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      isSelected
                        ? 'border-forest-900 bg-forest-50/70 ring-2 ring-forest-700/20'
                        : 'border-surface-border bg-white hover:bg-surface-canvas'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="success">Verified Partner</Badge>
                        {partner.isDemo && <Badge tone="info">Demo Partner</Badge>}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {partner.supportsPickup && <Badge tone="forest">Pickup</Badge>}
                        {partner.supportsDropoff && <Badge tone="neutral">Drop-off</Badge>}
                      </div>
                    </div>
                    <p className="mt-2 text-sm font-bold text-charcoal-900">
                      {partner.organizationName}
                    </p>
                    <p className="mt-1 text-xs text-charcoal-600">
                      {partner.address}, {partner.city} • Service areas:{' '}
                      {partner.serviceAreas.join(', ') || partner.city}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {selectedPartner && (
            <div className="space-y-4 rounded-xl border border-surface-border bg-surface-canvas p-4">
              <div>
                <p className="text-sm font-semibold text-charcoal-900">Collection Mode</p>
                <div className="mt-2 flex flex-wrap gap-3">
                  {supportedModes.includes('PICKUP') && (
                    <Button
                      type="button"
                      size="sm"
                      variant={collectionMode === 'PICKUP' ? 'primary' : 'outline'}
                      onClick={() => setCollectionMode('PICKUP')}
                    >
                      <Truck className="h-4 w-4" />
                      Doorstep Pickup
                    </Button>
                  )}
                  {supportedModes.includes('DROPOFF') && (
                    <Button
                      type="button"
                      size="sm"
                      variant={collectionMode === 'DROPOFF' ? 'primary' : 'outline'}
                      onClick={() => setCollectionMode('DROPOFF')}
                    >
                      <Building2 className="h-4 w-4" />
                      Facility Drop-off
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Preferred Date"
                  type="date"
                  min={getTodayDateInputValue()}
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  error={fieldErrors.preferredDate}
                />
                {collectionMode === 'PICKUP' && (
                  <Input
                    label="Pickup Address"
                    placeholder="Street, landmark, gate instructions..."
                    value={pickupAddress}
                    onChange={(e) => setPickupAddress(e.target.value)}
                    error={fieldErrors.pickupAddress}
                  />
                )}
              </div>

              <Textarea
                label="Notes for Recycler (Optional)"
                rows={3}
                placeholder="Available timings, campus/gate directions, or handling notes..."
                value={userNotes}
                onChange={(e) => setUserNotes(e.target.value)}
                error={fieldErrors.userNotes}
              />
            </div>
          )}

          <div className="flex justify-between border-t border-surface-border pt-4">
            <Button type="button" variant="outline" onClick={handleBack}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button type="button" onClick={handleNext} disabled={!selectedPartner}>
              Review Request
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 5 */}
      {step === 5 && (
        <Card className="space-y-6">
          <div>
            <h2 className="text-base font-semibold text-charcoal-900">
              5. Review &amp; Submit Disposal Request
            </h2>
            <p className="mt-0.5 text-xs text-charcoal-500">
              Verify all details before submitting. Requests begin in <code>SUBMITTED</code> status
              for partner review.
            </p>
          </div>

          <div className="grid gap-4 rounded-xl border border-surface-border bg-surface-canvas p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                Category
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-charcoal-900">{effectiveCategory?.name}</span>
                {effectiveCategory?.isBatteryCategory && (
                  <Badge tone="danger">Separate Battery Pathway</Badge>
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                Item &amp; Condition
              </p>
              <p className="mt-1 font-semibold text-charcoal-900">
                {itemSourceMode === 'existing' && selectedExistingItem
                  ? `${selectedExistingItem.itemName} (Qty ${selectedExistingItem.quantity})`
                  : `${itemName} (Qty ${quantity})`}
              </p>
              <p className="text-xs text-charcoal-600">
                {itemSourceMode === 'existing' && selectedExistingItem
                  ? selectedExistingItem.condition
                  : condition}
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                Approximate Location
              </p>
              <p className="mt-1 text-charcoal-800">{approxAddress}</p>
              <p className="text-xs text-charcoal-500">
                {latitude !== null && longitude !== null
                  ? `Map pin: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
                  : 'No map pin attached'}
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                Selected Partner &amp; Schedule
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-charcoal-900">
                  {selectedPartner?.organizationName}
                </span>
                {selectedPartner?.isDemo && <Badge tone="info">Demo Partner</Badge>}
              </div>
              <p className="mt-0.5 text-xs text-charcoal-700">
                {collectionMode === 'PICKUP' ? 'Doorstep Pickup' : 'Facility Drop-off'} •{' '}
                {preferredDate}
              </p>
              {collectionMode === 'PICKUP' && (
                <p className="text-xs text-charcoal-600">Pickup address: {pickupAddress}</p>
              )}
            </div>

            {previewUrl && (
              <div className="sm:col-span-2">
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-charcoal-500">
                  Uploaded Photo Preview
                </p>
                <img
                  src={previewUrl}
                  alt="Item preview"
                  className="h-24 w-24 rounded-lg border border-surface-border object-cover"
                />
              </div>
            )}
          </div>

          <div className="flex justify-between border-t border-surface-border pt-4">
            <Button type="button" variant="outline" onClick={handleBack} disabled={isSubmitting}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button type="button" onClick={() => void handleSubmitRequest()} isLoading={isSubmitting}>
              Submit Disposal Request
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
