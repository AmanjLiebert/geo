import Image from "next/image";
import Link from "@/components/safe-link";
import type { AboutContent } from "@/lib/about-content";
import { publicEmailHref } from "@/lib/public-email";
import styles from "./page.module.css";

function profileHref(link: string): string | undefined {
  try {
    const url = new URL(link);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch {
    return;
  }
}

export function AboutArticle({ content, publishedAt, preview = false }: {
  content: AboutContent;
  publishedAt?: string | null;
  preview?: boolean;
}) {
  const Title = preview ? "h2" : "h1";
  const Heading = preview ? "h3" : "h2";
  const ItemHeading = preview ? "h4" : "h3";
  const contact = publicEmailHref(content.contactEmail);
  const paragraphs = content.introduction.trim().split(/\r?\n(?:[ \t]*\r?\n)+/).filter(Boolean);
  const hasActivities = content.activities.length > 0 || Boolean(content.activitiesIntro);
  const sectionPrefix = preview ? "about-preview-" : "about-";
  const activitiesTitle = content.activitiesTitle || "Activities";
  const visionTitle = content.visionTitle || "Vision";
  const profilesTitle = content.profilesTitle || "Team";
  const contactTitle = content.contactTitle || "Contact";
  return (
    <article className={styles.article}>
      <div className={styles.feature}>
        <header className={styles.masthead}>
          <Title>{content.title || "About Geo-Kurdistan"}</Title>
          {content.tagline && <p>{content.tagline}</p>}
        </header>
        <div className={styles.lead}>
          {paragraphs.length > 0 && <div className={styles.intro}>{paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>}
          <figure className={styles.heroImage}>
            <div><Image src="/images/atlas/rawandiz-canyon.jpg" fill sizes="(max-width: 720px) 100vw, 440px" alt="Layered rock walls in Rawandiz Canyon" /></div>
            <figcaption>
              <a href="https://commons.wikimedia.org/wiki/File:Rawandiz_Canyon_(Kharand)_01.jpg">Rawandiz Canyon</a> · Khoshhat · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
            </figcaption>
          </figure>
        </div>
      </div>

      <div className={styles.body}>
        <div className={styles.sections}>
          {hasActivities && (
            <section className={`${styles.section} ${styles.activitiesSection}`} aria-labelledby={`${sectionPrefix}activities`}>
              <Heading id={`${sectionPrefix}activities`}>{activitiesTitle}</Heading>
              {content.activitiesIntro && <p>{content.activitiesIntro}</p>}
              {content.activities.length > 0 && <ul className={styles.activities}>
                {content.activities.map((activity, index) => (
                  <li key={index} className={styles.activity}>
                    <ItemHeading>{activity.title}</ItemHeading>
                    {activity.description && <p>{activity.description}</p>}
                  </li>
                ))}
              </ul>}
              {!preview && <Link href="/#places">See what’s in development</Link>}
            </section>
          )}

          {content.vision && <section className={styles.section} aria-labelledby={`${sectionPrefix}vision`}>
            <Heading id={`${sectionPrefix}vision`}>{visionTitle}</Heading>
            <p>{content.vision}</p>
          </section>}

          {content.profiles.length > 0 && <section className={styles.section} aria-labelledby={`${sectionPrefix}team`}>
            <Heading id={`${sectionPrefix}team`}>{profilesTitle}</Heading>
            <ul className={styles.people}>
              {content.profiles.map((person, index) => {
                const email = publicEmailHref(person.email);
                const link = profileHref(person.link);
                return (
                  <li key={index} className={styles.person}>
                    <ItemHeading>{person.name}</ItemHeading>
                    {person.description && <p>{person.description}</p>}
                    {(email || link) && <div className={styles.personLinks}>
                      {email && <a href={email}>{person.email}</a>}
                      {link && <a href={link} aria-label={`Visit ${person.name}'s profile`}>View profile</a>}
                    </div>}
                  </li>
                );
              })}
            </ul>
          </section>}

          {contact && <section className={styles.section} aria-labelledby={`${sectionPrefix}contact`}>
            <Heading id={`${sectionPrefix}contact`}>{contactTitle}</Heading>
            <a href={contact}>{content.contactEmail}</a>
          </section>}
        </div>
      </div>

      {(content.closing || publishedAt) && <footer className={styles.closing}>
        {content.closing && <p>{content.closing}</p>}
        {publishedAt && <time dateTime={publishedAt}>Published {new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "Asia/Baghdad" }).format(new Date(publishedAt))}</time>}
      </footer>}
    </article>
  );
}
