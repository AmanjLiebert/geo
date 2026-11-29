import type { Metadata } from "next";
import Link from "@/components/safe-link";
import { getPublishedAbout } from "@/lib/about-api";
import { publicEmailHref } from "@/lib/public-email";
import styles from "./policy.module.css";

export const metadata: Metadata = { title: "Privacy notice" };

export default async function PrivacyPage() {
  const about = await getPublishedAbout();
  const contact = about?.content?.contactEmail ?? "";
  const contactHref = publicEmailHref(contact);
  const deletionHref = publicEmailHref(contact, "Geo-Kurdistan account deletion request");

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <article>
        <header>
          <h1>Privacy notice</h1>
          <p>Geo-Kurdistan is a public geological archive. You can browse the archive without signing in.</p>
          <small>Version 1 · <time dateTime="2026-11-29">29 November 2026</time></small>
        </header>
        <section aria-labelledby="account-data">
          <h2 id="account-data">Account information</h2>
          <p>When you sign in, Geo-Kurdistan keeps an account identifier and may receive your name, verified email address, or verified phone number, depending on how you sign in. We use this information to recognize your account, keep it secure, and provide account features such as your saved records. If you work in the scientific workspace, the site also records your role and actions on records.</p>
        </section>
        <section aria-labelledby="sign-in">
          <h2 id="sign-in">Google, Firebase, and verification</h2>
          <p>We use Google Firebase Authentication for Google and phone sign-in. If you choose phone sign-in, your number is sent to Google for verification by SMS. Google stores the number to help prevent spam and abuse across its services. The phone flow can also use Google reCAPTCHA to check for abuse.</p>
          <p><a href="https://policies.google.com/privacy">Google’s privacy policy</a></p>
        </section>
        <section aria-labelledby="browser-storage">
          <h2 id="browser-storage">Cookies and browser storage</h2>
          <p>Geo-Kurdistan uses cookies to keep you signed in and help protect account actions. The dashboard also saves a sidebar preference in your browser.</p>
        </section>
        <section aria-labelledby="account-deletion">
          <h2 id="account-deletion">Request account deletion</h2>
          <p>You can ask Geo-Kurdistan to delete your account and associated personal data. We may ask you to verify that the account is yours. Some information may need to be kept for legal or security reasons or to preserve the history of published scientific records.</p>
          {deletionHref && contactHref ? (
            <>
              <p><a href={deletionHref}>Email an account deletion request</a></p>
              <p>For other privacy questions, email <a href={contactHref}>{contact}</a>. Keep passwords and verification codes out of your message.</p>
            </>
          ) : (
            <p>The privacy email is currently unavailable. Check the <Link href="/about">project’s About page</Link> for published contact details.</p>
          )}
        </section>
      </article>
    </main>
  );
}
