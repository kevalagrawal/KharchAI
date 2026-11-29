import { useCallback, useEffect, useMemo, useState } from 'react';
import { profileService } from '../services';
import { supabase } from '../services/supabase';
import { AuthContext } from './contexts';

/**
 * Owns the Supabase session and the user's profile (currency, name).
 * Supabase persists the session in storage, so auth survives refreshes.
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setInitializing(false);
    });

    // Keep this callback synchronous: awaiting Supabase calls here can deadlock.
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === 'PASSWORD_RECOVERY') setIsPasswordRecovery(true);
      if (event === 'SIGNED_OUT') {
        setProfile(null);
        setIsPasswordRecovery(false);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user?.id;

  const loadProfile = useCallback(async () => {
    try {
      setProfileError(null);
      setProfile(await profileService.me());
    } catch (err) {
      setProfileError(err);
    }
  }, []);

  // Fetch the profile whenever the signed-in user changes.
  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    profileService.me().then(
      (data) => {
        if (cancelled) return;
        setProfile(data);
        setProfileError(null);
      },
      (err) => !cancelled && setProfileError(err),
    );
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      profileError,
      currency: profile?.currency ?? 'INR',
      initializing,
      isAuthenticated: Boolean(session),
      isPasswordRecovery,
      setProfile,
      reloadProfile: loadProfile,
      clearPasswordRecovery: () => setIsPasswordRecovery(false),

      async signIn(email, password) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      },

      async signUp({ email, password, fullName }) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName }, emailRedirectTo: `${window.location.origin}/login` },
        });
        if (error) throw error;
        // When email confirmation is enabled there is no session yet.
        return { needsConfirmation: !data.session };
      },

      async signOut() {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      },

      async sendPasswordReset(email) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
      },

      async updatePassword(password) {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
      },
    }),
    [session, profile, profileError, initializing, isPasswordRecovery, loadProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
