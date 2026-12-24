// Small map helpers: distance, walking time, and links to Google Maps. No API key needed for any of them.

/** Straight-line distance in metres between two points. */
export function distanceM(lat1, lng1, lat2, lng2) {
  const rad = (d) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(a));
}

/** Walking minutes for a straight-line distance. Streets are not straight, so x1.3, at 72 m per minute. */
export const walkMinutes = (metres) => Math.max(1, Math.round((metres * 1.3) / 72));

export const prettyDistance = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

/** Opens turn-by-turn directions in Google Maps. */
export const navigateUrl = (lat, lng) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;

/** Opens Google Street View at a spot (a real street-level photo of the lane). */
export const streetViewUrl = (lat, lng) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;

/** A satellite picture of the lane: one tile of Esri's free World Imagery, centred near the point. */
export function satelliteTileUrl(lat, lng, zoom = 19) {
  const n = 2 ** zoom;
  const x = Math.floor(((lng + 180) / 360) * n);
  const y = Math.floor(((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n);
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${y}/${x}`;
}
