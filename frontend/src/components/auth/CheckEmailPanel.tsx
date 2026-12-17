import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Mail, RefreshCw } from 'lucide-react';
import { Button, Input, useToast } from '../ui';
import { useAuth } from '../../context/useAuth';
import {
  classifyVerificationError,
  getResendCooldownRemaining,
  RESEND_COOLDOWN_SECONDS,
} from './verificationUtils';

interface CheckEmailPanelProps {
  initialEmail?: string;
  lockEmail?: boolean;
  title?: string;
  description?: string;
  onChangeEmail?: () => void;
}

export function CheckEmailPanel({
  initialEmail = '',
  lockEmail = false,
  title = 'Check your email to confirm your account',
  description = 'We sent a verification link from ECOVOLT. You must verify your email address before signing in.',
  onChangeEmail,
}: CheckEmailPanelProps) {
  const { resendConfirmationEmail, isSupabaseReady } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState(initialEmail);
  const [lastSentAtMs, setLastSentAtMs] = useState<number | null>(
    lockEmail && initialEmail ? Date.now() : null,
  );
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(() =>
    lockEmail && initialEmail ? RESEND_COOLDOWN_SECONDS : 0,
  );
  const [isSending, setIsSending] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [showAlreadyConfirmedHint, setShowAlreadyConfirmedHint] = useState(false);

  useEffect(() => {
    if (initialEmail) {
      setEmail(initialEmail);
    }
  }, [initialEmail]);

  useEffect(() => {
    if (!lastSentAtMs) {
      setCooldownRemaining(0);
      return;
    }

    const update = () => {
      const remaining = getResendCooldownRemaining(lastSentAtMs, Date.now());
      setCooldownRemaining(remaining);
    };

    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [lastSentAtMs]);

  const handleResend = async () => {
    const targetEmail = email.trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setResendError('Enter the registered email address you used during signup.');
      return;
    }
    if (cooldownRemaining > 0 || isSending) return;

    setIsSending(true);
    setResendError(null);
    setResendSuccess(null);
    setShowAlreadyConfirmedHint(false);

    try {
      await resendConfirmationEmail(targetEmail);
      const sentAt = Date.now();
      setLastSentAtMs(sentAt);
      setCooldownRemaining(RESEND_COOLDOWN_SECONDS);
      const msg = `A new confirmation email has been sent to ${targetEmail}.`;
      setResendSuccess(msg);
      showToast('Confirmation email sent.', 'success');
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Unable to resend confirmation email.';
      const classified = classifyVerificationError(raw);
      setResendError(classified.userMessage);
      if (classified.kind === 'already_confirmed') {
        setShowAlreadyConfirmedHint(true);
      }
      if (classified.kind === 'rate_limited') {
        const sentAt = Date.now();
        setLastSentAtMs(sentAt);
        setCooldownRemaining(RESEND_COOLDOWN_SECONDS);
      }
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-forest-100 bg-forest-50/70 p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest-950 text-lime-300">
            <Mail className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-charcoal-950">{title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-charcoal-700">{description}</p>
            {lockEmail && email && (
              <p className="mt-2.5 inline-flex max-w-full items-center break-all rounded-lg border border-forest-200 bg-white px-3 py-1 font-mono text-xs font-semibold text-forest-950">
                {email}
              </p>
            )}
          </div>
        </div>
      </div>

      {!lockEmail && (
        <Input
          label="Registered Email Address"
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      )}

      {resendSuccess && (
        <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>{resendSuccess}</span>
        </div>
      )}

      {resendError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1.5">
            <p>{resendError}</p>
            {showAlreadyConfirmedHint && (
              <Link to="/login" className="inline-block font-semibold underline">
                Go to Sign In
              </Link>
            )}
          </div>
        </div>
      )}

      <div className="space-y-2.5 pt-1">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          isLoading={isSending}
          disabled={!isSupabaseReady || cooldownRemaining > 0}
          onClick={() => void handleResend()}
        >
          <RefreshCw className="h-4 w-4" />
          {cooldownRemaining > 0
            ? `Resend Confirmation Email (${cooldownRemaining}s)`
            : 'Resend Confirmation Email'}
        </Button>

        <Link to="/login" className="block">
          <Button className="w-full">
            <ArrowLeft className="h-4 w-4" />
            Back to Sign In
          </Button>
        </Link>

        {onChangeEmail && (
          <button
            type="button"
            onClick={onChangeEmail}
            className="w-full pt-1 text-center text-xs font-medium text-charcoal-500 hover:text-charcoal-800 hover:underline"
          >
            Used the wrong email address? Register again
          </button>
        )}
      </div>

      <p className="text-center text-xs text-charcoal-500">
        Did not receive the email? Check your spam/promotions folder or wait for the 60-second
        cooldown before resending.
      </p>
    </div>
  );
}
