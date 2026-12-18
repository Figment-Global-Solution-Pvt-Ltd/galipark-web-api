import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { renderToStaticMarkup } from 'react-dom/server';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { Bike, CarFront } from 'lucide-react';
import { Chip, Segmented, StatusPill } from '@/components/ui';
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
function FlyTo({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo([lat, lng], 17, { duration: 0.8 });
  }, [lat, lng, map]);
  return null;
}

/** All lanes on a map. Uses OpenStreetMap, so no API key is needed. Cars first. */
export default function MapPage() {
  const t = useT();
  const { slots } = useStore();
  const { areas, lanes } = useCatalog();
  const stateOf = useSlotState();
  const [areaId, setAreaId] = useState('sitabuldi');
  const [vehicleType, setVehicleType] = useState('car');
  const area = areas.find((a) => a.id === areaId) ?? areas[0];

  const pins = useMemo(
    () =>
      lanes
        .map((lane) => {
          const bays = slots.filter((s) => s.laneId === lane.id && s.vehicle === vehicleType).map((slot) => ({ slot, state: stateOf(slot) }));
          return { lane, bays, free: bays.filter((b) => b.state.status === 'free').length };
        })
        .filter((p) => p.bays.length > 0),
    [lanes, slots, vehicleType, stateOf],
  );

  return (
    <div className="map-page">
      <div className="map-controls">
        <div className="chips chips-scroll">
          {areas.map((a) => <Chip key={a.id} selected={a.id === area?.id} onClick={() => setAreaId(a.id)}>{a.name}</Chip>)}
        </div>
        <Segmented value={vehicleType} onChange={setVehicleType} options={[
          { key: 'car', label: t('car'), icon: CarFront },
          { key: 'bike', label: t('bike'), icon: Bike },
        ]} />
      </div>

      {area ? (
        <MapContainer center={[area.lat, area.lng]} zoom={17} className="map" scrollWheelZoom>
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <FlyTo lat={area.lat} lng={area.lng} />
          {pins.map(({ lane, bays, free }) => (
            <Marker key={`${lane.id}-${vehicleType}-${free}`} position={[lane.lat, lane.lng]} icon={pinIcon(vehicleType, free)}>
              <Popup minWidth={230}>
                <div className="map-popup">
                  <strong>{lane.name} · {areas.find((a) => a.id === lane.areaId)?.name}</strong>
                  <span className="small">{lane.hint}</span>
                  <span className="small"><b className="free-text">{t('freeCount', { n: free })}</b> · {lane.kind === 'private' ? t('private') : t('public')}</span>
                  <div className="map-bays">
                    {bays.map(({ slot, state }) => (
                      <Link key={slot.id} to={`/book/${slot.id}`} className="map-bay">
                        <b>{slot.label}</b>
                        <StatusPill status={state.status} />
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
    </div>
  );
}
