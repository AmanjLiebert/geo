"use client";

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AccountUser, getCurrentAccount, signOutSession } from "@/lib/auth-api";

type SessionStatus = "checking" | "authenticated" | "signed-out" | "expired" | "unavailable";

type Session = {
  user: AccountUser | null;
  status: SessionStatus;
};

type AuthState = Session & {
  loading: boolean;
  refreshing: boolean;
  refresh: () => Promise<AccountUser | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ user: null, status: "checking" });
  const [refreshing, setRefreshing] = useState(false);
  const request = useRef({ id: 0 });

  const refresh = useCallback(async () => {
    const id = ++request.current.id;
    setRefreshing(true);
    try {
      const user = await getCurrentAccount();
      if (id !== request.current.id) return null;
      setSession((previous) => ({
        user,
        status: user ? "authenticated" : previous.user || previous.status === "expired" ? "expired" : "signed-out",
      }));
      return user;
    } catch {
      if (id === request.current.id) setSession((previous) => ({ ...previous, status: "unavailable" }));
      return null;
    } finally {
      if (id === request.current.id) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const currentRequest = request.current;
    queueMicrotask(() => {
      if (active) void refresh();
    });
    return () => {
      active = false;
      currentRequest.id++;
    };
  }, [refresh]);

  const signOut = useCallback(async () => {
    await signOutSession();
    request.current.id++;
    setRefreshing(false);
    setSession({ user: null, status: "signed-out" });
  }, []);

  const value = useMemo(() => ({
    ...session, loading: session.status === "checking", refreshing, refresh, signOut,
  }), [session, refreshing, refresh, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
