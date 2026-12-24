import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { renderToStaticMarkup } from 'react-dom/server';
import L from 'leaflet';
import { Circle, CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { Bike, CarFront, Eye, LocateFixed, Navigation } from 'lucide-react';
import LaneSurvey from '@/components/LaneSurvey';
import { Chip, Fresh, Segmented, StatusPill } from '@/components/ui';
import { distanceM, navigateUrl, prettyDistance, satelliteTileUrl, streetViewUrl, walkMinutes } from '@/lib/geo';
import { rupee } from '@/lib/format';
import { useCatalog, useSlotState, useStore, useT } from '@/store/AppStore';

const PIN_ICONS = { car: CarFront, bike: Bike };

// One pin per lane: a car or a bike inside a coloured circle, with the number of free bays on it.
// Green = at least one free bay, red = full. (A pin per bay would pile up, the bays of a lane are only metres apart.)
const iconCache = new Map();
function pinIcon(vehicle, freeCount) {
  const key = `${vehicle}-${freeCount}`;
  if (!iconCache.has(key)) {
    const Icon = PIN_ICONS[vehicle];
    const html = renderToStaticMarkup(
      <div className={`map-pin ${freeCount > 0 ? 'map-pin-free' : 'map-pin-full'}`}>
        <Icon size={22} color="#fff" strokeWidth={2.3} />
        <span className="map-pin-count">{freeCount}</span>
      </div>,
    );
    iconCache.set(key, L.divIcon({ html, className: 'map-pin-wrap', iconSize: [44, 44], iconAnchor: [22, 22], popupAnchor: [0, -22] }));
  }
  return iconCache.get(key);
}

/** Moves the map when you pick another area. */
function FlyTo({ lat, lng, zoom = 17 }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo([lat, lng], zoom, { duration: 0.8 });
  }, [lat, lng, zoom, map]);
  return null;
}

