import {
  AirplaneTilt,
  Train,
  Bus,
  Buildings,
  Compass,
  MapPin,
  CalendarBlank,
  Star,
  Ticket,
  Coins,
  ShieldCheck,
} from "@phosphor-icons/react";

export function TransportIcon({ method, size = 16 }) {
  const m = (method || "").toUpperCase();
  if (m === "AEROPLANE" || m === "FLIGHT") return <AirplaneTilt size={size} />;
  if (m === "TRAIN") return <Train size={size} />;
  if (m === "BUS") return <Bus size={size} />;
  return <Compass size={size} />;
}

export {
  AirplaneTilt,
  Train,
  Bus,
  Buildings,
  Compass,
  MapPin,
  CalendarBlank,
  Star,
  Ticket,
  Coins,
  ShieldCheck,
};
