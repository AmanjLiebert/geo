"use client";

import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut as signOutFirebase,
} from "firebase/auth";
import { ArrowRight, LogOut, ShieldCheck } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth-provider";
import Link from "@/components/safe-link";
import { ApiError, exchangeFirebaseToken } from "@/lib/auth-api";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase-auth";
import { firebaseAuthMessage } from "@/lib/firebase-auth-message";
import styles from "./account.module.css";

type Activity = "idle" | "google" | "signout";

export function AccountPanel() {
  const { user, loading, refresh, signOut } = useAuth();
  const [activity, setActivity] = useState<Activity>("idle");
  const [invitationConsumed, setInvitationConsumed] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const configured = isFirebaseConfigured();

  const hashInvitationToken = useSyncExternalStore(subscribeToHash, readInvitationToken, () => undefined);
  const invitationToken = invitationConsumed ? undefined : hashInvitationToken;

  const completeServerIdentity = async (idToken: string) => {
    await exchangeFirebaseToken(idToken, invitationToken);
    const auth = await getFirebaseAuth();
    await signOutFirebase(auth);
    if (invitationToken) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
      setInvitationConsumed(true);
    }
    await refresh();
  };

  const signInWithGoogle = async () => {
    setActivity("google");
    setMessage(null);
    try {
      const auth = await getFirebaseAuth();
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const credential = await signInWithPopup(auth, provider);
      await completeServerIdentity(await credential.user.getIdToken(true));
    } catch (error) {
      setMessage(invitationToken && error instanceof ApiError && error.status === 403
        ? "Choose the Google account invited by the administrator, or ask for a new invitation."
        : firebaseAuthMessage(error));
    } finally {
      setActivity("idle");
    }
  };

  const endSession = async () => {
    setActivity("signout");
    setMessage(null);
    try {
      await signOut();
    } catch {
      setMessage("Could not sign out. Please try again.");
    } finally {
      setActivity("idle");
    }
  };

  if (loading) {
    return <div className={styles.panel} aria-live="polite"><p className={styles.state}>Checking your session…</p></div>;
  }

  if (user) {
    return (
      <section className={styles.panel} aria-labelledby="account-heading">
        <div className={styles.panelHeader}>
          <ShieldCheck aria-hidden="true" />
          <div><span>Signed in</span><h2 id="account-heading">{user.displayName ?? user.email ?? user.phone ?? "Geo-Kurdistan account"}</h2></div>
        </div>
        <dl className={styles.accountFacts}>
          <div><dt>Role</dt><dd>{user.role}</dd></div>
          <div><dt>Access</dt><dd>{user.role === "visitor" ? "Public archive and saved records" : "Scientific workspace"}</dd></div>
          <div><dt>Status</dt><dd>{user.status}</dd></div>
        </dl>
        <p className={styles.note}>
          {user.role === "visitor"
            ? "Your private saved-record list becomes available when the production record API is connected."
            : "Your scientific workspace will appear when the configurable record foundation is enabled in Phase 3."}
        </p>
        {message && <p className={styles.message} role="alert">{message}</p>}
        <button className={styles.secondaryAction} type="button" onClick={endSession} disabled={activity !== "idle"}>
          <LogOut aria-hidden="true" />{activity === "signout" ? "Signing out…" : "Sign out"}
        </button>
        <p className={styles.privacy}><Link href="/privacy#account-deletion">Request account deletion</Link></p>
      </section>
    );
  }

  return (
    <section className={styles.panel} aria-labelledby="account-heading">
      <div className={styles.panelHeader}>
        <ShieldCheck aria-hidden="true" />
        <div><span>Geo-Kurdistan</span><h1 id="account-heading">Welcome back</h1><p className={styles.subtitle}>Sign in to your account to continue.</p></div>
      </div>
      {invitationToken && <p className={styles.invitation}><strong>Invitation detected.</strong> Choose the Google account with the email address that received the invitation.</p>}
      {!configured ? (
        <p className={styles.message} role="status">Sign-in is currently unavailable. Please try again later. You can still explore the public archive.</p>
      ) : (
        <button className={styles.primaryAction} type="button" onClick={signInWithGoogle} disabled={activity !== "idle"}>
          <span aria-hidden="true">G</span>{activity === "google" ? "Verifying…" : "Continue with Google"}<ArrowRight aria-hidden="true" />
        </button>
      )}
      {message && <p className={styles.message} role="alert">{message}</p>}
      <nav className={styles.privacy} aria-label="Account policies">
        <Link href="/privacy">Privacy notice</Link>
        <Link href="/terms">Terms of use</Link>
      </nav>
    </section>
  );
}

function subscribeToHash(onStoreChange: () => void): () => void {
  window.addEventListener("hashchange", onStoreChange);
  return () => window.removeEventListener("hashchange", onStoreChange);
}

function readInvitationToken(): string | undefined {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  return params.get("invite") ?? undefined;
}
