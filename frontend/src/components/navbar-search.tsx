"use client";

import Link from "@/components/safe-link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { createPortal } from "react-dom";
import { GeoCloseIcon, GeoSearchIcon } from "@/components/geo-icons";
import styles from "./navbar-search.module.css";

type Suggestion = { kind: string; slug: string; title: string; href: string };

export function NavbarSearch() {
  const [open, setOpen] = useState(false);
  const [rendered, setRendered] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [suggestions, setSuggestions] = useState<{ query: string; results: Suggestion[]; unavailable: boolean } | null>(null);
  const term = query.trim();
  const current = suggestions?.query === term ? suggestions : null;

  useEffect(() => {
    if (!open || term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/search/suggestions?${new URLSearchParams({ q: term })}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Suggestions unavailable");
        const data = await response.json() as { results: Suggestion[]; recordsUnavailable: boolean };
        if (!controller.signal.aborted) setSuggestions({ query: term, results: data.results, unavailable: data.recordsUnavailable });
      } catch {
        if (!controller.signal.aborted) setSuggestions({ query: term, results: [], unavailable: true });
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, term]);

  const openSearch = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    setRendered(true);
    setOpen(true);
  };

  const closeSearch = useCallback(() => {
    setOpen(false);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => setRendered(false), 260);
  }, []);

  useEffect(() => {
    if (!rendered) return;
    const trigger = triggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeSearch();
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('a, button:not([disabled]), input, [tabindex]:not([tabindex="-1"])'));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      trigger?.focus();
    };
  }, [closeSearch, rendered]);

  useEffect(() => () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  }, []);

  return <div className={styles.root}>
    <button ref={triggerRef} className="brutal-search" type="button" aria-label="Search the archive" aria-expanded={open} aria-controls="navbar-search-panel" onClick={open ? closeSearch : openSearch}>
      {open ? <GeoCloseIcon className="navigation-search-icon" aria-hidden="true" /> : <GeoSearchIcon className="navigation-search-icon" aria-hidden="true" />}
    </button>
    {rendered && createPortal(<div className={`${styles.overlay} ${open ? styles.overlayOpen : styles.overlayClosing}`} onPointerDown={(event) => { if (event.target === event.currentTarget) closeSearch(); }}>
      <div ref={dialogRef} className={`${styles.dialog} ${open ? styles.dialogOpen : styles.dialogClosing}`} id="navbar-search-panel" role="dialog" aria-modal="true" aria-label="Search the geological archive">
        <form className={styles.form} action="/search" onSubmit={closeSearch}>
          <GeoSearchIcon aria-hidden="true" />
          <label className="sr-only" htmlFor="navbar-search-input">Search the geological archive</label>
          <input ref={inputRef} id="navbar-search-input" name="q" value={query} onChange={(event) => { setSuggestions(null); setQuery(event.target.value); }} maxLength={120} autoComplete="off" placeholder="Search…" />
          <button className={styles.escape} type="button" onClick={closeSearch} aria-label="Close search">ESC</button>
        </form>
        {term.length > 1 && <div className={styles.matches} aria-live="polite">
          {!current && <p>Searching…</p>}
          {current?.unavailable && <p>Published record suggestions are temporarily unavailable.</p>}
          {current && !current.unavailable && current.results.length === 0 && <p>No suggestions found</p>}
          {current?.results.map((result) => <Link href={result.href} key={`${result.kind}-${result.slug}`} onClick={closeSearch}><span>{result.title}</span><ArrowUpRight aria-hidden="true" /></Link>)}
          <Link href={`/search?${new URLSearchParams({ q: term })}`} onClick={closeSearch}><span>See all results</span><ArrowUpRight aria-hidden="true" /></Link>
        </div>}
      </div>
    </div>, document.body)}
  </div>;
}
