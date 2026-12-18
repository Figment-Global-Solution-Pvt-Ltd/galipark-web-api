import { useEffect } from 'react';
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { MapPin } from 'lucide-react';

function ClickToPick({ onChange }) {
  useMapEvents({ click: (e) => onChange({ lat: Number(e.latlng.lat.toFixed(6)), lng: Number(e.latlng.lng.toFixed(6)) }) });
  return null;
}

function Recenter({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView([center.lat, center.lng], Math.max(map.getZoom(), 16));
  }, [center?.lat, center?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Click on the map to set a location. `center` is where the map starts (for example the chosen area). */
export default function LocationPicker({ value, onChange, center }) {
  const start = center ?? { lat: 21.1458, lng: 79.0882 }; // Nagpur
  return (
    <div className="picker">
      <MapContainer center={[start.lat, start.lng]} zoom={15} className="picker-map" scrollWheelZoom>
        <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Recenter center={center} />
        <ClickToPick onChange={onChange} />
        {value ? <CircleMarker center={[value.lat, value.lng]} radius={11} pathOptions={{ color: '#fff', weight: 3, fillColor: '#FF7A1A', fillOpacity: 1 }} /> : null}
      </MapContainer>
      <p className="small muted picker-note">
        <MapPin size={14} aria-hidden />{' '}
        {value ? `${value.lat}, ${value.lng}` : 'Click on the map to set the location'}
      </p>
    </div>
  );
}
