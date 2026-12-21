"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import { flushSync } from "react-dom";
import type { AuthChangeEvent, Session as SupabaseSession, User } from "@supabase/supabase-js";
import { browserClient } from "@/lib/supabase/browser";
import { useAvatarUrls } from "@/hooks/use-avatar-urls";
import { databaseMessage } from "@/lib/auth";
export type ProfileRecord = {
  id: string;
  display_name: string;
  bio: string;
  location_area: string;
  interests: string[];
  leaderboard_visible: boolean;
  avatar_path?: string | null;
  google_avatar_url?: string | null;
};
export type SessionAccess = { viewerId: string | null; verified: boolean; revision: number };
type Session = {
  access: SessionAccess;
  isCurrentAccess: (snapshot: SessionAccess) => boolean;
  user: User | null;
  profile: ProfileRecord | null;
  role: string | null;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  avatarUrl: string | null;
};
const Context = createContext<Session | null>(null);
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const identity = useRef<string | null>(null);
  const signingOut = useRef(false);
  const [access, setAccess] = useState<SessionAccess>({ viewerId: null, verified: false, revision: 0 });
  const accessRef = useRef(access);
  const publishAccess = useCallback((next: SessionAccess) => {
    accessRef.current = next;
    setAccess(next);
  }, []);
  const isCurrentAccess = useCallback((snapshot: SessionAccess) => {
    const current = accessRef.current;
    return current.verified && snapshot.verified && current.revision === snapshot.revision
      && current.viewerId === snapshot.viewerId;
  }, []);
  const invalidate = useCallback(() => {
    const revision = ++generation.current;
    publishAccess({ viewerId: identity.current, verified: false, revision });
    return revision;
  }, [publishAccess]);
  const clearSession = useCallback(() => {
    identity.current = null;
    publishAccess({ viewerId: null, verified: true, revision: ++generation.current });
    setUser(null);
    setProfile(null);
    setRole(null);
    setLoading(false);
  }, [publishAccess]);
  const refresh = useCallback(async () => {
    if (signingOut.current) return;
    const request = invalidate();
    let verifiedUser: User | null = null;
    let authMessage = "";
    try {
      const { data, error: authError } = await browserClient().auth.getUser();
      verifiedUser = authError ? null : data.user;
      if (authError && !authError.message.toLowerCase().includes("session missing")) {
        authMessage = "Unable to verify your session. Please sign in again.";
      }
    } catch {
      authMessage = "Unable to connect to Supabase. Check your connection.";
    }
    if (request !== generation.current) return;
    const previous = identity.current;
    const viewerId = verifiedUser?.id ?? null;
    if (previous !== viewerId) {
      setProfile(null);
      setRole(null);
    }
    identity.current = viewerId;
    setUser(verifiedUser);
    setError(authMessage);
    // A previously authenticated document may contain privately authorized payloads
    // in its client router cache. Revalidate the whole document on identity loss/change.
    if (previous && previous !== viewerId) {
      clearSession();
      setError(authMessage);
      window.location.reload();
      return;
    }
    publishAccess({ viewerId, verified: true, revision: request });
    try {
      if (verifiedUser) {
        const db = browserClient();
        const [p, r] = await Promise.all([
          db.from("profiles").select("*").eq("id", verifiedUser.id).single(),
          db.from("user_roles").select("role").eq("user_id", verifiedUser.id).maybeSingle(),
        ]);
        if (request !== generation.current) return;
        setProfile(p.data);
        setRole(r.data?.role ?? null);
        if (p.error) setError(databaseMessage(p.error.message));
      } else {
        setProfile(null);
        setRole(null);
      }
    } catch {
      if (request === generation.current) setError("Unable to load your account information.");
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [clearSession, invalidate, publishAccess]);
  const signOut = useCallback(async () => {
    signingOut.current = true;
    invalidate();
    try {
      const { error } = await browserClient().auth.signOut({ scope: "local" });
      if (error) throw error;
      clearSession();
      setError("");
    } catch {
      signingOut.current = false;
      await refresh();
      throw new Error("Unable to sign out. Please try again.");
    } finally {
      signingOut.current = false;
    }
  }, [clearSession, invalidate, refresh]);
  const photoUrls = useAvatarUrls(
    profile
      ? [
          {
            user_id: profile.id,
            avatar_path: profile.avatar_path ?? null,
            google_avatar_url: profile.google_avatar_url ?? null,
          },
        ]
      : [],
  );
  const avatarUrl = profile ? (photoUrls[profile.id] ?? null) : null;
  useEffect(() => {
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let expiryTimer: ReturnType<typeof setTimeout> | undefined;
    const scheduleRefresh = () => {
      if (signingOut.current) return;
      invalidate();
      clearTimeout(refreshTimer);
      if (document.visibilityState !== "hidden") refreshTimer = setTimeout(() => void refresh(), 0);
    };
    const suspend = () => {
      clearTimeout(refreshTimer);
      // Commit the hidden state before a document can enter the back/forward cache.
      flushSync(invalidate);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") suspend();
      else scheduleRefresh();
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) scheduleRefresh();
    };
    void refresh();
    window.addEventListener("focus", scheduleRefresh);
    window.addEventListener("popstate", scheduleRefresh);
    window.addEventListener("pagehide", suspend);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibility);
    const { data } = browserClient().auth.onAuthStateChange((event: AuthChangeEvent, session: SupabaseSession | null) => {
      clearTimeout(expiryTimer);
      if (session?.expires_at) {
        expiryTimer = setTimeout(scheduleRefresh, Math.max(0, session.expires_at * 1000 - Date.now()));
      }
      if (event === "SIGNED_OUT") {
        clearTimeout(refreshTimer);
        const wasMember = identity.current !== null;
        clearSession();
        setError("");
        if (wasMember && !signingOut.current) window.location.replace("/");
        return;
      }
      if (event === "INITIAL_SESSION") return; // The initial refresh already checks the server.
      if (event === "SIGNED_IN" && session?.user.id === identity.current) return;
      // Supabase callbacks must not await another auth operation.
      scheduleRefresh();
    });
    return () => {
      ++generation.current;
      clearTimeout(refreshTimer);
      clearTimeout(expiryTimer);
      window.removeEventListener("focus", scheduleRefresh);
      window.removeEventListener("popstate", scheduleRefresh);
      window.removeEventListener("pagehide", suspend);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibility);
      data.subscription.unsubscribe();
    };
  }, [clearSession, invalidate, refresh]);
  return (
    <Context.Provider
      value={{
        access,
        isCurrentAccess,
        user,
        profile,
        role,
        loading,
        error,
        refresh,
        signOut,
        avatarUrl,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useSession() {
  const value = useContext(Context);
  if (!value) throw new Error("Session provider missing");
  return value;
}
