"use client";

import { useEffect, useRef, useState } from "react";

export function useUnsavedChanges(dirty: boolean) {
  const [pendingExit, setPendingExit] = useState<(() => void) | null>(null);
  const allowUnload = useRef(false);

  useEffect(() => {
    if (!dirty) return;

    function beforeUnload(event: BeforeUnloadEvent) {
      if (allowUnload.current) return;
      event.preventDefault();
      event.returnValue = "";
    }

    function guardLink(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(anchor instanceof HTMLAnchorElement) || anchor.download || (anchor.target && anchor.target !== "_self")) return;
      const destination = new URL(anchor.href);
      if (!["http:", "https:"].includes(destination.protocol)) return;
      if (destination.origin === location.origin && destination.pathname === location.pathname &&
          destination.search === location.search && destination.hash) return;

      event.preventDefault();
      event.stopPropagation();
      setPendingExit(() => () => {
        allowUnload.current = true;
        location.assign(destination.href);
      });
    }

    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", guardLink, true);
    return () => {
      document.removeEventListener("click", guardLink, true);
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, [dirty]);

  return {
    pendingExit,
    requestDiscard(action: () => void) {
      if (dirty) setPendingExit(() => action);
      else action();
    },
    keepEditing() { setPendingExit(null); },
    discardChanges() {
      setPendingExit(null);
      pendingExit?.();
    },
  };
}
