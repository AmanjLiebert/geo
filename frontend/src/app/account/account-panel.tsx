"use client";

import {
  GoogleAuthProvider,
  getMultiFactorResolver,
  signInWithPopup,
  signOut as signOutFirebase,
  type Auth,
  type MultiFactorError,
  type MultiFactorResolver,
} from "firebase/auth";
import { ArrowRight, Bookmark, FileText, LayoutDashboard, LogOut } from "lucide-react";
import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth-provider";
import Link from "@/components/safe-link";
import { ApiError, exchangeFirebaseToken } from "@/lib/auth-api";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase-auth";
import { firebaseAuthMessage } from "@/lib/firebase-auth-message";
import controls from "@/components/dashboard/editor-controls.module.css";
import { MfaChallenge } from "./mfa-challenge";
import styles from "./account.module.css";

type Activity = "idle" | "google" | "signout";

export function AccountPanel({ returnTo }: { returnTo: string | null }) {
  const { user, loading, status, refresh, refreshing, signOut } = useAuth();
  const [activity, setActivity] = useState<Activity>("idle");
  const [invitationConsumed, setInvitationConsumed] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<{ auth: Auth; resolver: MultiFactorResolver } | null>(null);
  const configured = isFirebaseConfigured();

  const hashInvitationToken = useSyncExternalStore(subscribeToHash, readInvitationToken, () => undefined);
  const invitationToken = invitationConsumed ? undefined : hashInvitationToken;

  const completeServerIdentity = async (idToken: string) => {
    await exchangeFirebaseToken(idToken, invitationToken);
    const auth = await getFirebaseAuth();
    await signOutFirebase(auth).catch(() => undefined);
    if (invitationToken) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
      setInvitationConsumed(true);
    }
    const account = await refresh();
    if (account && returnTo) window.location.replace(returnTo);
    if (!account) setMessage("We couldn’t confirm your session. Check your connection and try again.");
  };

  const showSignInError = (error: unknown) => {
    if (error instanceof ApiError && error.code === "mfa_required") {
      setMessage("Your staff account needs an enrolled verification method. Ask your administrator for setup or recovery.");
      return;
    }
    setMessage(invitationToken && error instanceof ApiError && error.status === 403
      ? "Choose the Google account invited by the administrator, or ask for a new invitation."
      : firebaseAuthMessage(error));
  };

  const signInWithGoogle = async () => {
    setActivity("google");
    setMessage(null);
    let auth: Auth | undefined;
    try {
      auth = await getFirebaseAuth();
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const credential = await signInWithPopup(auth, provider);
      await completeServerIdentity(await credential.user.getIdToken(true));
    } catch (error) {
      if (auth && error instanceof Error && "code" in error && error.code === "auth/multi-factor-auth-required") {
        setChallenge({ auth, resolver: getMultiFactorResolver(auth, error as MultiFactorError) });
      } else {
        if (auth?.currentUser) await signOutFirebase(auth).catch(() => undefined);
        showSignInError(error);
      }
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

  if (challenge) return <MfaChallenge {...challenge} onCancel={() => setChallenge(null)} onComplete={async (token) => {
    setChallenge(null);
    setActivity("google");
    try {
      await completeServerIdentity(token);
    } catch (error) {
      await signOutFirebase(challenge.auth).catch(() => undefined);
      showSignInError(error);
    } finally {
      setActivity("idle");
    }
  }} />;

  if (!user && status === "unavailable") return <section className={styles.panel}>
    <h1 id="account-heading">Session Check Unavailable</h1>
    <p className={styles.message} role="status">{message ?? "Check your connection and try again."}</p>
    <button className={controls.primary} onClick={() => void refresh()} type="button" disabled={refreshing}>
      {refreshing ? "Checking…" : "Try Again"}
    </button>
  </section>;

  if (user) {
    const staff = user.role !== "visitor";
    const returnLabel = returnTo === "/research/submit" ? "Continue to Research Submission"
      : returnTo === "/account/saved" ? "Open Saved Records"
      : returnTo?.startsWith("/dashboard") ? "Return to Scientific Workspace"
      : "Continue to Previous Page";
    return (
      <section className={styles.panel} aria-labelledby="account-heading">
        <div className={styles.panelHeader}>
          <h1 id="account-heading">Your Account</h1>
          <p className={styles.subtitle} dir="auto">{user.displayName ?? user.email ?? "Signed in to Geo-Kurdistan"}</p>
        </div>
        <nav className={styles.accountActions} aria-label="Account actions">
          {returnTo && <Link className={controls.primary} href={returnTo}>{returnLabel} <ArrowRight aria-hidden="true" /></Link>}
          {staff && returnTo !== "/dashboard" && <Link className={returnTo ? controls.button : controls.primary} href="/dashboard"><LayoutDashboard aria-hidden="true" /> Open Scientific Workspace</Link>}
          {returnTo !== "/research/submit" && <Link className={returnTo || staff ? controls.button : controls.primary} href="/research/submit"><FileText aria-hidden="true" /> My Research Submissions</Link>}
          {returnTo !== "/account/saved" && <Link className={controls.button} href="/account/saved"><Bookmark aria-hidden="true" /> Saved Records</Link>}
        </nav>
        {message && <p className={styles.message} role="alert">{message}</p>}
        <div className={styles.privacy}>
          <button className={controls.button} type="button" onClick={endSession} disabled={activity !== "idle"}>
            <LogOut aria-hidden="true" />{activity === "signout" ? "Signing Out…" : "Sign Out"}
          </button>
          <Link href="/privacy#account-deletion">Request Account Deletion</Link>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.panel} aria-labelledby="account-heading">
      <div className={styles.panelHeader}>
        <h1 id="account-heading">Sign In to Geo-Kurdistan</h1>
        <p className={styles.subtitle}>{status === "expired" ? "Your session expired. Sign in to continue." : "Use your Google account to continue."}</p>
      </div>
      {invitationToken && <p className={styles.invitation}><strong>Invitation detected.</strong> Choose the Google account with the email address that received the invitation.</p>}
      {!configured ? (
        <p className={styles.message} role="status">Sign-in is currently unavailable. Please try again later. You can still explore the public archive.</p>
      ) : (
        <button data-ui-action="secondary" className={styles.primaryAction} type="button" onClick={signInWithGoogle} disabled={activity !== "idle"}>
          <Image src="/brand/google-g.svg" alt="" width={18} height={18} />
          {activity === "google" ? "Verifying…" : "Continue with Google"}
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
