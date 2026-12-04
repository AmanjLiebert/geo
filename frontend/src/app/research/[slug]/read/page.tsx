import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";
import Link from "@/components/safe-link";
import controls from "@/components/dashboard/editor-controls.module.css";
import { ResearchDocumentReader } from "@/components/research-document-reader";
import styles from "@/components/research-workspace.module.css";
import { getPublicResearch, publicResearchDocumentEndpoint } from "@/lib/public-research-api";
import { parseResearchCatalogue, researchCatalogueHref } from "@/lib/research-catalogue-state";

export const metadata: Metadata = { title: "Research Reader", robots: { index: false, follow: true } };

export default async function ResearchReaderPage({ params, searchParams }: PageProps<"/research/[slug]/read">) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const publication = await getPublicResearch(slug);
  if (!publication) notFound();
  const catalogue = parseResearchCatalogue(query);

  const page = query.page === undefined ? 1 : typeof query.page === "string" && /^\d+$/.test(query.page) ? Number(query.page) : 0;
  if (!Number.isSafeInteger(page) || page < 1 || page > publication.pageCount) notFound();

  return <main id="main-content" tabIndex={-1} className={`${styles.public} ${styles.readerPage} ${styles.stack}`}>
    <nav className={controls.actions} aria-label="Research navigation">
      <Link className={controls.button} href={`${researchCatalogueHref("/research", catalogue)}#research-results`}>
        <ArrowLeft aria-hidden="true" />Back to Research Library
      </Link>
      <Link className={controls.button} href={researchCatalogueHref(`/research/${slug}`, catalogue)}><BookOpen aria-hidden="true" />Publication Details</Link>
    </nav>
    <header className={styles.publicHeader}>
      <h1 dir="auto">{publication.title}</h1>
      <p className={styles.byline} dir="auto">{publication.author}</p>
    </header>
    <ResearchDocumentReader endpoint={publicResearchDocumentEndpoint(slug)} pageCount={publication.pageCount}
      initialPage={page} readerPath={researchCatalogueHref(`/research/${slug}/read`, catalogue)} />
  </main>;
}
