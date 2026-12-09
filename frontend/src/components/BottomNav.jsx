import { NavLink } from "react-router-dom";
import {
  House,
  Compass,
  ScanQrCode,
  Wallet,
  User,
  ImagePlus,
  ChartColumn,
} from "lucide-react";

// The middle item is the raised button: Scan to pay for visitors, Wallet for hosts
const ITEMS = {
  visitor: [
    { to: "/visitor/home", label: "Home", Icon: House },
    { to: "/visitor/explore", label: "Explore", Icon: Compass },
    { to: "/visitor/scan", label: "Scan to pay", Icon: ScanQrCode, center: true },
    { to: "/visitor/wallet", label: "Wallet", Icon: Wallet },
    { to: "/visitor/profile", label: "Profile", Icon: User },
  ],
  host: [
    { to: "/host/home", label: "Home", Icon: House },
    { to: "/host/listings", label: "My listings", Icon: ImagePlus },
    { to: "/host/wallet", label: "Wallet", Icon: Wallet, center: true },
    { to: "/host/insights", label: "Insights", Icon: ChartColumn },
    { to: "/host/profile", label: "Profile", Icon: User },
  ],
};

export default function BottomNav({ role = "visitor" }) {
  return (
    <nav className="bottom-nav" aria-label="Main">
      {ITEMS[role].map(({ to, label, Icon, center }) => (
        <NavLink
          key={to}
          to={to}
          aria-label={label}
          className={({ isActive }) =>
            center ? "nav-center" : `nav-item ${isActive ? "active" : ""}`
          }
        >
          <Icon size={26} strokeWidth={2} />
        </NavLink>
      ))}
    </nav>
  );
}