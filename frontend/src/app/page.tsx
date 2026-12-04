import Link from "@/components/safe-link";
import { Archive, ArrowUpRight, FlaskConical, MapPinned, Search, Telescope, type LucideIcon } from "lucide-react";
import { BrutalHomeHero } from "@/components/brutal-home-hero";
import { CategoryMarquee } from "@/components/category-marquee";
import { CatalogueCard } from "@/components/catalogue-card";
import { NeoAction } from "@/components/neo-action";
import { HomepageMapPreview } from "@/components/visitor-map/visitor-map";
import { mapPublicCategories } from "@/content/public-explore";
import { listPublicMapEntries } from "@/lib/public-map-api";
import { listPublicCategories, listRecentPublicRecords, publicAssetUrl, type PublicRecordSummary } from "@/lib/public-scientific-api";
import styles from "./home.module.css";

export const dynamic = "force-dynamic";

function ModuleBar({ icon: Icon, title, titleId, link }: { icon: LucideIcon; title: string; titleId: string; link?: { href: string; label: string } }) {
  return (
    <header className={styles.moduleBar}>
      <div><span><Icon aria-hidden="true" /></span><h2 id={titleId}>{title}</h2></div>
      {link && <NeoAction href={link.href} variant="light" className={styles.moduleAction} ariaLabel={link.label}><span className={styles.moduleActionLabel}>{link.label}</span><ArrowUpRight aria-hidden="true" /></NeoAction>}
    </header>
  );
}

function RecentRecordCard({ record, featured = false }: { record: PublicRecordSummary; featured?: boolean }) {
  const image = record.image;
  return <CatalogueCard
    layout={featured ? "grid" : "compact"}
    href={`/explore/${record.category.slug}/${record.slug ?? record.publicId}`}
    title={record.title}
    summary={featured ? record.summary ?? "" : ""}
    image={image ? {
      src: publicAssetUrl(image.viewEndpoint),
      alt: featured ? image.altText ?? "" : "",
      caption: image.caption ?? "",
    } : undefined}
    imageSizes={featured ? "(max-width: 900px) 100vw, 55vw" : "64px"}
    eyebrow={record.recordType}
    context={record.category.name}
    action="Open record"
  />;
}

export default async function Home() {
  const [publishedCategories, publishedRecords, mapResult] = await Promise.allSettled([
    listPublicCategories(), listRecentPublicRecords(), listPublicMapEntries(5),
  ]);
  const categories = publishedCategories.status === "fulfilled"
    ? mapPublicCategories(publishedCategories.value).filter((category) => !category.parentSlug)
    : null;
  const recentRecords = publishedRecords.status === "fulfilled" ? publishedRecords.value : null;
  const [featuredRecord, ...otherRecords] = recentRecords ?? [];
  const mapEntries = mapResult.status === "fulfilled" ? mapResult.value : null;

  return (
    <main className={styles.home} id="main-content" tabIndex={-1}>
      <BrutalHomeHero />

      <section id="collections" className={styles.archiveIndex} aria-labelledby="archive-index-title">
        <ModuleBar icon={Archive} title="Collections" titleId="archive-index-title" />
        {categories === null ? <div className={styles.collectionEmpty} role="status">
          <p>Collections are temporarily unavailable.</p>
          <form action="/#collections">
            <button type="submit" data-ui-action="primary">Try again</button>
          </form>
        </div> : categories.length > 0
          ? <CategoryMarquee categories={categories} />
          : <p className={styles.collectionEmpty}>No published collections yet.</p>}
      </section>

      <section id="discoveries" className={styles.updates} aria-labelledby="updates-title">
        <ModuleBar icon={Telescope} title="Recently published" titleId="updates-title" link={{ href: "/explore", label: "All collections" }} />
        {featuredRecord ? <div className={styles.updateBoard}>
          <RecentRecordCard record={featuredRecord} featured />
          {otherRecords.length > 0 && <ul className={styles.updateFeed} aria-label="More recently published records" tabIndex={0}>
            {otherRecords.map((item) => <li key={item.publicId}><RecentRecordCard record={item} /></li>)}
          </ul>}
        </div> : <p className={styles.collectionEmpty}>{recentRecords ? "No records have been published yet." : "Recent records are temporarily unavailable."}</p>}
      </section>

      <section id="search" className={styles.searchStrip} aria-labelledby="search-title">
        <div><Search aria-hidden="true" /><h2 id="search-title">Search the archive</h2></div>
        <form action="/search"><label htmlFor="site-search">Record title, category or keyword</label><div><input id="site-search" name="q" maxLength={120} placeholder="Calcite, Cretaceous, fold…" /><button type="submit" data-ui-action="primary">Search</button></div></form>
      </section>

      <section id="places" className={styles.mapSection} aria-labelledby="homepage-map-title">
        <ModuleBar icon={MapPinned} title="Geological Map" titleId="homepage-map-title" link={{ href: "/maps", label: "Explore the Map" }} />
        {mapEntries ? <HomepageMapPreview entries={mapEntries.items} /> : (
          <p className={styles.featureNotice}>The geological map is temporarily unavailable.</p>
        )}
      </section>

      <section className={styles.fieldSection} aria-labelledby="visitor-previews-title">
        <ModuleBar icon={FlaskConical} title="Visitor previews" titleId="visitor-previews-title" />
        <p className={styles.featureNotice}>Research examples and features in development.</p>
        <ul className={styles.previewLinks}>
          <li><Link href="/research">Research library</Link></li>
          <li><Link href="/field">Field notes</Link></li>
          <li><Link href="/shop">Study shop</Link></li>
        </ul>
      </section>
    </main>
  );
}
