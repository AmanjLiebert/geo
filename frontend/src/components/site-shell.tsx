import Image from "next/image";
import Link from "@/components/safe-link";
import { ArrowRight, Compass, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { NeoBadge } from "./neo-badge";
import { HomePreviewNotice } from "./home-preview-notice";
import { PrimaryNavigation } from "./primary-navigation";
import { NavbarSearch } from "./navbar-search";
import { MobileNavigation } from "./mobile-navigation";
import { ScrollAwareHeader } from "./scroll-aware-header";
import { AccountNav } from "./account-nav";

function BrutalBrand({ light = false }: { light?: boolean }) {
  return (
    <Link className={`brutal-brand${light ? " brutal-brand-light" : " brutal-header-brand"}`} href="/" aria-label="Geo-Kurdistan home">
      <Image className="brutal-brand-image" src="/assets/optimized/brand-mark-1145eca27c6fed77.webp" alt="" width={190} height={109} priority={!light} />
      <span className="brutal-brand-copy"><strong>Geo—Kurdistan</strong><small>Geological archive</small></span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <>
      <a className="skip-link public-skip-link" href="#main-content">Skip to main content</a>
      <HomePreviewNotice />
      <ScrollAwareHeader>
      <div className="brutal-nav-wrap">
        <div className="brutal-nav">
          <BrutalBrand />
          <PrimaryNavigation className="brutal-links" label="Primary navigation" />
          <div className="brutal-tools">
            <AccountNav />
            <NavbarSearch />
          </div>
          <div className="brutal-mobile">
            <MobileNavigation />
          </div>
        </div>
      </div>
      </ScrollAwareHeader>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer id="about" className="brutal-footer">
      <div className="brutal-footer-rail" aria-hidden="true" />
      <div className="brutal-footer-shell">
        <div className="brutal-footer-grid">
          <section className="brutal-footer-brand-panel" aria-label="About Geo-Kurdistan">
            <BrutalBrand light />
            <p>A public place to explore published geological records and research from the Kurdistan Region.</p>
            <NeoBadge className="brutal-footer-badge" variant="clay">Geological archive</NeoBadge>
          </section>

          <nav className="brutal-footer-directory" aria-label="Footer navigation">
            <section>
              <h2>Catalogue</h2>
              <Link href="/explore">Published collections</Link>
              <Link href="/search">Search archive</Link>
            </section>
            <section>
              <h2>Places</h2>
              <Link href="/#places">Map preview</Link>
              <Link href="/field">About field notes</Link>
            </section>
            <section>
              <h2>Resources</h2>
              <Link href="/research">Research library</Link>
              <Link href="/image-credits">Image credits</Link>
            </section>
            <section>
              <h2>Project</h2>
              <Link href="/about">About the project</Link>
              <Link href="/account">Account</Link>
              <Link href="/privacy">Privacy notice</Link>
              <Link href="/terms">Terms of use</Link>
              <span>English interface</span>
            </section>
          </nav>
        </div>
      </div>
      <div className="brutal-footer-end">
        <span><i aria-hidden="true" />© 2026 Geo-Kurdistan</span>
        <div><span>Public geological archive</span><span>Published scientific records</span></div>
      </div>
    </footer>
  );
}

type PageIntroProps = {
  eyebrow: string;
  title: string;
  description: string;
  icon?: LucideIcon;
  code?: string;
  tone?: "map" | "research" | "field" | "shop" | "about";
  steps?: readonly [string, string];
  children?: ReactNode;
};

export function PageIntro({
  eyebrow,
  title,
  description,
  icon: Icon = Compass,
  code = "GK",
  tone,
  steps,
  children,
}: PageIntroProps) {
  return (
    <section className={`page-intro${tone ? ` page-intro-${tone}` : ""}`}>
      <div className="shell">
        <div className="page-intro-mark" aria-hidden="true">
          <Icon />
          <span>{code}</span>
        </div>
        <div className="page-intro-copy">
          <p className="page-intro-path"><span>Geo—Kurdistan</span><ArrowRight aria-hidden="true" />{eyebrow}</p>
          <h1>{title}</h1>
        </div>
        <div className="page-intro-summary">
          <span className="page-intro-summary-label">This page</span>
          <p className="page-lead">{description}</p>
        </div>
        {steps && <ol className="page-intro-steps" aria-label="Suggested path through this page">
          {steps.map((step, index) => <li key={step}><span>{String(index + 1).padStart(2, "0")}</span>{step}</li>)}
        </ol>}
        {children}
      </div>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, text, link }: { eyebrow: string; title: string; text?: string; link?: { href: string; label: string } }) {
  return <div className="section-heading"><div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2>{text && <p>{text}</p>}</div>{link && <Link className="text-link" href={link.href}>{link.label}<span aria-hidden="true">↗</span></Link>}</div>;
}
