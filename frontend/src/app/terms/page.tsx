import type { Metadata } from "next";
import Link from "@/components/safe-link";
import styles from "../privacy/policy.module.css";

export const metadata: Metadata = { title: "Terms of use" };

export default function TermsPage() {
  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <article>
        <header>
          <h1>Terms of use</h1>
          <p>These terms cover access to Geo-Kurdistan’s geological archive and use of its accounts.</p>
          <small>Version 1 · <time dateTime="2026-11-29">29 November 2026</time></small>
        </header>
        <section aria-labelledby="using-the-archive">
          <h2 id="using-the-archive">Using the archive</h2>
          <p>Geo-Kurdistan provides geological information for learning and research. Records can be incomplete or revised as new evidence becomes available. For fieldwork and site visits, check current access, permissions, and safety conditions independently.</p>
        </section>
        <section aria-labelledby="reusing-material">
          <h2 id="reusing-material">Reusing material</h2>
          <p>Check the licence and attribution on each item before copying or republishing it. The <Link href="/image-credits">Image credits</Link> page lists sources and licences for the main collection images. Ask the rights holder before reusing material where permission is unclear.</p>
        </section>
        <section aria-labelledby="accounts">
          <h2 id="accounts">Accounts</h2>
          <p>Keep your sign-in credentials and verification codes private. Use your own account and respect the access given to you. See the <Link href="/privacy">Privacy notice</Link> for how account information is handled and how to request account deletion.</p>
        </section>
      </article>
    </main>
  );
}
