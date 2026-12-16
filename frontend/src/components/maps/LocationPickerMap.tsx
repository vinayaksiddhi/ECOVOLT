import { useEffect, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, MapPin, Trash2 } from 'lucide-react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Button } from '../ui';
import { DEFAULT_MAP_CENTER } from '../recyclers/partnerMapUtils';

const pickerPinIcon = L.divIcon({
  className: 'ecycle-picker-pin',
  html: '<div style="width:28px;height:28px;border-radius:9999px;background:#14532D;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:700;">•</div>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function ClickToPinHandler({
  onSelect,
}: {
  onSelect: (coords: { latitude: number; longitude: number }) => void;
}) {
  useMapEvents({
    click(event) {
      const lat = Number(event.latlng.lat.toFixed(5));
      const lng = Number(event.latlng.lng.toFixed(5));
      onSelect({ latitude: lat, longitude: lng });
    },
  });
  return null;
}

function RecenterOnChange({
  latitude,
  longitude,
}: {
  latitude: number | null;
  longitude: number | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (typeof latitude === 'number' && typeof longitude === 'number') {
      const center = map.getCenter();
      const dist = Math.abs(center.lat - latitude) + Math.abs(center.lng - longitude);
      if (dist > 0.25) {
        map.setView([latitude, longitude], Math.max(map.getZoom(), 13));
      }
    }
  }, [map, latitude, longitude]);
  return null;
}

interface LocationPickerMapProps {
  latitude: number | null;
  longitude: number | null;
  onChange: (coords: { latitude: number | null; longitude: number | null }) => void;
}

export function LocationPickerMap({ latitude, longitude, onChange }: LocationPickerMapProps) {
  const [geoError, setGeoError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const hasPin = typeof latitude === 'number' && typeof longitude === 'number';
  const initialCenter: [number, number] = hasPin
    ? [latitude, longitude]
    : DEFAULT_MAP_CENTER;

  const handleUseCurrentLocation = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('Browser geolocation is unavailable. Click directly on the map instead.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        onChange({
          latitude: Number(pos.coords.latitude.toFixed(5)),
          longitude: Number(pos.coords.longitude.toFixed(5)),
        });
      },
      () => {
        setIsLocating(false);
        setGeoError('Location permission denied or unavailable. Click on the map to pin manually.');
      },
      { timeout: 8000 },
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-charcoal-700">
          Optional: Click anywhere on the map to set an approximate pickup/area pin.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            isLoading={isLocating}
            onClick={handleUseCurrentLocation}
          >
            <LocateFixed className="h-3.5 w-3.5" />
            Use Current Area
          </Button>
          {hasPin && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange({ latitude: null, longitude: null })}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Pin
            </Button>
          )}
        </div>
      </div>

      <div className="h-72 w-full overflow-hidden rounded-xl border border-surface-border bg-surface-muted">
        <MapContainer
          center={initialCenter}
          zoom={hasPin ? 14 : 11}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickToPinHandler onSelect={onChange} />
          <RecenterOnChange latitude={latitude} longitude={longitude} />
          {hasPin && <Marker position={[latitude, longitude]} icon={pickerPinIcon} />}
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-charcoal-500">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-forest-900" />
          {hasPin
            ? `Approximate pin set: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
            : 'No map pin selected (approximate address alone is valid).'}
        </span>
      </div>

      {geoError && (
        <p role="alert" className="text-xs text-amber-800">
          {geoError}
        </p>
      )}
    </div>
  );
}
