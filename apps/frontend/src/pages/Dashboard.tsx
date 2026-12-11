import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getChart } from "@/lib/api";
import { localDemo } from "@/lib/demoMode";
import { supabaseMarketFeedEnabled } from "@/lib/marketFeedRealtime";
import { queryKeys } from "@/lib/queryClient";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Clock, BarChart3, Layers, Search, TrendingUp } from "lucide-react";
import { getDemoChart, simulatedPrices, usePublicMarketFeed } from "@/lib/usePublicMarketFeed";
import { getMarketPricing } from "@/lib/orderbook";
import { CATEGORIES, formatEndDate, getMarketMeta } from "@/lib/marketMeta";
import type { Market, MarketCategory } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { PriceChart } from "@/components/market-detail/PriceChart";
import { Input } from "@/components/ui/input";
import { demoCash, usePaperAccount } from "@/lib/paperAccount";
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

function DashboardActivity() {
  const { entries } = usePaperAccount();
  return (
    <section className="feed-panel dashboard-activity">
      <div className="feed-panel-heading"><h2>Paper activity</h2><Link to="/orders" className="dashboard-action">View all <ArrowUpRight /></Link></div>
      {entries.length ? <ul>{entries.slice(0, 4).map((entry) => (
        <li key={entry.id} className="dashboard-activity-row">
          <span><strong>{entry.label}{entry.side && " " + entry.side}</strong><small>{entry.title ?? "Demo funds"}</small></span>
          <span className="dashboard-number">{entry.cashDelta > 0 ? "+" : ""}{demoCash(entry.cashDelta)}</span>
        </li>
      ))}</ul> : <div className="dashboard-activity-empty"><TrendingUp aria-hidden="true" /><p>No paper trades yet.</p><Link className="dashboard-action" to="/profile">Add demo funds <ArrowRight /></Link></div>}
    </section>
  );
}

