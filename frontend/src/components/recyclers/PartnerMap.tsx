import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { Badge, Button } from '../ui';
import type { PublicPartner } from '../../types/partner';
import {
  DEFAULT_MAP_CENTER,
  getMappablePartners,
  type MappablePartner,
} from './partnerMapUtils';

function createPartnerPinIcon(isVerified: boolean, isSelected: boolean): L.DivIcon {
  const bg = isVerified ? '#14532D' : '#B45309';
  const ring = isSelected ? 'box-shadow:0 0 0 4px rgba(16,185,129,0.45);' : '';
  return L.divIcon({
    className: 'ecycle-map-pin',
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:${bg};border:2.5px solid #ffffff;${ring}display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:11px;box-shadow:0 2px 6px rgba(0,0,0,0.3);">${isVerified ? 'V' : 'P'}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -14],
  });
}

function MapViewportSync({
  mappable,
  selectedPartnerId,
}: {
  mappable: MappablePartner[];
  selectedPartnerId: string | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (selectedPartnerId) {
      const target = mappable.find((p) => p.id === selectedPartnerId);
      if (target) {
        map.setView([target.latitude, target.longitude], Math.max(map.getZoom(), 13), {
          animate: true,
        });
        return;
      }
    }

    if (mappable.length === 1) {
      map.setView([mappable[0].latitude, mappable[0].longitude], 13);
    } else if (mappable.length > 1) {
      const bounds = L.latLngBounds(mappable.map((p) => [p.latitude, p.longitude]));
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
    } else {
      map.setView(DEFAULT_MAP_CENTER, 11);
    }
  }, [map, mappable, selectedPartnerId]);

  return null;
}

export function PartnerMap({
  partners,
  selectedPartnerId,
  onSelectPartner,
}: {
  partners: PublicPartner[];
  selectedPartnerId: string | null;
  onSelectPartner: (partnerId: string) => void;
}) {
  const { mappable, missingCoordinatesCount } = useMemo(
    () => getMappablePartners(partners),
    [partners],
  );

  return (
    <div className="space-y-2.5">
      <div className="h-[420px] w-full overflow-hidden rounded-xl border border-surface-border bg-surface-muted shadow-card">
        <MapContainer
          center={DEFAULT_MAP_CENTER}
          zoom={11}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapViewportSync mappable={mappable} selectedPartnerId={selectedPartnerId} />

          {mappable.map((partner) => (
            <Marker
              key={partner.id}
              position={[partner.latitude, partner.longitude]}
              icon={createPartnerPinIcon(partner.isVerified, partner.id === selectedPartnerId)}
            >
              <Popup>
                <div className="min-w-[200px] space-y-2 text-xs">
                  <div className="flex flex-wrap gap-1">
                    <Badge tone={partner.isVerified ? 'success' : 'warning'}>
                      {partner.isVerified ? 'Verified Partner' : 'Pending Verification'}
                    </Badge>
                    {partner.isDemo && <Badge tone="info">Demo Partner</Badge>}
                  </div>
                  <p className="text-sm font-semibold text-charcoal-900">
                    {partner.organizationName}
                  </p>
                  <p className="text-charcoal-700">
                    {partner.address}, {partner.city}
                  </p>
                  <p className="text-charcoal-500">
                    {partner.supportsPickup ? 'Pickup available' : 'No pickup'} •{' '}
                    {partner.supportsDropoff ? 'Drop-off available' : 'No drop-off'}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => onSelectPartner(partner.id)}
                  >
                    View Partner Details
                  </Button>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-charcoal-500">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full bg-forest-900" />
            Verified Partner ({mappable.filter((p) => p.isVerified).length})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full bg-amber-700" />
            Pending Verification ({mappable.filter((p) => !p.isVerified).length})
          </span>
        </div>
        {missingCoordinatesCount > 0 && (
          <span>
            {missingCoordinatesCount} partner{missingCoordinatesCount === 1 ? '' : 's'} without map
            coordinates shown in the list.
          </span>
        )}
      </div>
    </div>
  );
}
