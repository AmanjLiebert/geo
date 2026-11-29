import Link from "@/components/safe-link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, House } from "lucide-react";
import { GeologicalSurveyScene } from "./geological-survey-scene";
import styles from "./under-development.module.css";


type Props = { code: string; title: string; message: string; icon: LucideIcon };

export function UnderDevelopment({ code, title, message, icon: Icon }: Props) {
  return (
    <main id="main-content" tabIndex={-1} className={styles.page} data-development-page>
      <section className={styles.panel} aria-labelledby="development-title">

        <div className={styles.copy}>
          <div className={styles.status}>
            <Icon aria-hidden="true" /> Under development
          </div>

          <h1 id="development-title">{title}</h1>
          <p className={styles.message}>{message}</p>

          <div className={styles.actions}>
            <Link href="/explore" data-ui-action="primary">
              Explore the catalogue <ArrowRight aria-hidden="true" />
            </Link>
            <Link href="/research" data-ui-action="secondary">
              Research library
            </Link>
            <Link href="/" data-ui-action="text" className={styles.homeLink}>
              <House aria-hidden="true" /> Home
            </Link>
          </div>
        </div>

        <div className={styles.visual} aria-hidden="true">
          <GeologicalSurveyScene code={code} />
        </div>
      </section>
    </main>
  );
}
