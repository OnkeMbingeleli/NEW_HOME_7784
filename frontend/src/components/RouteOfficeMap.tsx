import { Fragment, useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import { MOVEMENT, movementStatus } from "@/lib/movement";
import "leaflet/dist/leaflet.css";

type MapOffice = {
  id: string;
  name: string;
  town: string | null;
  lat: number;
  lng: number;
  today_count: number;
  last_at: string | null;
  overloads: number;
};
const COLOR = { green: "#23996d", orange: "#d99a31", red: "#d65c50" } as const;

function MapFocus({ office }: { office?: MapOffice }) {
  const map = useMap();
  useEffect(() => {
    if (office) map.setView([office.lat, office.lng], 12);
  }, [office?.id, map]);
  return null;
}

export default function RouteOfficeMap({
  offices,
  activeOfficeId,
  focusedOfficeId,
  now,
}: {
  offices: MapOffice[];
  activeOfficeId?: string;
  focusedOfficeId: string | null;
  now: number;
}) {
  const me = offices.find((office) => office.id === activeOfficeId) ?? offices[0];
  const focused = offices.find((office) => office.id === focusedOfficeId);
  return (
    <MapContainer
      center={me ? [me.lat, me.lng] : [-33.9249, 18.4241]}
      zoom={11}
      scrollWheelZoom={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapFocus office={focused} />
      {offices.map((office) => {
        const status = movementStatus(office.last_at, now);
        const active = office.id === activeOfficeId;
        return (
          <Fragment key={office.id}>
            <CircleMarker
              center={[office.lat, office.lng]}
              radius={active ? 30 : 24}
              interactive={false}
              pathOptions={{
                color: COLOR[status],
                fillColor: COLOR[status],
                fillOpacity: 0.08,
                opacity: 0.25,
                weight: 1,
                className: "movement-map-halo",
              }}
            />
            <CircleMarker
              center={[office.lat, office.lng]}
              radius={active ? 17 : 13}
              interactive={false}
              pathOptions={{
                color: COLOR[status],
                fillColor: COLOR[status],
                fillOpacity: 0.12,
                opacity: 0.4,
                weight: 1,
              }}
            />
            <CircleMarker
              center={[office.lat, office.lng]}
              radius={active ? 7 : 5}
              pathOptions={{ color: "white", fillColor: COLOR[status], fillOpacity: 1, weight: 2 }}
            >
              <Popup>
                <div className="text-sm">
                  <strong>{office.name}</strong>
                  <p>{office.town}</p>
                  <p style={{ color: COLOR[status] }}>{MOVEMENT[status].label}</p>
                  <p>
                    {office.today_count} route loads today · {office.overloads} overloads
                  </p>
                  <p>
                    Last load:{" "}
                    {office.last_at
                      ? new Date(office.last_at).toLocaleTimeString("en-ZA", {
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "Africa/Johannesburg",
                        })
                      : "None today"}
                  </p>
                </div>
              </Popup>
            </CircleMarker>
          </Fragment>
        );
      })}
    </MapContainer>
  );
}
