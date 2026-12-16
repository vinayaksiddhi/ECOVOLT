import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle } from 'lucide-react';
import { Button, Input, Modal, Select, Textarea, useToast } from '../ui';
import { useAuth } from '../../context/useAuth';
import {
  ApiError,
  scheduleRecyclerPickup,
  updateRecyclerDisposalRecord,
  updateRecyclerRequestStatus,
} from '../../lib/api';
import type { DisposalOutcome, RecyclerDisposalRequest } from '../../types/request';
import {
  ALL_DISPOSAL_OUTCOMES,
  DISPOSAL_OUTCOME_META,
  disposalRecordFormSchema,
  schedulePickupFormSchema,
  type DisposalRecordFormValues,
  type SchedulePickupFormValues,
} from './recyclerUtils';

function useInvalidateRecyclerQueries() {
  const queryClient = useQueryClient();
  return async (requestId: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['recycler-requests'] }),
      queryClient.invalidateQueries({ queryKey: ['recycler-dashboard-requests'] }),
      queryClient.invalidateQueries({ queryKey: ['recycler-request-detail', requestId] }),
      queryClient.invalidateQueries({ queryKey: ['recycler-schedules'] }),
      queryClient.invalidateQueries({ queryKey: ['recycler-dashboard-schedules'] }),
    ]);
  };
}

