"use client";

import {
  PhoneAuthProvider, PhoneMultiFactorGenerator, RecaptchaVerifier, TotpMultiFactorGenerator,
  type Auth, type MultiFactorResolver,
} from "firebase/auth";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import controls from "@/components/dashboard/editor-controls.module.css";
import { firebaseAuthMessage } from "@/lib/firebase-auth-message";
import styles from "./account.module.css";

export function MfaChallenge({ auth, resolver, onCancel, onComplete }: {
  auth: Auth;
  resolver: MultiFactorResolver;
  onCancel: () => void;
  onComplete: (token: string) => Promise<void>;
}) {
  const methods = resolver.hints.filter((hint) => hint.factorId === TotpMultiFactorGenerator.FACTOR_ID ||
    hint.factorId === PhoneMultiFactorGenerator.FACTOR_ID);
  const [selected, setSelected] = useState(methods[0]?.uid ?? "");
  const [smsId, setSmsId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const challengeId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const captchaHost = useRef<HTMLDivElement>(null);
  const verifier = useRef<RecaptchaVerifier | null>(null);
  const method = methods.find((hint) => hint.uid === selected);
  const phone = method?.factorId === PhoneMultiFactorGenerator.FACTOR_ID;

  useEffect(() => {
    heading.current?.focus();
    return () => verifier.current?.clear();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!method || busy) return;
    setBusy(true);
    setMessage("");
    const code = String(new FormData(event.currentTarget).get("code") ?? "").trim();
    try {
      if (phone && !smsId) {
        if (!captchaHost.current) return;
        verifier.current?.clear();
        verifier.current = new RecaptchaVerifier(auth, captchaHost.current, { size: "invisible" });
        setSmsId(await new PhoneAuthProvider(auth).verifyPhoneNumber(
          { multiFactorHint: method, session: resolver.session }, verifier.current,
        ));
        return;
      }
      const assertion = phone
        ? PhoneMultiFactorGenerator.assertion(PhoneAuthProvider.credential(smsId, code))
        : TotpMultiFactorGenerator.assertionForSignIn(method.uid, code);
      const credential = await resolver.resolveSignIn(assertion);
      await onComplete(await credential.user.getIdToken(true));
    } catch (error) {
      setMessage(firebaseAuthMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return <section className={styles.panel} aria-labelledby={challengeId}>
    <div className={styles.panelHeader}>
      <h1 id={challengeId} ref={heading} tabIndex={-1}>Verify Your Sign-In</h1>
      <p className={styles.subtitle}>Use a verification method already set up for your account.</p>
    </div>
    {method ? <form className={styles.challenge} onSubmit={submit}>
      {methods.length > 1 && <label>Verification Method
        <select value={selected} disabled={busy} onChange={(event) => {
          setSelected(event.target.value);
          setSmsId("");
          setMessage("");
        }}>
          {methods.map((hint, index) => <option value={hint.uid} key={hint.uid}>
            {hint.displayName ?? (hint.factorId === PhoneMultiFactorGenerator.FACTOR_ID ? "Text message" : "Authenticator app")} ({index + 1})
          </option>)}
        </select>
      </label>}
      {(!phone || smsId) && <label key={selected}>{phone ? "Code From Your Text Message" : "Code From Your Authenticator App"}
        <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
          spellCheck={false} required />
      </label>}
      <div ref={captchaHost} />
      {message && <p role="alert" className={styles.message}>{message}</p>}
      <div className={controls.actions}>
        <button className={controls.primary} disabled={busy} type="submit">
          {busy ? "Verifying…" : phone && !smsId ? "Send Code" : "Verify and Sign In"}
        </button>
        {phone && smsId && <button className={controls.button} type="button" disabled={busy} onClick={() => setSmsId("")}>Send Another Code</button>}
        <button className={controls.button} type="button" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form> : <>
      <p role="alert">Your verification method is unavailable here. Ask a Geo-Kurdistan administrator for account recovery.</p>
      <button className={controls.button} type="button" onClick={onCancel}>Back to Sign In</button>
    </>}
  </section>;
}
