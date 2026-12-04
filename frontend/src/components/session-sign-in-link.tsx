"use client";

import { useSyncExternalStore, type ComponentProps } from "react";
import { usePathname } from "next/navigation";
import Link from "@/components/safe-link";
import { accountSignInHref } from "@/lib/account-return";

function subscribe(update: () => void) {
  window.addEventListener("popstate", update);
  return () => window.removeEventListener("popstate", update);
}

export function SessionSignInLink({ destination, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { destination?: string }) {
  const pathname = usePathname();
  const search = useSyncExternalStore(subscribe, () => window.location.search, () => "");
  return <Link href={accountSignInHref(destination ?? (pathname + search))} {...props} />;
}
