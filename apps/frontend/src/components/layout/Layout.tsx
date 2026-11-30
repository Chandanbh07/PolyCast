import { Link, Outlet } from "react-router-dom";
import { Navbar } from "./Navbar";

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a className="sr-only focus:not-sr-only focus:p-3" href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" className="flex-1"><Outlet /></main>
      <footer className="site-footer">
        <div><Link to="/" className="font-semibold">PolyCast</Link><span>© {new Date().getFullYear()} PolyCast</span></div>
      </footer>
    </div>
  );
}
