"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AttributionControl, LngLatBounds, Map as StreetMapView, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource, type LngLatBoundsLike } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { translate, useT } from "@/lib/i18n";
import { MAPS, type MapId, type Pin } from "@/shared/whereInJordan";
import { streetStyle } from "./streetStyle";

// The map draws in a background thread. The bundler has to be told about that file, the library cannot find it by itself.
setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

export interface MapPin {
  id: string;
  pin: Pin;
  mine: boolean;
  look: React.ReactNode;
}

const bounds = ([west, south, east, north]: readonly [number, number, number, number]): LngLatBoundsLike => [west, south, east, north];

/** Something drawn by React that sticks to a spot on the map. The bottom middle is the exact point. */
function Pinned({ map, pin, onDrag, front, children }: { map: StreetMapView; pin: Pin; onDrag?: (pin: Pin) => void; front?: boolean; children: React.ReactNode }) {
  const [el] = useState(() => document.createElement("div"));
  const marker = useRef<Marker | null>(null);
  const drag = useRef(onDrag);
  const { lat, lon } = pin;
  useEffect(() => {
    drag.current = onDrag;
    marker.current?.setDraggable(onDrag !== undefined);
  });
  useEffect(() => {
    if (!marker.current) {
      marker.current = new Marker({ element: el, anchor: "bottom", draggable: drag.current !== undefined }).setLngLat([lon, lat]).addTo(map);
      marker.current.getElement().style.zIndex = front ? "2" : "1";
      marker.current.on("dragend", () => {
        const at = marker.current?.getLngLat();
        if (at) drag.current?.({ lat: at.lat, lon: at.lng });
      });
    } else marker.current.setLngLat([lon, lat]);
  }, [map, el, lat, lon, front]);
  useEffect(() => () => {
    marker.current?.remove();
    marker.current = null;
  }, [map]);
  return createPortal(children, el);
}

interface StreetMapProps {
  mapId: MapId;
  /** Changes every round, to start again from the whole view. */
  round: number;
  pins: MapPin[];
  /** Null while guessing. The map then flies to it. */
  answer: { pin: Pin; look: React.ReactNode } | null;
  /** Called with the tapped spot. Leave out when the pin can no longer move. */
  onPick?: (pin: Pin) => void;
}

/**
 * How close the map goes at the reveal. One level closer is four times as many new streets to load,
 * and by then the next photo is already waiting.
 */
const ANSWER_ZOOM = 13;

/** One live map for the whole game: making a new one every round would be slow. */
export default function StreetMap({ mapId, round, pins, answer, onPick }: StreetMapProps) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<StreetMapView | null>(null);
  const [ready, setReady] = useState(false);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });

  useEffect(() => {
    if (!box.current) return;
    // Not from the hook: another language must not build a new map.
    const t = translate();
    const view = new StreetMapView({
      container: box.current,
      style: streetStyle(t),
      locale: {
        "Map.Title": t("Map"),
        "Marker.Title": t("Map marker"),
        "NavigationControl.ZoomIn": t("Zoom in"),
        "NavigationControl.ZoomOut": t("Zoom out"),
      },
      bounds: bounds(MAPS.jordan.view),
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      maxZoom: 17.5,
      fadeDuration: 120,
    });
    view.touchZoomRotate.disableRotation();
    view.keyboard.disableRotation();
    view.addControl(new AttributionControl({ compact: false }), "bottom-right");
    view.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
    // A click is a tap that did not move, so dragging and pinching never drop a pin.
    view.on("click", (e) => pick.current?.({ lat: e.lngLat.lat, lon: e.lngLat.lng }));
    view.once("load", () => setReady(true));
    setMap(view);
    return () => {
      setMap(null);
      setReady(false);
      view.remove();
    };
  }, []);

  useEffect(() => {
    if (!map) return;
    map.setMaxBounds(null);
    map.fitBounds(bounds(MAPS[mapId].view), { padding: 8, duration: 700 });
    // Set after the flight, or it would be cut short at the edge.
    const settle = setTimeout(() => map.setMaxBounds(bounds(MAPS[mapId].limits)), 800);
    return () => clearTimeout(settle);
  }, [map, mapId, round]);

  const target = answer?.pin;
  const revealed = target !== undefined;
  useEffect(() => {
    if (!map || !ready) return;
    const lines = map.getSource<GeoJSONSource>("lines");
    lines?.setData({
      type: "FeatureCollection",
      features: target
        ? pins.map((p) => ({
            type: "Feature",
            properties: { mine: p.mine },
            geometry: { type: "LineString", coordinates: [[p.pin.lon, p.pin.lat], [target.lon, target.lat]] },
          }))
        : [],
    });
    if (!target) return;
    const all = new LngLatBounds([target.lon, target.lat], [target.lon, target.lat]);
    for (const p of pins) all.extend([p.pin.lon, p.pin.lat]);
    // Room for the photo and the names above the pins.
    map.fitBounds(all, { padding: { top: Math.min(210, map.getContainer().clientHeight * 0.4), bottom: 45, left: 60, right: 60 }, maxZoom: ANSWER_ZOOM, duration: 700 });
    // Only when the answer comes out: the pins do not change after that.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, ready, revealed, round]);

  return (
    <div dir="ltr" className="street-map absolute inset-0 bg-[#f1efe9]">
      <div ref={box} className="h-full w-full" />
      {!ready && <p className="absolute inset-0 grid place-items-center font-bold text-night/70"><bdi>{t("Loading the map...")}</bdi></p>}
      {map &&
        pins.map((p) => (
          <Pinned key={p.id} map={map} pin={p.pin} front={p.mine} onDrag={p.mine ? onPick : undefined}>
            {p.look}
          </Pinned>
        ))}
      {map && answer && (
        <Pinned key={`answer-${round}`} map={map} pin={answer.pin} front>
          {answer.look}
        </Pinned>
      )}
    </div>
  );
}