export function RejectRequestModal({
  request,
  isOpen,
  onClose,
}: {
  request: RecyclerDisposalRequest | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const invalidateAll = useInvalidateRecyclerQueries();

  const [reason, setReason] = useState('');
  const [remarks, setRemarks] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const lockRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setRemarks('');
      setErrorMsg(null);
    }
  }, [isOpen, request?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!request || lockRef.current || isSubmitting) return;
    if (!accessToken) {
      setErrorMsg('Session expired. Please sign in again.');
      return;
    }
    if (reason.trim().length < 5) {
      setErrorMsg('Provide a clear rejection reason (at least 5 characters).');
      return;
    }

    setErrorMsg(null);
    lockRef.current = true;
    setIsSubmitting(true);

    try {
      await updateRecyclerRequestStatus(accessToken, request.id, {
        status: 'REJECTED',
        rejectionReason: reason.trim(),
        remarks: remarks.trim() || undefined,
      });
      await invalidateAll(request.id);
      showToast(`Request ${request.requestNumber} rejected.`, 'info');
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to reject request.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      lockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen && Boolean(request)}
      onClose={onClose}
      title={`Reject Request ${request?.requestNumber ?? ''}`}
      description="Citizens receive this reason on their timeline and notification feed."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <Textarea
          label="Rejection Reason (required)"
          rows={3}
          placeholder="e.g. Swollen battery requires specialised hazmat pickup outside our area."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <Textarea
          label="Additional Remarks (optional)"
          rows={2}
          placeholder="Guidance for the citizen on alternative disposal options"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
        />

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" size="sm" isLoading={isSubmitting}>
            Confirm Rejection
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function SchedulePickupModal({
  request,
  isOpen,
  onClose,
}: {
  request: RecyclerDisposalRequest | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const invalidateAll = useInvalidateRecyclerQueries();

  const [submitError, setSubmitError] = useState<string | null>(null);
  const lockRef = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SchedulePickupFormValues>({
    resolver: zodResolver(schedulePickupFormSchema),
    defaultValues: {
      scheduledDate: '',
      timeSlot: '10:00 AM - 12:00 PM',
      collectorName: '',
      collectorPhone: '',
      vehicleInfo: '',
      notes: '',
    },
  });

  useEffect(() => {
    if (!isOpen || !request) return;
    setSubmitError(null);
    const existing = request.pickupSchedule;
    const defaultDate = existing
      ? existing.scheduledDate.slice(0, 10)
      : request.preferredDate.slice(0, 10);

    reset({
      scheduledDate: defaultDate,
      timeSlot: existing?.timeSlot ?? '10:00 AM - 12:00 PM',
      collectorName: existing?.collectorName ?? '',
      collectorPhone: existing?.collectorPhone ?? '',
      vehicleInfo: existing?.vehicleInfo ?? '',
      notes: existing?.notes ?? '',
    });
  }, [isOpen, request, reset]);

  const onSubmit = async (values: SchedulePickupFormValues) => {
    if (!request || lockRef.current || isSubmitting) return;
    if (!accessToken) {
      setSubmitError('Session expired. Please sign in again.');
      return;
    }

    setSubmitError(null);
    lockRef.current = true;

    try {
      await scheduleRecyclerPickup(accessToken, request.id, {
        scheduledDate: values.scheduledDate,
        timeSlot: values.timeSlot.trim(),
        collectorName: values.collectorName.trim(),
        collectorPhone: values.collectorPhone.trim(),
        vehicleInfo: values.vehicleInfo.trim() || null,
        notes: values.notes.trim() || null,
      });
      await invalidateAll(request.id);
      showToast(
        request.pickupSchedule
          ? `Pickup rescheduled for ${request.requestNumber}.`
          : `Pickup scheduled for ${request.requestNumber}.`,
        'success',
      );
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to save pickup schedule.';
      setSubmitError(msg);
      showToast(msg, 'error');
    } finally {
      lockRef.current = false;
    }
  };

  const isReschedule = Boolean(request?.pickupSchedule);

  return (
    <Modal
      isOpen={isOpen && Boolean(request)}
      onClose={onClose}
      title={
        isReschedule
          ? `Reschedule Pickup (${request?.requestNumber ?? ''})`
          : `Schedule Doorstep Pickup (${request?.requestNumber ?? ''})`
      }
      description="Assign a date, time window, and verified collector for doorstep pickup."
    >
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Pickup Date"
            type="date"
            error={errors.scheduledDate?.message}
            {...register('scheduledDate')}
          />
          <Input
            label="Time Window"
            placeholder="10:00 AM - 12:00 PM"
            error={errors.timeSlot?.message}
            {...register('timeSlot')}
          />
          <Input
            label="Collector / Driver Name"
            placeholder="e.g. Ramesh Kumar"
            error={errors.collectorName?.message}
            {...register('collectorName')}
          />
          <Input
            label="Collector Phone"
            placeholder="+91 98765 43210"
            error={errors.collectorPhone?.message}
            {...register('collectorPhone')}
          />
        </div>

        <Input
          label="Vehicle Reference (optional)"
          placeholder="e.g. KA-01-EV-2026"
          error={errors.vehicleInfo?.message}
          {...register('vehicleInfo')}
        />
        <Textarea
          label="Pickup Instructions / Notes (optional)"
          rows={2}
          placeholder="Citizen landmark or handling instructions"
          error={errors.notes?.message}
          {...register('notes')}
        />

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" isLoading={isSubmitting}>
            {isReschedule ? 'Save Rescheduled Slot' : 'Confirm Pickup Schedule'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export type DisposalModalMode = 'CONFIRM_HANDOVER' | 'MARK_COMPLETED' | 'UPDATE_RECORD';

export function DisposalRecordModal({
  request,
  mode,
  isOpen,
  onClose,
}: {
  request: RecyclerDisposalRequest | null;
  mode: DisposalModalMode;
  isOpen: boolean;
  onClose: () => void;
}) {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const invalidateAll = useInvalidateRecyclerQueries();

  const [submitError, setSubmitError] = useState<string | null>(null);
  const lockRef = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DisposalRecordFormValues>({
    resolver: zodResolver(disposalRecordFormSchema),
    defaultValues: {
      actualQuantity: 1,
      weightKg: '',
      processingMethod: '',
      processingNotes: '',
      outcomeStatus: 'HANDED_OVER',
      referenceCode: '',
      remarks: '',
    },
  });

  useEffect(() => {
    if (!isOpen || !request) return;
    setSubmitError(null);
    const rec = request.disposalRecord;
    const defaultOutcome: DisposalOutcome =
      mode === 'MARK_COMPLETED'
        ? rec?.outcomeStatus &&
          rec.outcomeStatus !== 'HANDED_OVER' &&
          rec.outcomeStatus !== 'PROCESSING'
          ? rec.outcomeStatus
          : 'SAFELY_DISPOSED'
        : rec?.outcomeStatus ?? 'HANDED_OVER';

    reset({
      actualQuantity: rec?.actualQuantity ?? request.item.quantity,
      weightKg: rec?.weightKg != null ? String(rec.weightKg) : '',
      processingMethod: rec?.processingMethod ?? '',
      processingNotes: rec?.processingNotes ?? '',
      outcomeStatus: defaultOutcome,
      referenceCode: rec?.referenceCode ?? '',
      remarks: '',
    });
  }, [isOpen, request, mode, reset]);

  const onSubmit = async (values: DisposalRecordFormValues) => {
    if (!request || lockRef.current || isSubmitting) return;
    if (!accessToken) {
      setSubmitError('Session expired. Please sign in again.');
      return;
    }

    setSubmitError(null);
    lockRef.current = true;

    const details = {
      actualQuantity: Number(values.actualQuantity),
      weightKg: values.weightKg.trim() ? Number(values.weightKg.trim()) : null,
      processingMethod: values.processingMethod.trim() || null,
      processingNotes: values.processingNotes.trim() || null,
      outcomeStatus: values.outcomeStatus,
      referenceCode: values.referenceCode.trim() || null,
    };

    try {
      if (mode === 'UPDATE_RECORD') {
        await updateRecyclerDisposalRecord(accessToken, request.id, details);
        showToast(`Disposal record updated for ${request.requestNumber}.`, 'success');
      } else {
        await updateRecyclerRequestStatus(accessToken, request.id, {
          status: mode === 'MARK_COMPLETED' ? 'COMPLETED' : 'RECEIVED',
          remarks: values.remarks.trim() || undefined,
          disposalDetails: details,
        });
        showToast(
          mode === 'MARK_COMPLETED'
            ? `Request ${request.requestNumber} marked completed.`
            : `Physical handover confirmed for ${request.requestNumber}.`,
          'success',
        );
      }

      await invalidateAll(request.id);
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to save disposal record.';
      setSubmitError(msg);
      showToast(msg, 'error');
    } finally {
      lockRef.current = false;
    }
  };

  const modalTitle =
    mode === 'CONFIRM_HANDOVER'
      ? `Confirm Physical Handover (${request?.requestNumber ?? ''})`
      : mode === 'MARK_COMPLETED'
        ? `Complete Disposal & Log Record (${request?.requestNumber ?? ''})`
        : `Update Processing Details (${request?.requestNumber ?? ''})`;

  const outcomeOptions = ALL_DISPOSAL_OUTCOMES.map((outcome) => ({
    value: outcome,
    label: DISPOSAL_OUTCOME_META[outcome].label,
  }));

  return (
    <Modal
      isOpen={isOpen && Boolean(request)}
      onClose={onClose}
      size="lg"
      title={modalTitle}
      description="Only log measured weights and verified processing outcomes recorded by your facility."
    >
      <form
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        className="max-h-[75vh] space-y-4 overflow-y-auto pr-1"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            label="Actual Quantity Received"
            type="number"
            min={1}
            error={errors.actualQuantity?.message}
            {...register('actualQuantity')}
          />
          <Input
            label="Measured Weight kg (optional)"
            type="number"
            step="0.01"
            min={0}
            placeholder="Only if weighed"
            error={errors.weightKg?.message}
            {...register('weightKg')}
          />
          <Select
            label="Outcome Status"
            options={outcomeOptions}
            error={errors.outcomeStatus?.message}
            {...register('outcomeStatus')}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Processing Method"
            placeholder="e.g. Dismantling & authorised battery containment"
            error={errors.processingMethod?.message}
            {...register('processingMethod')}
          />
          <Input
            label="Manifest / Batch Reference (optional)"
            placeholder="e.g. MAN-BLR-2026-04"
            error={errors.referenceCode?.message}
            {...register('referenceCode')}
          />
        </div>

        <Textarea
          label="Processing Notes"
          rows={3}
          placeholder="Document verified inspection, dismantling, or recovery notes"
          error={errors.processingNotes?.message}
          {...register('processingNotes')}
        />

        {mode !== 'UPDATE_RECORD' && (
          <Textarea
            label="Timeline Remarks (optional)"
            rows={2}
            placeholder="Shown to the citizen in their Status History timeline"
            error={errors.remarks?.message}
            {...register('remarks')}
          />
        )}

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" isLoading={isSubmitting}>
            {mode === 'CONFIRM_HANDOVER'
              ? 'Confirm Receipt & Create Record'
              : mode === 'MARK_COMPLETED'
                ? 'Complete Disposal Request'
                : 'Save Processing Update'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
