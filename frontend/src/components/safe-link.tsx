import type { AnchorHTMLAttributes } from "react";

type SafeLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
};

/**
 * Uses native document navigation so Cloudflare does not invoke vinext's
 * unstable client-router bridge. In-page Explore navigation remains client-side
 * through its view-state controller.
 */
export default function SafeLink({ href, ...props }: SafeLinkProps) {
  return <a href={href} {...props} />;
}