const RADII = [250, 650, 1000];
const LAYERS = {
  street: { label: 'Map', url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' },
  satellite: { label: 'Satellite', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attribution: 'Imagery &copy; Esri' },
};

/** All lanes on a map. Uses OpenStreetMap, so no API key is needed. Cars first. */
export default function MapPage() {
  const t = useT();
  const { slots } = useStore();
  const { areas, lanes } = useCatalog();
  const stateOf = useSlotState();
  const [areaId, setAreaId] = useState('sitabuldi');
  const [vehicleType, setVehicleType] = useState('car');
  const [layer, setLayer] = useState('street');
  const [me, setMe] = useState(null); // { lat, lng, accuracy } once the driver shares the location
  const [radius, setRadius] = useState(650);
  const [locError, setLocError] = useState('');
  const [focus, setFocus] = useState(null);
  const area = areas.find((a) => a.id === areaId) ?? areas[0];

  const pins = useMemo(
    () =>
      lanes
        .map((lane) => {
          const bays = slots.filter((s) => s.laneId === lane.id && s.vehicle === vehicleType).map((slot) => ({ slot, state: stateOf(slot) }));
          const metres = me ? distanceM(me.lat, me.lng, lane.lat, lane.lng) : null;
          return { lane, bays, free: bays.filter((b) => b.state.status === 'free').length, metres };
        })
        .filter((p) => p.bays.length > 0)
        // once we know where the driver is, only lanes inside the chosen walking radius are shown
        .filter((p) => p.metres === null || p.metres <= radius * 1.3),
    [lanes, slots, vehicleType, stateOf, me, radius],
  );

  // the closest lanes that have a free bay, nearest first
  const nearest = useMemo(() => (me ? pins.filter((p) => p.free > 0).sort((a, b) => a.metres - b.metres).slice(0, 4) : []), [pins, me]);

  const findMe = () => {
    setLocError('');
    if (!navigator.geolocation) return setLocError('Location is not available on this device.');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy };
        setMe(next);
        setFocus({ lat: next.lat, lng: next.lng, zoom: 17 });
      },
      () => setLocError('Could not get your location. Allow location access for this site (it needs https).'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="map-page">
      <div className="map-controls">
        <div className="chips chips-scroll">
          {areas.map((a) => <Chip key={a.id} selected={a.id === area?.id} onClick={() => setAreaId(a.id)}>{a.name}</Chip>)}
        </div>
        <div className="map-tools">
          <button type="button" className="map-tool" onClick={findMe}><LocateFixed size={16} aria-hidden /> Near me</button>
          {Object.entries(LAYERS).map(([key, l]) => (
            <button key={key} type="button" className={`map-tool ${layer === key ? 'map-tool-on' : ''}`} onClick={() => setLayer(key)}>{l.label}</button>
          ))}
        </div>
        <Segmented value={vehicleType} onChange={setVehicleType} options={[
          { key: 'car', label: t('car'), icon: CarFront },
          { key: 'bike', label: t('bike'), icon: Bike },
        ]} />
      </div>

      {me ? (
        <div className="map-radius">
          {RADII.map((r) => <Chip key={r} selected={r === radius} onClick={() => setRadius(r)}>{r < 1000 ? `${r} m` : '1 km'}</Chip>)}
          <span className="small muted">{pins.length} lane{pins.length === 1 ? '' : 's'} within a {Math.round((radius * 1.3) / 72)} min walk</span>
        </div>
      ) : null}
      {locError ? <p className="form-error map-note">{locError}</p> : null}

      {area ? (
        <MapContainer center={[area.lat, area.lng]} zoom={17} className="map" scrollWheelZoom>
          <TileLayer key={layer} attribution={LAYERS[layer].attribution} url={LAYERS[layer].url} maxZoom={19} />
          <FlyTo lat={focus?.lat ?? area.lat} lng={focus?.lng ?? area.lng} zoom={focus?.zoom ?? 17} />
          {me ? (
            <>
              <Circle center={[me.lat, me.lng]} radius={radius} pathOptions={{ color: '#0a4db3', weight: 1, fillOpacity: 0.06 }} />
              <CircleMarker center={[me.lat, me.lng]} radius={8} pathOptions={{ color: '#fff', weight: 3, fillColor: '#0a4db3', fillOpacity: 1 }}><Popup>You are here</Popup></CircleMarker>
            </>
          ) : null}
          {pins.map(({ lane, bays, free, metres }) => (
            <Marker key={`${lane.id}-${vehicleType}-${free}`} position={[lane.lat, lane.lng]} icon={pinIcon(vehicleType, free)}>
              <Popup minWidth={240}>
                <div className="map-popup">
                  <img className="map-photo" src={satelliteTileUrl(lane.lat, lane.lng)} alt={`Satellite view of ${lane.name}`} loading="lazy" width="240" height="120" />
                  <strong>{lane.name} · {areas.find((a) => a.id === lane.areaId)?.name}</strong>
                  <span className="small">{lane.hint}</span>
                  <span className="small"><b className="free-text">{t('freeCount', { n: free })}</b> · {lane.kind === 'private' ? t('private') : t('public')}{metres !== null ? ` · ${prettyDistance(metres)} · ${walkMinutes(metres)} min walk` : ''}</span>
                  <Fresh at={bays.reduce((m, b) => Math.max(m, b.slot.updatedAt ?? 0), 0) || null} />
                  {lane.surveyed ? <LaneSurvey laneId={lane.id} compact /> : null}
                  <div className="map-actions">
                    <a className="map-link" href={navigateUrl(lane.lat, lane.lng)} target="_blank" rel="noreferrer"><Navigation size={14} aria-hidden /> Navigate</a>
                    <a className="map-link" href={streetViewUrl(lane.lat, lane.lng)} target="_blank" rel="noreferrer"><Eye size={14} aria-hidden /> Street View</a>
                  </div>
                  <div className="map-bays">
                    {bays.map(({ slot, state }) => (
                      <Link key={slot.id} to={`/book/${slot.id}`} className="map-bay">
                        <b>{slot.label}</b>
                        <StatusPill status={state.status} probably={state.probably} />
                        <span className="small">{slot.pricePerHour > 0 ? rupee(slot.pricePerHour) : t('freeOfCost')}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      ) : null}

      {nearest.length ? (
        <div className="map-nearest">
          {nearest.map(({ lane, free, metres }) => (
            <button key={lane.id} type="button" className="nearest-card" onClick={() => setFocus({ lat: lane.lat, lng: lane.lng, zoom: 19 })}>
              <strong>{lane.name}</strong>
              <span className="small"><b className="free-text">{free} free</b> · {prettyDistance(metres)} · {walkMinutes(metres)} min</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
