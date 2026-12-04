"use client";

import controls from "@/components/dashboard/editor-controls.module.css";

export function CatalogueRetry() {
  return <button className={controls.button} type="button" onClick={() => window.location.reload()}>Try Again</button>;
}
