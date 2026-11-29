"use client";

import { GeoArchiveIcon } from "@/components/geo-icons";

export default function ExploreError() {
  return (
    <main id="main-content" tabIndex={-1} className="catalog-explorer-page">
      <div className="shell catalog-explorer-surface">
        <div className="catalog-empty-results" role="alert">
          <GeoArchiveIcon aria-hidden="true" />
          <h1>The collection is temporarily unavailable.</h1>
          <p>Please try again in a moment.</p>
          <button
            type="button"
            data-ui-action="primary"
            className="catalog-action catalog-action--primary"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </div>
      </div>
    </main>
  );
}
