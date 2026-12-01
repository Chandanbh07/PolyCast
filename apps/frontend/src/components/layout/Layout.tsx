import { Link, Outlet } from "react-router-dom";
import { Navbar } from "./Navbar";
import { simulatedPrices } from "@/lib/usePublicMarketFeed";

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a className="sr-only focus:not-sr-only focus:p-3" href="#main-content">Skip to content</a>
      <Navbar />
      {simulatedPrices && <p className="border-b border-ink-700 bg-ink-800 px-4 py-2 text-center text-xs font-medium text-mist-300">Staging demo · Simulated prices · Paper trading only</p>}
      <main id="main-content" className="flex-1"><Outlet /></main>
      <footer className="site-footer">
        <div><Link to="/" className="font-semibold">PolyCast</Link><span>© {new Date().getFullYear()} PolyCast</span></div>
      </footer>
    </div>
  );
}
