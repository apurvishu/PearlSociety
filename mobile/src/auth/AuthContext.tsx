import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearAllSessionSecrets,
  loadSelectedMembershipId,
  saveSelectedMembershipId,
} from './secureStorage';
import { setAccessToken, setOnSessionExpired, tryRefreshAccessToken } from '../api/client';
import { fetchCurrentUser, logout as apiLogout } from '../api/endpoints';
import { AuthSessionResponse, CurrentUser, MembershipInfo } from '../api/types';
import { logger } from '../utils/logger';

interface AuthContextValue {
  booting: boolean;
  user: CurrentUser | null;
  activeMemberships: MembershipInfo[];
  activeMembership: MembershipInfo | null;
  mustChangePassword: boolean;
  sessionMessage: string | null;
  clearSessionMessage: () => void;
  applyAuthSession: (session: AuthSessionResponse, preferredSocietyId?: number) => Promise<void>;
  refreshProfile: () => Promise<CurrentUser | null>;
  selectMembership: (membershipId: number) => Promise<void>;
  markPasswordChanged: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [selectedMembershipId, setSelectedMembershipId] = useState<number | null>(null);
  const [forcedPwdFlag, setForcedPwdFlag] = useState(false);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  useEffect(() => {
    setOnSessionExpired((reason) => {
      setAccessToken(null);
      setUser(null);
      setForcedPwdFlag(false);
      setSelectedMembershipId(null);
      setSessionMessage(reason || 'Your session expired. Please sign in again.');
    });
    return () => setOnSessionExpired(null);
  }, []);

  useEffect(() => {
    let active = true;
    const bootStart = Date.now();

    (async () => {
      try {
        const [token, savedMembershipId] = await Promise.all([
          tryRefreshAccessToken(),
          loadSelectedMembershipId(),
        ]);

        if (token && active) {
          const profile = await fetchCurrentUser();
          if (active) {
            setUser(profile);
            setSelectedMembershipId(savedMembershipId);
          }
        }
      } catch (err) {
        logger.warn('Cold boot session restore failed', {
          reason: err instanceof Error ? err.message : 'unknown',
        });
        setAccessToken(null);
        await clearAllSessionSecrets();
        if (active) setUser(null);
      } finally {
        const elapsed = Date.now() - bootStart;
        const minSplashMs = 1500;
        if (elapsed < minSplashMs) {
          await new Promise((r) => setTimeout(r, minSplashMs - elapsed));
        }
        if (active) setBooting(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const activeMemberships = useMemo(
    () => (user?.memberships || []).filter((m) => m.status === 'active'),
    [user]
  );

  const activeMembership = useMemo(() => {
    if (activeMemberships.length === 0) return null;
    return (
      activeMemberships.find((m) => m.membership_id === selectedMembershipId) ||
      activeMemberships[0]
    );
  }, [activeMemberships, selectedMembershipId]);

  const mustChangePassword = useMemo(() => {
    if (forcedPwdFlag) return true;
    return Boolean(
      activeMembership &&
        (activeMembership.role === 'admin' || activeMembership.role === 'treasurer') &&
        activeMembership.must_change_password
    );
  }, [forcedPwdFlag, activeMembership]);

  const applyAuthSession = useCallback(
    async (session: AuthSessionResponse, preferredSocietyId?: number) => {
      setSessionMessage(null);
      setAccessToken(session.access_token);
      setUser(session.user);
      setForcedPwdFlag(Boolean(session.must_change_password));

      const activeList = (session.user.memberships || []).filter((m) => m.status === 'active');
      const matched =
        (preferredSocietyId
          ? activeList.find((m) => m.society_id === preferredSocietyId)
          : undefined) || activeList[0];

      const nextId = matched?.membership_id ?? null;
      setSelectedMembershipId(nextId);
      await saveSelectedMembershipId(nextId);
    },
    []
  );

  const refreshProfile = useCallback(async (): Promise<CurrentUser | null> => {
    const profile = await fetchCurrentUser();
    setUser(profile);
    return profile;
  }, []);

  const selectMembership = useCallback(async (membershipId: number) => {
    setSelectedMembershipId(membershipId);
    await saveSelectedMembershipId(membershipId);
  }, []);

  const markPasswordChanged = useCallback(async () => {
    setForcedPwdFlag(false);
    await refreshProfile();
  }, [refreshProfile]);

  const signOut = useCallback(async () => {
    await apiLogout();
    setAccessToken(null);
    setUser(null);
    setForcedPwdFlag(false);
    setSelectedMembershipId(null);
    setSessionMessage(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      booting,
      user,
      activeMemberships,
      activeMembership,
      mustChangePassword,
      sessionMessage,
      clearSessionMessage: () => setSessionMessage(null),
      applyAuthSession,
      refreshProfile,
      selectMembership,
      markPasswordChanged,
      signOut,
    }),
    [
      booting,
      user,
      activeMemberships,
      activeMembership,
      mustChangePassword,
      sessionMessage,
      applyAuthSession,
      refreshProfile,
      selectMembership,
      markPasswordChanged,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