export default function Dashboard() {
  const [category, setCategory] = useState<MarketCategory | null>(null);
  const [sort, setSort] = useState("volume");
  const [query, setQuery] = useState("");
  const [monitoredId, setMonitoredId] = useState("");
  const { data, sourceMarkets, demoTick, dataUpdatedAt, isPending, isError, refetch } = usePublicMarketFeed(10_000);
  const open = (data ?? []).filter((market) => !market.resolution);
  const closing = open.filter((market) => market.endDate && Date.parse(market.endDate) > dataUpdatedAt)
    .sort((a, b) => Date.parse(a.endDate ?? "") - Date.parse(b.endDate ?? ""));
  const trending = open.filter((market) => market.trending)
    .sort((a, b) => b.totalQty - a.totalQty).slice(0, 3);
  const byVolume = [...open].sort((a, b) => b.totalQty - a.totalQty);
  const featured = open.find((market) => market.id === monitoredId) ?? trending[0] ?? byVolume[0];
  const source = sourceMarkets?.find((market) => market.id === featured?.id);
  const hasDemoSeries = simulatedPrices && source?.id.startsWith("staging-");
  const totalShares = open.reduce((sum, market) => sum + market.totalQty, 0);
  const search = query.trim().toLowerCase();
  const featuredPricing = featured && getMarketPricing(featured);
  const chartMarketId = featured?.id ?? "";
  const chart = useQuery({
    queryKey: queryKeys.chart(chartMarketId),
    queryFn: () => getChart(chartMarketId),
    enabled: Boolean(chartMarketId) && !localDemo && !supabaseMarketFeedEnabled,
    refetchInterval: 15_000,
  });
  const results = (sort === "closing" ? closing : byVolume)
    .filter((market) => (!category || category === market.category) && market.title.toLowerCase().includes(search)).slice(0, 10);

  return (
    <div className="page-container market-dashboard">
      <header className="dashboard-heading">
        <div><h1>Market dashboard</h1><p>Monitor open markets, quotes, and activity.</p></div>
        <div className="dashboard-heading-actions">
          {dataUpdatedAt || isError ? <span className="dashboard-update">
            {isError ? "Feed unavailable" : <>Feed updated <time dateTime={new Date(dataUpdatedAt).toISOString()}>{new Date(dataUpdatedAt).toLocaleTimeString()}</time></>}
          </span> : null}
          <Button variant="outline" asChild><Link to="/markets">Explore markets <ArrowRight /></Link></Button>
        </div>
      </header>

      <dl className="dashboard-stats">
        <div><dt><Layers /> Open markets</dt><dd>{data ? open.length.toLocaleString() : "—"}</dd></div>
        <div><dt><BarChart3 /> Shares traded</dt><dd>{data ? totalShares.toLocaleString() : "—"}</dd></div>
        <div><dt><Clock /> Scheduled to close</dt><dd>{data ? closing.length.toLocaleString() : "—"}</dd></div>
      </dl>

      <div className="dashboard-monitor-grid">
        <section className="feed-panel dashboard-monitor" aria-labelledby="market-monitor">
          <div className="feed-panel-heading">
            <h2 id="market-monitor">Market monitor</h2>
            {featured && <select aria-label="Market to monitor" value={featured.id} onChange={(event) => setMonitoredId(event.target.value)}>
              {byVolume.map((market) => <option key={market.id} value={market.id}>{market.title}</option>)}
            </select>}
          </div>
          {featured && featuredPricing ? (
            <div className="dashboard-monitor-inner">
              <div className="dashboard-market-name">
                <div><span>{getMarketMeta(featured).category.label}</span><h3>{featured.title}</h3></div>
                <Link className="dashboard-action" to={"/markets/" + featured.id}>Details <ArrowUpRight /></Link>
              </div>
              <div className="dashboard-quotes">
                <span className="feed-quote feed-yes">Yes <b>{featuredPricing.hasLiquidity ? featuredPricing.yesPrice + "¢" : "—"}</b></span>
                <span className="feed-quote feed-no">No <b>{featuredPricing.hasLiquidity ? featuredPricing.noPrice + "¢" : "—"}</b></span>
              </div>
              {hasDemoSeries && source && featuredPricing.hasLiquidity ? (
                <div className="dashboard-chart"><p>Simulated Yes price · Last minute</p><PriceChart points={getDemoChart(source, demoTick)} currentYesPrice={featuredPricing.yesPrice} /></div>
              ) : chart.data?.length && featuredPricing.hasLiquidity ? (
                <div className="dashboard-chart"><p>Yes price history</p><PriceChart points={chart.data} currentYesPrice={featuredPricing.yesPrice} /></div>
              ) : <p className="dashboard-no-chart">{chart.isFetching ? "Loading price history…" : "Price history is unavailable for this market."}</p>}
            </div>
          ) : isPending ? <div className="p-4"><Skeleton className="h-48" /></div> : <p className="p-4 text-sm text-mist-400">{isError ? "Unable to load the market monitor." : "No open markets."}</p>}
        </section>
        {simulatedPrices ? <DashboardActivity /> : <section className="feed-panel dashboard-activity">
          <div className="feed-panel-heading"><h2>Most traded</h2></div>
          <ul>{byVolume.slice(0, 4).map((market) => <li key={market.id}><Link className="feed-highlight" to={"/markets/" + market.id}><span><strong>{market.title}</strong><small>{market.totalQty.toLocaleString()} shares traded</small></span><ArrowUpRight /></Link></li>)}</ul>
          {!byVolume.length && <p className="p-4 text-sm text-mist-400">No market activity available.</p>}
        </section>}
      </div>

      <div className="feed-layout">
        <section className="feed-panel" aria-labelledby="open-markets">
          <div className="feed-panel-heading">
            <h2 id="open-markets">Open markets</h2>
            <select aria-label="Sort open markets" value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="volume">Most traded</option><option value="closing">Closing soon</option>
            </select>
          </div>
          <div className="dashboard-search"><Search aria-hidden="true" /><Input type="search" aria-label="Search open markets" placeholder="Search open markets" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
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
