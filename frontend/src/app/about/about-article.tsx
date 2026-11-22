import Image from "next/image";
import { ArrowUpRight, Mail } from "lucide-react";
import type { AboutContent } from "@/lib/about-content";
import styles from "./page.module.css";

function emailHref(email: string): string | undefined {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
    ? `mailto:${encodeURIComponent(email).replace("%40", "@")}`
    : undefined;
}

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
  const contact = emailHref(content.contactEmail);
  return (
    <article className={styles.article}>
      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <Title>{content.title || "About Geo-Kurdistan"}</Title>
          {content.tagline && <p>{content.tagline}</p>}
          {contact && <a className={styles.heroContact} href={contact}><Mail size={18} aria-hidden="true" /> Email Geo-Kurdistan</a>}
        </div>
        <figure className={styles.heroImage}>
          <Image src="/images/atlas/rawandiz-canyon.jpg" fill sizes="(max-width: 720px) 100vw, 45vw" alt="Layered rock walls in Rawandiz Canyon" />
          <figcaption>
            <a href="https://commons.wikimedia.org/wiki/File:Rawandiz_Canyon_(Kharand)_01.jpg">Rawandiz Canyon</a> · Khoshhat · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
          </figcaption>
        </figure>
      </header>

      {content.introduction && <div className={styles.intro}>{content.introduction}</div>}

      {(content.activities.length > 0 || content.activitiesIntro) && (
        <section className={styles.section}>
          {content.activitiesTitle && <Heading>{content.activitiesTitle}</Heading>}
          {content.activitiesIntro && <p className={styles.sectionIntro}>{content.activitiesIntro}</p>}
          {content.activities.length > 0 && <ul className={styles.activities}>
            {content.activities.map((activity, index) => (
              <li key={index} className={styles.activity}>
                <ItemHeading>{activity.title}</ItemHeading>
                {activity.description && <p>{activity.description}</p>}
              </li>
            ))}
          </ul>}
        </section>
      )}

      {content.vision && <section className={styles.vision}>
        {content.visionTitle && <Heading>{content.visionTitle}</Heading>}
        <p>{content.vision}</p>
      </section>}

      {content.profiles.length > 0 && <section className={styles.section}>
        {content.profilesTitle && <Heading>{content.profilesTitle}</Heading>}
        <ul className={styles.people}>
          {content.profiles.map((person, index) => {
            const email = emailHref(person.email);
            const link = profileHref(person.link);
            return (
              <li key={index} className={styles.person}>
                <ItemHeading>{person.name}</ItemHeading>
                {person.description && <p>{person.description}</p>}
                {(email || link) && <div className={styles.personLinks}>
                  {email && <a href={email}><Mail size={16} aria-hidden="true" />{person.email}</a>}
                  {link && <a href={link} aria-label={`Visit ${person.name}'s profile`}><ArrowUpRight size={16} aria-hidden="true" />Profile link</a>}
                </div>}
              </li>
            );
          })}
        </ul>
      </section>}

      {contact && <section className={styles.contact}>
        {content.contactTitle && <Heading>{content.contactTitle}</Heading>}
        <a href={contact}><Mail size={20} aria-hidden="true" />{content.contactEmail}</a>
      </section>}

      {(content.closing || publishedAt) && <footer className={styles.closing}>
        {content.closing && <p>{content.closing}</p>}
        {publishedAt && <time dateTime={publishedAt}>Updated {new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "Asia/Baghdad" }).format(new Date(publishedAt))}</time>}
      </footer>}
    </article>
  );
}
