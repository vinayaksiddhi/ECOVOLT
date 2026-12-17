import React, { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ApiError, fetchCurrentUser, syncCitizenProfile } from '../lib/api';
import { isSupabaseClientConfigured, supabase } from '../lib/supabase';
import type { AppUser } from '../types/auth';
import { AuthContext, type SignUpInput, type SignUpResult } from './authContextStore';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseClientConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  const hydrateUser = useCallback(async (activeSession: Session | null): Promise<AppUser | null> => {
    if (!activeSession?.access_token) {
      setUser(null);
      setAuthError(null);
      return null;
    }

    try {
      const { user: fetched } = await fetchCurrentUser(activeSession.access_token);
      setUser(fetched);
      setAuthError(null);
      return fetched;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'USER_NOT_SYNCED') {
        const metaName =
          typeof activeSession.user.user_metadata?.full_name === 'string'
            ? activeSession.user.user_metadata.full_name
            : activeSession.user.email?.split('@')[0] ?? 'Citizen User';
        const { user: synced } = await syncCitizenProfile(activeSession.access_token, {
          fullName: metaName,
        });
        setUser(synced);
        setAuthError(null);
        return synced;
      }

      const message = err instanceof Error ? err.message : 'Unable to verify user session.';
      setUser(null);
      setAuthError(message);
      return null;
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        await hydrateUser(data.session);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      await hydrateUser(nextSession);
      setIsLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [hydrateUser]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AppUser> => {
      if (!supabase) {
        throw new Error('Supabase Auth is not configured. Please check frontend/.env.');
      }

      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.session) {
        throw new Error(error?.message ?? 'Invalid email or password.');
      }

      setSession(data.session);
      const resolvedUser = await hydrateUser(data.session);
      if (!resolvedUser) {
        await supabase.auth.signOut();
        throw new Error('Unable to load your ECOVOLT account profile.');
      }
      return resolvedUser;
    },
    [hydrateUser],
  );

  const signUpCitizen = useCallback(async (input: SignUpInput): Promise<SignUpResult> => {
    if (!supabase) {
      throw new Error('Supabase Auth is not configured. Please check frontend/.env.');
    }

    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        emailRedirectTo: `${window.location.origin}/verify-email`,
        data: {
          full_name: input.fullName,
        },
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data.session) {
      return { requiresEmailConfirmation: true, user: null };
    }

    setSession(data.session);
    const { user: synced } = await syncCitizenProfile(data.session.access_token, {
      fullName: input.fullName,
      phone: input.phone,
      city: input.city,
      state: input.state,
    });
    setUser(synced);
    return { requiresEmailConfirmation: false, user: synced };
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setUser(null);
    setAuthError(null);
  }, []);

  const requestPasswordReset = useCallback(async (email: string): Promise<void> => {
    if (!supabase) {
      throw new Error('Supabase Auth is not configured. Please check frontend/.env.');
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      throw new Error(error.message);
    }
  }, []);

  const updatePassword = useCallback(async (newPassword: string): Promise<void> => {
    if (!supabase) {
      throw new Error('Supabase Auth is not configured. Please check frontend/.env.');
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error(error.message);
    }
  }, []);

  const resendConfirmationEmail = useCallback(async (email: string): Promise<void> => {
    if (!supabase) {
      throw new Error('Supabase Auth is not configured. Please check frontend/.env.');
    }

    const normalizedEmail = email.trim();
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: normalizedEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/verify-email`,
      },
    });

    if (error) {
      throw new Error(error.message);
    }
  }, []);

  const refreshUser = useCallback(async () => hydrateUser(session), [hydrateUser, session]);

  return (
    <AuthContext.Provider
      value={{
        session,
        accessToken: session?.access_token ?? null,
        user,
        isLoading,
        isSupabaseReady: isSupabaseClientConfigured,
        authError,
        signIn,
        signUpCitizen,
        signOut,
        requestPasswordReset,
        updatePassword,
        resendConfirmationEmail,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
