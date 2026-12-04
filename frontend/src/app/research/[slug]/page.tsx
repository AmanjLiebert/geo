import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, FileText } from "lucide-react";
import Link from "@/components/safe-link";
import controls from "@/components/dashboard/editor-controls.module.css";
import styles from "@/components/research-workspace.module.css";
import { getPublicResearch } from "@/lib/public-research-api";
import { parseResearchCatalogue, researchCatalogueHref } from "@/lib/research-catalogue-state";

export async function generateMetadata({ params }: PageProps<"/research/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const publication = await getPublicResearch(slug).catch(() => null);
  return publication ? { title: publication.title, description: publication.summary ?? undefined, alternates: { canonical: `/research/${slug}` } } : { title: "Research Publication" };
}

export default async function ResearchDetailPage({ params, searchParams }: PageProps<"/research/[slug]">) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const catalogue = parseResearchCatalogue(query);
  const publication = await getPublicResearch(slug);
  if (!publication) notFound();

  return <main id="main-content" tabIndex={-1} className={`${styles.public} ${styles.stack}`}>
    <nav className={controls.actions} aria-label="Research navigation">
      <Link className={controls.button} href={`${researchCatalogueHref("/research", catalogue)}#research-results`}>
        <ArrowLeft aria-hidden="true" />Back to Research Library
      </Link>
    </nav>
    <header className={styles.panel}>
      <p className={styles.byline} dir="auto">{publication.researchType}</p>
      <h1 dir="auto">{publication.title}</h1>
      <p dir="auto">{publication.author}</p>
      <div className={controls.actions}>
        <Link className={controls.primary} href={researchCatalogueHref(`/research/${slug}/read`, catalogue)}><BookOpen aria-hidden="true" />Read Online</Link>
        <p className={styles.documentMeta}><FileText aria-hidden="true" />
          <span><strong>PDF</strong> · {new Intl.NumberFormat("en").format(publication.pageCount)} {publication.pageCount === 1 ? "page" : "pages"}</span>
          <span>{publication.version ? `Version ${new Intl.NumberFormat("en").format(publication.version)}` : "Version details unavailable"}</span>
        </p>
      </div>
    </header>
    <section className={styles.panel} aria-labelledby="research-rights">
      <h2 id="research-rights">Usage Rights</h2>
      <p>{publication.licence ? <>Licence <bdi>{publication.licence}</bdi></> : "Available to read online. Contact the publisher for reuse permission."}</p>
    </section>
    {publication.summary && <section className={styles.panel} aria-labelledby="research-summary">
      <h2 id="research-summary">Summary</h2>
      <p className={styles.summaryText} dir="auto">{publication.summary}</p>
    </section>}
  </main>;
}
