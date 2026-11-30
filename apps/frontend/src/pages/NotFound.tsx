import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="page-container">
      <section className="empty-state missing-page">
        <p className="font-mono-nums text-sm text-mist-400">404</p>
        <h1 className="text-3xl font-semibold">Page unavailable</h1>
        <p>Check the address or return to the market directory.</p>
        <Button asChild><Link to="/markets">Browse markets <ArrowRight /></Link></Button>
      </section>
    </div>
  );
}
