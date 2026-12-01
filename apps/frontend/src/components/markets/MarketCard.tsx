import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import type { Market } from "@/lib/types";
import { getMarketPricing } from "@/lib/orderbook";
import { getMarketMeta, formatEndDate } from "@/lib/marketMeta";

export function MarketCard({ market }: { market: Market }) {
  const { yesPrice, noPrice, hasLiquidity } = getMarketPricing(market);
  const { category: { label, icon: Icon }, endDate, status } = getMarketMeta(market);
  return (
    <Link to={`/markets/${market.id}`} className="market-card">
      <div className="market-card-meta"><span><Icon aria-hidden="true" />{label}</span><ArrowUpRight aria-hidden="true" /></div>
      <h3>{market.title}</h3>
      {market.resolution ? <p className="market-result">Resolved {market.resolution}</p> : (
        <div className="market-quotes"><span>Yes <b>{hasLiquidity ? yesPrice + "¢" : "—"}</b></span><span>No <b>{hasLiquidity ? noPrice + "¢" : "—"}</b></span></div>
      )}
      <div className="market-card-footer">
        <span>{market.totalQty.toLocaleString()} shares traded</span>
        <span>{market.resolution ? "Closed" : endDate ? `Ends ${formatEndDate(endDate)}` : status}</span>
      </div>
    </Link>
  );
}
