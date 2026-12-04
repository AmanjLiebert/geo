import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/safe-link";
import { ArrowLeft } from "lucide-react";
import { accountReturnTo } from "@/lib/account-return";
import { AccountPanel } from "./account-panel";
import styles from "./account.module.css";

export const metadata: Metadata = {
  title: "Account",
  description: "Sign in to Geo-Kurdistan.",
  robots: { index: false, follow: false },
};

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const returnTo = accountReturnTo((await searchParams).returnTo);
  return (
    <main id="main-content" tabIndex={-1} className={styles.page} data-account-page>
      <Link data-ui-action="back" className={styles.backLink} href={returnTo ?? "/"}><ArrowLeft aria-hidden="true" />{returnTo ? "Back to Previous Page" : "Back to Geo-Kurdistan"}</Link>
      <div className={styles.loginCard}>
        <aside className={styles.artwork} aria-label="A friendly geological explorer among limestone mountains">
          <Image src="/assets/optimized/account-art-c826855a94e2806a.webp" alt="" fill sizes="(max-width: 760px) 100vw, 480px" priority />
          <div className={styles.artworkCaption}><span>GEO—KURDISTAN</span><p>A world to discover.</p></div>
        </aside>
        <div className={styles.loginColumn}><AccountPanel returnTo={returnTo} /></div>
      </div>
    </main>
  );
}
