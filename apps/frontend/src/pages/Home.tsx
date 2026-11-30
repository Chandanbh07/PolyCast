import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, Clock } from "lucide-react";
import { getMarkets } from "@/lib/api";
import { queryKeys } from "@/lib/queryClient";
import { getMarketPricing } from "@/lib/orderbook";
import { CATEGORIES, formatEndDate, getMarketMeta } from "@/lib/marketMeta";
import type { Market, MarketCategory } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

function MarketRow({ market }: { market: Market }) {
  const { yesPrice, noPrice, hasLiquidity } = getMarketPricing(market);
  const { category, endDate } = getMarketMeta(market);
  const Icon = category.icon;

  return (
    <tr>
      <td>
        <Link className="feed-market" to={`/markets/${market.id}`}>
          <span className="feed-icon"><Icon aria-hidden="true" /></span>
          <span><small>{category.label}</small><strong>{market.title}</strong></span>
        </Link>
      </td>
      <td><span className="feed-quote feed-yes"><span className="sr-only">Yes </span>{hasLiquidity ? `${yesPrice}¢` : "—"}</span></td>
      <td><span className="feed-quote feed-no"><span className="sr-only">No </span>{hasLiquidity ? `${noPrice}¢` : "—"}</span></td>
      <td className="feed-volume">{market.totalQty.toLocaleString()}</td>
      <td className="feed-date">{formatEndDate(endDate)}</td>
    </tr>
  );
}

export default function Home() {
  const [category, setCategory] = useState<MarketCategory | null>(null);
  const [sort, setSort] = useState("volume");
  const { data, dataUpdatedAt, isPending, isError, refetch } = useQuery({
    queryKey: queryKeys.markets,
    queryFn: getMarkets,
    refetchInterval: 10_000,
    refetchOnWindowFocus: "always",
  });
  const open = (data ?? []).filter((market) => !market.resolution);
  const closing = open.filter((market) => market.endDate && Date.parse(market.endDate) > dataUpdatedAt)
    .sort((a, b) => Date.parse(a.endDate ?? "") - Date.parse(b.endDate ?? ""));
  const trending = open.filter((market) => market.trending)
    .sort((a, b) => b.totalQty - a.totalQty).slice(0, 3);
  const byVolume = [...open].sort((a, b) => b.totalQty - a.totalQty);
  const featured = trending[0] ?? byVolume[0];
  const featuredPricing = featured && getMarketPricing(featured);
  const results = (sort === "closing" ? closing : byVolume)
    .filter((market) => !category || category === market.category).slice(0, 10);

  return (
    <div className="page-container market-feed">
      <header className="landing-hero">
        <div className="landing-intro">
          <p className="landing-eyebrow">PolyCast prediction markets</p>
          <h1>Trade on what happens next.</h1>
          <p>Browse real-world events and take a Yes or No position. Follow market prices as new information comes in.</p>
          <Button className="landing-cta" asChild><Link to="/markets">Explore markets <ArrowRight /></Link></Button>
        </div>
        <div className="landing-feature">
          <h2>Featured market</h2>
          {featured && featuredPricing ? (
            <Link className="landing-feature-link" to={`/markets/${featured.id}`}>
              <span className="landing-category">{featured.category}</span>
              <strong>{featured.title}</strong>
              {featuredPricing.hasLiquidity ? (
                <div className="landing-quotes">
                  <span>Yes <b>{featuredPricing.yesPrice}¢</b></span>
                  <span>No <b>{featuredPricing.noPrice}¢</b></span>
                </div>
              ) : <p>No quotes available</p>}
              <span className="landing-feature-footer">{featured.totalQty.toLocaleString()} shares traded <ArrowUpRight aria-hidden="true" /></span>
            </Link>
          ) : isPending ? <Skeleton className="mt-4 h-28 bg-white/10" />
            : <p>{isError ? "Markets are temporarily unavailable." : "There are no open markets right now."}</p>}
        </div>
      </header>

      <div className="feed-summary">
        {data && <><span><b>{open.length.toLocaleString()}</b> open markets</span><span><b>{open.reduce((total, market) => total + market.totalQty, 0).toLocaleString()}</b> shares traded in open markets</span></>}
        <span className="feed-update">
          {isError ? "Updates unavailable" : dataUpdatedAt ? <>Updated <time dateTime={new Date(dataUpdatedAt).toISOString()}>{new Date(dataUpdatedAt).toLocaleTimeString()}</time></> : "Loading markets"}
        </span>
      </div>

      <div className="feed-layout">
        <section className="feed-panel" aria-labelledby="open-markets">
          <div className="feed-panel-heading">
            <h2 id="open-markets">Open markets</h2>
            <select aria-label="Sort open markets" value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="volume">Most traded</option><option value="closing">Closing soon</option>
            </select>
          </div>
          <div className="feed-categories" role="group" aria-label="Market categories">
            <button aria-pressed={!category} onClick={() => setCategory(null)}>All markets</button>
            {CATEGORIES.filter(({ key }) => open.some((market) => market.category === key)).map(({ key, label }) => (
              <button key={key} aria-pressed={category === key} onClick={() => setCategory(key)}>{label}</button>
            ))}
          </div>
          {isPending ? <div className="space-y-3 p-4" role="status" aria-label="Loading markets">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-12" />)}</div>
            : !data && isError ? <div className="p-5"><p>Unable to load markets.</p><Button className="mt-3" variant="outline" onClick={() => void refetch()}>Try again</Button></div>
            : results.length ? (
              <table className="feed-table">
                <thead><tr><th scope="col">Market</th><th scope="col">Yes</th><th scope="col">No</th><th scope="col" className="feed-volume">Shares traded</th><th scope="col" className="feed-date">Closes</th></tr></thead>
                <tbody>{results.map((market) => <MarketRow key={market.id} market={market} />)}</tbody>
              </table>
            ) : <p className="p-5 text-sm text-mist-400">No markets match this view.</p>}
          <Link className="feed-panel-footer" to={category ? `/markets?category=${encodeURIComponent(category)}` : "/markets"}>Browse the market directory <ArrowRight aria-hidden="true" /></Link>
        </section>

        <aside className="feed-sidebar" aria-label="Market highlights">
          {([{ title: "Trending", markets: trending }, { title: "Closing soon", markets: closing.slice(0, 3) }]).map((section) => (
            <section key={section.title} className="feed-panel">
              <div className="feed-panel-heading"><h2>{section.title}</h2></div>
              {section.markets.length ? (
                <ul>{section.markets.map((market) => (
                  <li key={market.id}><Link className="feed-highlight" to={`/markets/${market.id}`}>
                    <span><strong>{market.title}</strong><small><Clock aria-hidden="true" /> {market.endDate ? formatEndDate(new Date(market.endDate)) : "No closing date"}</small></span>
                    <ArrowUpRight aria-hidden="true" />
                  </Link></li>
                ))}</ul>
              ) : <p className="px-4 pb-4 text-sm text-mist-400">{isPending ? "Loading markets…" : isError ? "Markets unavailable." : "No markets to show."}</p>}
            </section>
          ))}
        </aside>
      </div>
    </div>
  );
}
