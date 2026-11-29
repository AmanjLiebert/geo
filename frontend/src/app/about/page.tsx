import type { Metadata } from "next";
import Link from "@/components/safe-link";
import { AboutArticle } from "./about-article";
import { getPublishedAbout } from "@/lib/about-api";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "About",
  description: "Learn about Geo-Kurdistan, its geological work and the people behind it.",
};

export default async function AboutPage() {
  const page = await getPublishedAbout();
  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      {page?.content ? <AboutArticle content={page.content} publishedAt={page.publishedAt} /> : (
        <header className={styles.empty}>
          <h1>About Geo-Kurdistan</h1>
          <p>{page ? "The About page is awaiting publication." : "The About page is temporarily unavailable. Please try again later."}</p>
          <div className={styles.emptyActions}>
            {!page && <form action="/about"><button type="submit" data-ui-action="secondary">Try again</button></form>}
            <Link href="/explore" data-ui-action="primary">Explore collections</Link>
          </div>
        </header>
      )}
    </main>
  );
}
