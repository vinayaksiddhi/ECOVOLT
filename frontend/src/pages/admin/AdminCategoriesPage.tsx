import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  BatteryCharging,
  Edit3,
  FolderTree,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  adminCategoryFormSchema,
  slugifyCategoryName,
  type AdminCategoryFormValues,
} from '../../components/admin/adminUtils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from '../../components/ui';
import { useAuth } from '../../context/useAuth';
import {
  ApiError,
  createAdminCategory,
  fetchAdminCategories,
  updateAdminCategory,
} from '../../lib/api';
import type { AdminCategoryRow } from '../../types/admin';

export function AdminCategoriesPage() {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'true' | 'false'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AdminCategoryRow | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const lockRef = useRef(false);

  const categoriesQuery = useQuery({
    queryKey: ['admin-categories', activeFilter, search.trim()],
    queryFn: () =>
      fetchAdminCategories(accessToken!, {
        isActive: activeFilter === 'all' ? undefined : activeFilter === 'true',
        search: search.trim() || undefined,
      }),
    enabled: Boolean(accessToken),
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<AdminCategoryFormValues>({
    resolver: zodResolver(adminCategoryFormSchema),
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      isBatteryCategory: false,
      handlingInstructions: '',
      preparationSteps: '',
      disposalRoute: '',
      specialPrecautions: '',
      isActive: true,
      sortOrder: 0,
    },
  });

  const watchedName = watch('name');

  useEffect(() => {
    if (!modalOpen) return;
    setSaveError(null);
    if (editingCategory) {
      reset({
        name: editingCategory.name,
        slug: editingCategory.slug,
        description: editingCategory.description,
        isBatteryCategory: editingCategory.isBatteryCategory,
        handlingInstructions: editingCategory.handlingInstructions,
        preparationSteps: editingCategory.preparationSteps,
        disposalRoute: editingCategory.disposalRoute,
        specialPrecautions: editingCategory.specialPrecautions,
        isActive: editingCategory.isActive,
        sortOrder: editingCategory.sortOrder,
      });
    } else {
      reset({
        name: '',
        slug: '',
        description: '',
        isBatteryCategory: false,
        handlingInstructions: '',
        preparationSteps: '',
        disposalRoute: '',
        specialPrecautions: '',
        isActive: true,
        sortOrder: (categoriesQuery.data?.categories.length ?? 0) + 1,
      });
    }
  }, [modalOpen, editingCategory, reset, categoriesQuery.data?.categories.length]);

  const invalidateCategories = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] }),
      queryClient.invalidateQueries({ queryKey: ['categories'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-analytics'] }),
    ]);
  };

  const handleToggleActive = async (cat: AdminCategoryRow) => {
    if (!accessToken || togglingId) return;
    setTogglingId(cat.id);
    try {
      await updateAdminCategory(accessToken, cat.id, { isActive: !cat.isActive });
      await invalidateCategories();
      showToast(
        `${cat.name} marked ${cat.isActive ? 'inactive' : 'active'}.`,
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to toggle category status.',
        'error',
      );
    } finally {
      setTogglingId(null);
    }
  };

  const onSubmit = async (values: AdminCategoryFormValues) => {
    if (lockRef.current || isSubmitting || !accessToken) return;
    setSaveError(null);
    lockRef.current = true;

    const payload = {
      name: values.name.trim(),
      slug: values.slug.trim().toLowerCase(),
      description: values.description.trim(),
      isBatteryCategory: values.isBatteryCategory,
      handlingInstructions: values.handlingInstructions.trim(),
      preparationSteps: values.preparationSteps.trim(),
      disposalRoute: values.disposalRoute.trim(),
      specialPrecautions: values.specialPrecautions.trim(),
      isActive: values.isActive,
      sortOrder: Number(values.sortOrder),
    };

    try {
      if (editingCategory) {
        await updateAdminCategory(accessToken, editingCategory.id, payload);
        showToast(`Category "${payload.name}" updated.`, 'success');
      } else {
        await createAdminCategory(accessToken, payload);
        showToast(`Category "${payload.name}" created.`, 'success');
      }
      await invalidateCategories();
      setModalOpen(false);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to save category.';
      setSaveError(msg);
      showToast(msg, 'error');
    } finally {
      lockRef.current = false;
    }
  };

  const categories = categoriesQuery.data?.categories ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-charcoal-900">Category Management</h2>
          <p className="mt-1 text-sm text-charcoal-600">
            Configure supported e-waste categories, disposal guide instructions, and separate battery pathway flags.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditingCategory(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Category
        </Button>
      </div>

      <Card className="grid gap-3 md:grid-cols-3">
        <div className="md:col-span-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-charcoal-400" />
            <Input
              aria-label="Search categories"
              placeholder="Search by category name, slug, or description..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <Select
          aria-label="Filter category status"
          value={activeFilter}
          onChange={(e) => setActiveFilter(e.target.value as 'all' | 'true' | 'false')}
          options={[
            { value: 'all', label: 'All Categories' },
            { value: 'true', label: 'Active Only' },
            { value: 'false', label: 'Inactive Only' },
          ]}
        />
      </Card>

      {categoriesQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Card key={idx}>
              <Skeleton className="h-6 w-48" />
              <Skeleton className="mt-2 h-14 w-full" />
            </Card>
          ))}
        </div>
      ) : categoriesQuery.error ? (
        <Card className="border-red-200 bg-red-50">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 text-red-700" />
              <div>
                <h3 className="text-sm font-semibold text-red-900">Unable to load categories</h3>
                <p className="mt-1 text-sm text-red-800">
                  {categoriesQuery.error instanceof Error
                    ? categoriesQuery.error.message
                    : 'Please try again.'}
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => void categoriesQuery.refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        </Card>
      ) : categories.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FolderTree className="h-6 w-6" />}
            title="No matching categories"
            description="Adjust search or filters, or create a new e-waste category."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {categories.map((cat) => (
            <Card key={cat.id} className="space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-charcoal-400">
                      #{cat.sortOrder}
                    </span>
                    <h3 className="text-base font-bold text-charcoal-900">{cat.name}</h3>
                    <span className="rounded bg-surface-canvas px-2 py-0.5 font-mono text-xs text-charcoal-600">
                      {cat.slug}
                    </span>
                    <Badge tone={cat.isActive ? 'success' : 'neutral'}>
                      {cat.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                    {cat.isBatteryCategory && (
                      <Badge tone="warning">
                        <BatteryCharging className="mr-1 inline h-3 w-3" />
                        Battery Pathway
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-charcoal-700">{cat.description}</p>
                  {cat._count && (
                    <p className="text-xs text-charcoal-500">
                      Registered items: <strong>{cat._count.items}</strong> • Supporting partners:{' '}
                      <strong>{cat._count.partnerCategories}</strong>
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingCategory(cat);
                      setModalOpen(true);
                    }}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    isLoading={togglingId === cat.id}
                    onClick={() => void handleToggleActive(cat)}
                  >
                    {cat.isActive ? 'Disable' : 'Enable'}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        size="lg"
        title={editingCategory ? `Edit Category: ${editingCategory.name}` : 'Create E-Waste Category'}
        description="Updates Disposal Guide content and item/partner category selectors."
      >
        <form
          onSubmit={(e) => void handleSubmit(onSubmit)(e)}
          className="max-h-[75vh] space-y-4 overflow-y-auto pr-1"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Category Name"
              error={errors.name?.message}
              {...register('name')}
            />
            <div>
              <Input
                label="URL Slug (kebab-case)"
                error={errors.slug?.message}
                {...register('slug')}
              />
              {!editingCategory && (
                <button
                  type="button"
                  onClick={() =>
                    setValue('slug', slugifyCategoryName(watchedName), { shouldValidate: true })
                  }
                  className="mt-1 text-xs font-medium text-forest-900 hover:underline"
                >
                  Auto-generate slug from name
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Display Order"
              type="number"
              min={0}
              error={errors.sortOrder?.message}
              {...register('sortOrder')}
            />
            <label className="flex items-center gap-2 self-end rounded-lg border border-surface-border bg-surface-canvas px-3 py-2.5 text-xs font-medium text-charcoal-800">
              <input
                type="checkbox"
                className="h-4 w-4 rounded text-forest-900"
                {...register('isBatteryCategory')}
              />
              Separate Battery Pathway
            </label>
            <label className="flex items-center gap-2 self-end rounded-lg border border-surface-border bg-surface-canvas px-3 py-2.5 text-xs font-medium text-charcoal-800">
              <input
                type="checkbox"
                className="h-4 w-4 rounded text-forest-900"
                {...register('isActive')}
              />
              Visible & Active
            </label>
          </div>

          <Textarea
            label="Overview Description"
            rows={2}
            error={errors.description?.message}
            {...register('description')}
          />
          <Textarea
            label="Safe Handling Instructions"
            rows={2}
            error={errors.handlingInstructions?.message}
            {...register('handlingInstructions')}
          />
          <Textarea
            label="Preparation Before Disposal"
            rows={2}
            error={errors.preparationSteps?.message}
            {...register('preparationSteps')}
          />
          <Textarea
            label="Authorised Disposal Route"
            rows={2}
            error={errors.disposalRoute?.message}
            {...register('disposalRoute')}
          />
          <Textarea
            label="Special Precautions / Hazards"
            rows={2}
            error={errors.specialPrecautions?.message}
            {...register('specialPrecautions')}
          />

          {saveError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSubmitting}>
              {editingCategory ? 'Save Changes' : 'Create Category'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
