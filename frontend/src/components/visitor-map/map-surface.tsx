"use client";

import { useEffect, useRef, useState } from "react";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import { parseMapBounds, type PlacePoint } from "@/lib/visitor-map-api";
import styles from "./visitor-map.module.css";

type MarkerPoint = PlacePoint & { id: string; label: string };
type Props = {
  markers: MarkerPoint[];
  selectedId?: string;
  onPick?: (point: PlacePoint) => void;
  onMarkerPick?: (ids: string[]) => void;
  compact?: boolean;
  plainMarker?: boolean;
  allowTouchGestures?: boolean;
  bounds?: string;
  onViewportChange?: (bounds: string) => void;
  terrain?: boolean;
};

export function MapSurface({ markers, selectedId, onPick, onMarkerPick, compact = false, plainMarker = false, allowTouchGestures = true, bounds, onViewportChange, terrain = false }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const pick = useRef(onPick);
  const [library, setLibrary] = useState<typeof import("leaflet") | null>(null);
  const [failed, setFailed] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => { pick.current = onPick; }, [onPick]);
  useEffect(() => {
    let canceled = false;
    void import("leaflet").then((module) => {
      if (!canceled) setLibrary(module);
    }, () => { if (!canceled) setFailed(true); });
    return () => { canceled = true; };
  }, []);

  useEffect(() => {
    if (!library || !host.current) return;
    const instance = library.map(host.current, {
      scrollWheelZoom: false,
      dragging: !compact,
      touchZoom: !compact,
      doubleClickZoom: !compact,
      boxZoom: !compact,
      keyboard: !compact,
      zoomControl: !compact,
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
      minZoom: 3,
      maxZoom: 18,
    }).setView([36.25, 44.25], compact ? 6 : 7);
    instance.attributionControl?.setPrefix(false);
    const tiles = library.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      referrerPolicy: "strict-origin-when-cross-origin",
    });
    tiles.on("tileerror", () => setTileError(true));
    tiles.on("tileload", () => setTileError(false));
    tiles.addTo(instance);
    if (terrain) {
      const pane = instance.createPane("regionalTerrain");
      pane.classList.add(styles.terrainPane);
      // The hillshade uses the same Web Mercator extent as the source elevation tiles.
      library.imageOverlay("/images/atlas/kurdistan-relief.webp",
        [[33.897777, 41.451416], [38.350273, 47.048950]], {
          pane: "regionalTerrain",
          opacity: 0.66,
          attribution: '<a href="https://www.mapzen.com/blog/terrain-tile-service/">Mapzen Terrain</a>',
        }).addTo(instance);
    }
    layer.current = library.layerGroup().addTo(instance);
    instance.on("click", ({ latlng }) => {
      const wrapped = latlng.wrap();
      if (Math.abs(wrapped.lat) <= 85) pick.current?.({ latitude: wrapped.lat, longitude: wrapped.lng });
    });
    const observer = new ResizeObserver(() => instance.invalidateSize({ animate: false }));
    observer.observe(host.current);
    map.current = instance;
    setReady(true);
    return () => {
      observer.disconnect();
      instance.remove();
      layer.current = null;
      map.current = null;
    };
  }, [library, compact, terrain]);

  useEffect(() => {
    if (!library || !layer.current || !map.current) return;
    const markerLayer = layer.current;
    const instance = map.current;
    if (onMarkerPick) {
      const format = new Intl.NumberFormat("en");
      const Marker = library.Marker;
      let activeIds = new Set<string>();
      function drawClusters() {
        if (!library) return;
        const zoom = instance.getZoom();
        const groups: { anchor: ReturnType<typeof instance.project>; points: MarkerPoint[] }[] = [];
        for (const point of markers) {
          const position = instance.project([point.latitude, point.longitude], zoom);
          const group = groups.find(({ anchor }) => anchor.distanceTo(position) < 48);
          if (group) group.points.push(point);
          else groups.push({ anchor: position, points: [point] });
        }
        markerLayer.clearLayers();
        for (const { points } of groups) {
          const count = points.length;
          const bounds = library.latLngBounds(points.map(({ latitude, longitude }) => [latitude, longitude]));
          const center = bounds.getCenter();
          const label = count === 1 ? points[0].label : `${format.format(count)} nearby locations`;
          const marker = library.marker(center, {
            title: label,
            icon: library.divIcon({
              className: `${count > 1 ? styles.clusterPin : styles.discoveryPin}${
                points.some((point) => activeIds.has(point.id)) ? ` ${styles.activeDiscoveryPin}` : ""
              }`,
              html: count > 1 ? format.format(count) : "",
              iconSize: [44, 44],
              iconAnchor: [22, 22],
            }),
          }).addTo(markerLayer);
          function choose() {
            if (count > 1 && zoom < instance.getMaxZoom() && !bounds.getSouthWest().equals(bounds.getNorthEast())) {
              const restoreFocus = marker.getElement() === document.activeElement;
              activeIds.clear();
              onMarkerPick?.([]);
              instance.setView(center, Math.min(zoom + 2, instance.getMaxZoom()), { animate: false });
              if (restoreFocus) {
                const next = markerLayer.getLayers().find((layer) => layer instanceof Marker
                  && instance.getBounds().contains(layer.getLatLng()));
                if (next instanceof Marker) next.getElement()?.focus({ preventScroll: true });
                else host.current?.focus({ preventScroll: true });
              }
            } else {
              const ids = points.map((point) => point.id);
              activeIds = new Set(ids);
              for (const other of markerLayer.getLayers()) {
                if (!(other instanceof Marker)) continue;
                const otherElement = other.getElement();
                otherElement?.classList.toggle(styles.activeDiscoveryPin, other === marker);
                if (otherElement?.hasAttribute("aria-pressed")) {
                  otherElement.setAttribute("aria-pressed", String(other === marker));
                }
              }
              onMarkerPick?.(ids);
            }
          }
          marker.on("click", choose);
          const element = marker.getElement();
          element?.setAttribute("aria-label", label);
          if (count === 1) element?.setAttribute("aria-pressed", String(activeIds.has(points[0].id)));
          element?.addEventListener("keydown", (event) => {
            if (event.key !== " " && event.key !== "Enter") return;
            event.preventDefault();
            event.stopPropagation();
            choose();
          });
        }
      }

      const viewport = parseMapBounds(bounds);
      if (viewport) {
        const east = viewport.east < viewport.west ? viewport.east + 360 : viewport.east;
        instance.fitBounds([[viewport.south, viewport.west], [viewport.north, east]], { animate: false });
      } else if (markers.length) {
        instance.fitBounds(library.latLngBounds(markers.map(({ latitude, longitude }) => [latitude, longitude])), {
          maxZoom: markers.length === 1 ? 10 : 12,
          padding: [36, 36],
          animate: false,
        });
      }
      drawClusters();
      instance.on("zoomend", drawClusters);
      return () => { instance.off("zoomend", drawClusters); };
    }
    const hadMarker = markerLayer.getLayers().length > 0;
    markerLayer.clearLayers();
    markers.forEach((point, index) => {
      library.marker([point.latitude, point.longitude], {
        icon: library.divIcon({
          className: plainMarker ? styles.plainPin : `${styles.pin} ${point.id === selectedId ? styles.selectedPin : ""}`,
          html: plainMarker ? "" : String(index + 1),
          iconSize: plainMarker ? [26, 26] : [44, 44],
          iconAnchor: plainMarker ? [13, 13] : [22, 22],
        }),
        title: point.label,
        alt: point.label,
        keyboard: false,
        interactive: false,
      }).addTo(markerLayer);
    });
    if (markers.length && (!pick.current || !hadMarker)) {
      map.current.fitBounds(library.latLngBounds(markers.map(({ latitude, longitude }) => [latitude, longitude])), {
        maxZoom: markers.length === 1 ? 10 : 12,
        padding: [36, 36],
        animate: false,
      });
    }
  }, [library, markers, compact, plainMarker, selectedId, onMarkerPick, bounds]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !onViewportChange) return;
    const wrap = (value: number) => ((value + 180) % 360 + 360) % 360 - 180;
    function reportViewport() {
      if (!instance || !onViewportChange) return;
      const view = instance.getBounds();
      const west = view.getWest();
      const east = view.getEast();
      const spansWorld = east - west >= 360;
      const values = [spansWorld ? -180 : wrap(west), Math.max(-85, view.getSouth()),
        spansWorld ? 180 : wrap(east), Math.min(85, view.getNorth())];
      const value = values.map((coordinate) => coordinate.toFixed(5)).join(",");
      if (parseMapBounds(value)) onViewportChange(value);
    }
    if (!bounds) reportViewport();
    instance.on("moveend", reportViewport);
    return () => { instance.off("moveend", reportViewport); };
  }, [bounds, library, onViewportChange]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || compact) return;
    const touch = window.matchMedia("(pointer: coarse)");
    function setGestures() {
      if (!instance) return;
      if (touch.matches && !allowTouchGestures) {
        instance.dragging.disable();
        instance.touchZoom.disable();
      } else {
        instance.dragging.enable();
        instance.touchZoom.enable();
      }
    }
    setGestures();
    touch.addEventListener("change", setGestures);
    return () => touch.removeEventListener("change", setGestures);
  }, [allowTouchGestures, compact, library]);

  return <div className={styles.surface}>
    <div ref={host} className={compact ? styles.compactCanvas : styles.canvas} aria-label={onPick ? "Choose a public map location" : "Map of geological places"} role="region" />
    {(failed || tileError) && <p className={styles.mapNotice} role="status">
      {terrain && !failed ? "Street map tiles are temporarily unavailable." : `Basemap unavailable. ${onPick ? "Enter coordinates below." : "Use the place list to browse."}`}
    </p>}
    {!ready && !failed && <p className={styles.mapNotice} role="status">Loading map…</p>}
    {onPick && ready && <button data-ui-action="utility" className={styles.centerButton} type="button" onClick={() => {
      const center = map.current?.getCenter().wrap();
      if (center && Math.abs(center.lat) <= 85) onPick({ latitude: center.lat, longitude: center.lng });
    }}>Use Map Center</button>}
  </div>;
}
