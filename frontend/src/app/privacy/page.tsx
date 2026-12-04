import type { Metadata } from "next";
import { getPublishedAbout } from "@/lib/about-api";
import { publicEmailHref } from "@/lib/public-email";
import styles from "./policy.module.css";

export const metadata: Metadata = { title: "Privacy notice" };

export default async function PrivacyPage() {
  const configuredContact = process.env.PRIVACY_CONTACT_EMAIL?.trim();
  const contact = configuredContact && publicEmailHref(configuredContact)
    ? configuredContact : (await getPublishedAbout())?.content?.contactEmail ?? "";
  const contactHref = publicEmailHref(contact);
  const deletionHref = publicEmailHref(contact, "Geo-Kurdistan account deletion request");

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <article>
        <header>
          <h1>Privacy notice</h1>
          <p>Geo-Kurdistan is a public geological archive. You can browse the archive without signing in.</p>
          <small>Version 3 · <time dateTime="2026-12-04">4 December 2026</time></small>
        </header>
        <section aria-labelledby="account-data">
          <h2 id="account-data">Account information</h2>
          <p>When you sign in with Google, Geo-Kurdistan keeps an account identifier and may receive your name and verified email address. We use this information to recognize your account, keep it secure, and provide account features such as your saved records. If you work in the scientific workspace, the site also records your role and actions on records.</p>
          <p>Older accounts and invitations may still contain contact details from when phone sign-in was available.</p>
        </section>
        <section aria-labelledby="research-submissions">
          <h2 id="research-submissions">Research Submissions</h2>
          <p>When you submit research, we keep the title, research type, author names, optional summary, PDF, review outcome, and feedback with your account. Authorized reviewers can see your submission and account contact information. The original file stays in private storage and is checked before reviewers can open it.</p>
          <p>If an administrator approves the work, the archive publishes its approved title, authorship, summary if provided, and online document pages. Your account email and private review history stay separate from the public entry. Check the PDF for personal information and restricted locations before sending it.</p>
          <p>Returned submissions and earlier revisions can remain in your submission history. Use the contact below for questions about access, retention, or removing unpublished information.</p>
        </section>
        <section aria-labelledby="sign-in">
          <h2 id="sign-in">Google sign-in</h2>
          <p>We use Google Firebase Authentication to verify Google sign-in.</p>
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
            <p>The privacy contact is temporarily unavailable. Please return to this notice to retry.</p>
          )}
        </section>
      </article>
    </main>
  );
}
