// A clean street map in the style of the big map apps, drawn from OpenStreetMap data served by OpenFreeMap (free, no key).
// Shops, sights, schools and airports have no names on purpose: those would give the answers away.
import type { ExpressionSpecification, FilterSpecification, GeoJSONSourceSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import { msg, type Translate } from "@/lib/i18n";
import type { Lang } from "@/shared/lang";
import { JORDAN_BORDER } from "./jordanMaps";

const TILES = "https://tiles.openfreemap.org";
/** In the language of the players where the map has it, in the other one otherwise. */
const NAMES: Record<Lang, ExpressionSpecification> = {
  en: ["coalesce", ["get", "name:en"], ["get", "name_en"], ["get", "name:latin"], ["get", "name"], ""],
  ar: ["coalesce", ["get", "name:ar"], ["get", "name"], ["get", "name:nonlatin"], ["get", "name:en"], ""],
};

const width = (...stops: number[]): ExpressionSpecification => ["interpolate", ["exponential", 1.4], ["zoom"], ...stops];
const isClass = (...names: string[]): FilterSpecification => ["match", ["get", "class"], names, true, false];

/** Every road is a wide dark line with a narrower bright one on top. */
function road(id: string, classes: string[], minzoom: number, color: string, edge: string, inner: number[], outer: number[]): [LayerSpecification, LayerSpecification] {
  const base = { type: "line", source: "map", "source-layer": "transportation", minzoom, filter: isClass(...classes), layout: { "line-cap": "round", "line-join": "round" } } as const;
  return [
    { ...base, id: `${id}-edge`, paint: { "line-color": edge, "line-width": width(...outer) } },
    { ...base, id, paint: { "line-color": color, "line-width": width(...inner) } },
  ];
}

const ROADS = [
  road("path", ["service", "track", "path"], 14.5, "#ffffff", "#dcdfe6", [14, 0.6, 18, 6], [14, 1.2, 18, 8]),
  road("minor", ["minor"], 11.5, "#ffffff", "#cfd4de", [11.5, 0.5, 14, 3, 18, 16], [11.5, 0.9, 14, 4.4, 18, 19]),
  road("tertiary", ["tertiary"], 9.5, "#ffffff", "#bfc6d3", [9.5, 0.6, 14, 5.5, 18, 22], [9.5, 1.3, 14, 7.2, 18, 25]),
  road("secondary", ["secondary"], 7.5, "#fff3c4", "#dcb964", [7.5, 0.6, 11, 2, 14, 7, 18, 26], [7.5, 1.4, 11, 3.2, 14, 9, 18, 29]),
  road("primary", ["primary"], 6, "#ffe08a", "#d9a63c", [6, 0.7, 11, 2.8, 14, 8, 18, 28], [6, 1.6, 11, 4.2, 14, 10, 18, 31]),
  road("motorway", ["motorway", "trunk"], 4, "#ffb950", "#d2801c", [5, 1, 11, 3.6, 14, 9, 18, 32], [5, 2, 11, 5.2, 14, 11.5, 18, 35]),
];

/** Names abroad are only clutter. */
const IN_JORDAN: ExpressionSpecification = ["within", { type: "Polygon", coordinates: [JORDAN_BORDER] }];

/** The map data names only Amman when the whole country is in view, so these help you find your way. */
const CITIES: [string, number, number][] = [
  [msg("Irbid"), 35.85, 32.556],
  [msg("Azraq"), 36.82, 31.84],
  [msg("Karak"), 35.704, 31.182],
  [msg("Ma'an"), 35.734, 30.196],
  [msg("Aqaba"), 35.006, 29.532],
];

/** The parts of Amman people talk about. The map data would show official district names here instead. */
const AREAS: [string, number, number][] = [
  [msg("Downtown"), 35.934, 31.951],
  [msg("Jabal Amman"), 35.918, 31.95],
  [msg("Weibdeh"), 35.922, 31.958],
  [msg("Abdali"), 35.907, 31.964],
  [msg("Abdoun"), 35.889, 31.947],
  [msg("Sweifieh"), 35.864, 31.958],
  [msg("Deir Ghbar"), 35.861, 31.94],
  [msg("Shmeisani"), 35.896, 31.971],
  [msg("Rabieh"), 35.879, 31.973],
  [msg("Khalda"), 35.831, 31.995],
  [msg("Tla' Al-Ali"), 35.864, 31.997],
  [msg("Sports City"), 35.902, 31.985],
  [msg("Tabarbour"), 35.947, 32.003],
  [msg("Marka"), 35.985, 31.981],
  [msg("Ashrafieh"), 35.938, 31.94],
  [msg("Wehdat"), 35.939, 31.929],
];

const named = (t: Translate, spots: [string, number, number][]): GeoJSONSourceSpecification => ({
  type: "geojson",
  data: { type: "FeatureCollection", features: spots.map(([name, lon, lat]) => ({ type: "Feature", properties: { name: t(name) }, geometry: { type: "Point", coordinates: [lon, lat] } })) },
});

function placeName(name: ExpressionSpecification, id: string, classes: string[], minzoom: number, size: number[], color: string, bold: boolean): LayerSpecification {
  return {
    id,
    type: "symbol",
    source: "map",
    "source-layer": "place",
    minzoom,
    filter: ["all", isClass(...classes), IN_JORDAN, ["!", ["in", "منطقة", ["to-string", name]]]] as FilterSpecification,
    layout: {
      "text-field": name,
      "text-font": [bold ? "Noto Sans Bold" : "Noto Sans Regular"],
      "text-size": ["interpolate", ["linear"], ["zoom"], ...size],
      "text-max-width": 8,
      "text-padding": 4,
      "symbol-sort-key": ["coalesce", ["get", "rank"], 99],
    },
    paint: { "text-color": color, "text-halo-color": "#ffffff", "text-halo-width": 1.6 },
  };
}

function streetName(name: ExpressionSpecification, id: string, classes: string[], minzoom: number): LayerSpecification {
  return {
    id,
    type: "symbol",
    source: "map",
    "source-layer": "transportation_name",
    minzoom,
    filter: isClass(...classes),
    layout: { "symbol-placement": "line", "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": ["interpolate", ["linear"], ["zoom"], 12, 11, 17, 15], "symbol-spacing": 260 },
    paint: { "text-color": "#4c5566", "text-halo-color": "#ffffff", "text-halo-width": 1.5 },
  };
}

const EVERYWHERE: [number, number][] = [[-20, 0], [80, 0], [80, 60], [-20, 60], [-20, 0]];

export const streetStyle = (t: Translate): StyleSpecification => ({
  version: 8,
  glyphs: `${TILES}/fonts/{fontstack}/{range}.pbf`,
  sources: {
    map: { type: "vector", url: `${TILES}/planet` },
    abroad: { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [EVERYWHERE, JORDAN_BORDER] } } },
    cities: named(t, CITIES),
    areas: named(t, AREAS),
    lines: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
  },
  layers: [
    { id: "land", type: "background", paint: { "background-color": "#f1efe9" } },
    { id: "town", type: "fill", source: "map", "source-layer": "landuse", filter: isClass("residential", "commercial", "retail", "suburb", "neighbourhood"), paint: { "fill-color": "#e8e8ec" } },
    { id: "green", type: "fill", source: "map", "source-layer": "landcover", filter: isClass("grass", "wood", "farmland"), paint: { "fill-color": "#cfe9c6", "fill-opacity": 0.75 } },
    { id: "park", type: "fill", source: "map", "source-layer": "park", paint: { "fill-color": "#bfe5b8", "fill-opacity": 0.5 } },
    { id: "campus", type: "fill", source: "map", "source-layer": "landuse", filter: isClass("school", "university", "college", "hospital", "stadium", "pitch"), paint: { "fill-color": "#e3dcf3" } },
    { id: "runway", type: "line", source: "map", "source-layer": "aeroway", minzoom: 11, paint: { "line-color": "#d5d9e4", "line-width": width(11, 2, 16, 24) } },
    { id: "water", type: "fill", source: "map", "source-layer": "water", paint: { "fill-color": "#8fd0f2" } },
    { id: "stream", type: "line", source: "map", "source-layer": "waterway", minzoom: 9, paint: { "line-color": "#8fd0f2", "line-width": width(9, 0.6, 16, 4) } },
    { id: "building", type: "fill", source: "map", "source-layer": "building", minzoom: 14, paint: { "fill-color": "#dcdbe1", "fill-outline-color": "#c6c5ce" } },
    ...ROADS.map(([edge]) => edge),
    ...ROADS.map(([, top]) => top),
    { id: "rail", type: "line", source: "map", "source-layer": "transportation", minzoom: 10, filter: isClass("rail"), paint: { "line-color": "#a4a8b5", "line-width": 1.5, "line-dasharray": [4, 3] } },
    // Fades the neighbors when the whole country is in view.
    { id: "abroad", type: "fill", source: "abroad", maxzoom: 10.5, paint: { "fill-color": "#5b6b7d", "fill-opacity": ["interpolate", ["linear"], ["zoom"], 8, 0.42, 10.5, 0] } },
    { id: "border", type: "line", source: "map", "source-layer": "boundary", filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]], paint: { "line-color": "#6a5a8c", "line-width": width(5, 1.4, 12, 3) } },
    streetName(NAMES[t.lang], "street-name-small", ["minor", "service"], 14.5),
    streetName(NAMES[t.lang], "street-name", ["tertiary", "secondary", "primary", "trunk", "motorway"], 12),
    placeName(NAMES[t.lang], "area", ["suburb", "neighbourhood", "quarter"], 13.5, [13, 12, 16, 16], "#5d5480", false),
    placeName(NAMES[t.lang], "village", ["village", "hamlet"], 9, [9, 11, 14, 15], "#4a5162", false),
    placeName(NAMES[t.lang], "town-name", ["town"], 7, [7, 11, 13, 18], "#2f3646", true),
    placeName(NAMES[t.lang], "city", ["city"], 4, [5, 13, 12, 22], "#1d2330", true),
    { id: "cities", type: "symbol", source: "cities", maxzoom: 7, layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Bold"], "text-size": 13 }, paint: { "text-color": "#2f3646", "text-halo-color": "#ffffff", "text-halo-width": 1.6 } },
    { id: "areas", type: "symbol", source: "areas", minzoom: 9.9, maxzoom: 13.5, layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Bold"], "text-size": ["interpolate", ["linear"], ["zoom"], 10.5, 11, 13, 15] }, paint: { "text-color": "#5d5480", "text-halo-color": "#ffffff", "text-halo-width": 1.6 } },
    { id: "lines-edge", type: "line", source: "lines", layout: { "line-cap": "round" }, paint: { "line-color": "#ffffff", "line-width": 7 } },
    { id: "lines", type: "line", source: "lines", layout: { "line-cap": "round" }, paint: { "line-color": ["case", ["get", "mine"], "#e2475a", "#3a3f55"], "line-width": 3.5, "line-dasharray": [0.2, 1.9] } },
  ],
});
