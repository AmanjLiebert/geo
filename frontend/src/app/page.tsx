import Image from "next/image";
import Link from "@/components/safe-link";
import { Archive, ArrowUpRight, Compass, FileText, MapPinned, Search, ShoppingBag, Telescope, type LucideIcon } from "lucide-react";
import { BrutalHomeHero } from "@/components/brutal-home-hero";
import { CategoryMarquee } from "@/components/category-marquee";
import { InteractiveMap } from "@/components/interactive-map";
import { NeoAction } from "@/components/neo-action";
import { NeoBadge } from "@/components/neo-badge";
import { mapPublicCategories } from "@/content/public-explore";
import { locations } from "@/content/mock-data";
import { getResearchLibrary } from "@/content/research-library";
import { listPublicCategories, listRecentPublicRecords, publicAssetUrl, type PublicRecordSummary } from "@/lib/public-scientific-api";
import styles from "./home.module.css";

export const dynamic = "force-dynamic";

function ModuleBar({ icon: Icon, title, titleId, note, link }: { icon: LucideIcon; title: string; titleId: string; note?: string; link?: { href: string; label: string } }) {
  return (
    <header className={styles.moduleBar}>
      <div><span><Icon aria-hidden="true" /></span><h2 id={titleId}>{title}</h2>{note && <NeoBadge variant="outline" className={styles.moduleBadge}>{note}</NeoBadge>}</div>
      {link && <NeoAction href={link.href} variant="dark" className={styles.moduleAction} ariaLabel={link.label}><span className={styles.moduleActionLabel}>{link.label}</span><ArrowUpRight aria-hidden="true" /></NeoAction>}
    </header>
  );
}

function recordHref(record: PublicRecordSummary) {
  return `/explore/${record.category.slug}/${record.slug ?? record.publicId}`;
}

export default async function Home() {
  const [publishedCategories, publishedRecords] = await Promise.allSettled([
    listPublicCategories(), listRecentPublicRecords(),
  ]);
  const categories = publishedCategories.status === "fulfilled"
    ? mapPublicCategories(publishedCategories.value).filter((category) => !category.parentSlug)
    : null;
  const recentRecords = publishedRecords.status === "fulfilled" ? publishedRecords.value : null;
  const [featuredRecord, ...otherRecords] = recentRecords ?? [];
  const research = getResearchLibrary().map(({ publication }) => publication);

  return (
    <main className={styles.home} id="main-content" tabIndex={-1}>
      <BrutalHomeHero />

      <section id="collections" className={styles.archiveIndex} aria-labelledby="archive-index-title">
        <ModuleBar icon={Archive} title="Collections" titleId="archive-index-title" note={categories?.length ? `${categories.length} collections` : undefined} />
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
          <Link className={styles.leadUpdate} href={recordHref(featuredRecord)}>
            {featuredRecord.image && <Image src={publicAssetUrl(featuredRecord.image.viewEndpoint)} alt={featuredRecord.image.altText ?? ""} fill sizes="(max-width: 900px) 100vw, 62vw" />}
            <div><NeoBadge className={styles.leadBadge}>{featuredRecord.recordType}</NeoBadge><h3>{featuredRecord.title}</h3><p>{featuredRecord.summary}</p><span>{featuredRecord.category.name}<ArrowUpRight aria-hidden="true" /></span></div>
          </Link>
          {otherRecords.length > 0 && <div className={styles.updateFeed}>
            {otherRecords.map((item) => (
              <Link href={recordHref(item)} key={item.publicId}>
                <div>{item.image && <Image src={publicAssetUrl(item.image.viewEndpoint)} alt="" fill sizes="112px" />}</div>
                <article><small>{item.recordType}</small><h3>{item.title}</h3><span>{item.category.name}</span></article>
                <ArrowUpRight aria-hidden="true" />
              </Link>
            ))}
          </div>}
        </div> : <p className={styles.collectionEmpty}>{recentRecords ? "No records have been published yet." : "Recent records are temporarily unavailable."}</p>}
      </section>

      <section id="places" className={styles.mapSection} aria-labelledby="map-title">
        <ModuleBar icon={Compass} title="Map preview" titleId="map-title" />
        <InteractiveMap locations={locations} variant="observatory" />
      </section>

      <section className={styles.researchSection} aria-labelledby="research-title">
        <ModuleBar icon={FileText} title="Research showcase" titleId="research-title" link={{ href: "/research", label: "Library" }} />
        <div className={styles.researchGrid}>
          {research.slice(0, 3).map((item) => (
            <Link className={styles.researchCard} href={`/research/${item.slug}`} key={item.slug}>
              <div className={styles.researchImage}><Image src={item.image.src} alt={item.image.alt} fill sizes="(max-width: 680px) 82vw, (max-width: 900px) 38vw, 34vw" /><b className={styles.researchTopic}>{item.topic}</b></div>
              <div><small>{item.type} · {item.year}</small><h3>{item.title}</h3><p>{item.abstract}</p><footer><span>{item.authors}</span><ArrowUpRight aria-hidden="true" /></footer></div>
            </Link>
          ))}
        </div>
      </section>

      <section className={styles.fieldSection} aria-labelledby="field-title">
        <ModuleBar icon={MapPinned} title="Field notes" titleId="field-title" link={{ href: "/field", label: "About field notes" }} />
        <p className={styles.featureNotice}>Field notes are in development.</p>
      </section>

      <section id="shop" className={styles.shopSection} aria-labelledby="shop-title">
        <ModuleBar icon={ShoppingBag} title="Shop" titleId="shop-title" link={{ href: "/shop", label: "About the shop" }} />
        <p className={styles.featureNotice}>The study shop is in development.</p>
      </section>

      <section id="search" className={styles.searchStrip} aria-labelledby="search-title">
        <div><Search aria-hidden="true" /><h2 id="search-title">Search the archive</h2></div>
        <form action="/search"><label htmlFor="site-search">Record title, category or keyword</label><div><input id="site-search" name="q" maxLength={120} placeholder="Calcite, Cretaceous, fold…" /><button type="submit" data-ui-action="primary">Search</button></div></form>
      </section>
    </main>
  );
}
