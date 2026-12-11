import { useState } from "react";
import { InternationalMarkets } from "@/components/home/InternationalMarkets";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { HorizonWave } from "@/components/home/HorizonWave";
import { PriceChart } from "@/components/market-detail/PriceChart";
import { MarketCard } from "@/components/markets/MarketCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getChart } from "@/lib/api";
import { localDemo } from "@/lib/demoMode";
import { supabaseMarketFeedEnabled } from "@/lib/marketFeedRealtime";
import { CATEGORIES, formatEndDate, getMarketMeta } from "@/lib/marketMeta";
import { getMarketPricing } from "@/lib/orderbook";
import { queryKeys } from "@/lib/queryClient";
import { getDemoChart, simulatedPrices, usePublicMarketFeed } from "@/lib/usePublicMarketFeed";

export default function Home() {
  const [preview, setPreview] = useState<"market" | "directory">("market");
  const { data, sourceMarkets, demoTick, dataUpdatedAt, isPending, isError, refetch } = usePublicMarketFeed(10_000);
  const markets = (data ?? []).filter((market) => !market.resolution);
  const featured = [...markets].sort((a, b) => Number(b.trending) - Number(a.trending) || b.totalQty - a.totalQty)[0];
  const pricing = featured && getMarketPricing(featured);
  const featuredMeta = featured && getMarketMeta(featured);
  const source = sourceMarkets?.find((market) => market.id === featured?.id);
  const id = featured?.id ?? "";
  const { data: chart } = useQuery({
    queryKey: queryKeys.chart(id),
    queryFn: () => getChart(id),
    enabled: Boolean(id) && !localDemo && !supabaseMarketFeedEnabled,
    refetchInterval: 15_000,
  });
  const demoSeries = Boolean(simulatedPrices && source?.id.startsWith("staging-"));
  const points = demoSeries && source ? getDemoChart(source, demoTick) : chart;
  const moreMarkets = markets.filter((market) => market.id !== featured?.id).sort((a, b) => b.totalQty - a.totalQty).slice(0, 3);
  const categories = CATEGORIES.filter(({ key }) => markets.some((market) => market.category === key));
  const closeDate = featuredMeta?.endDate;
  const daysLeft = closeDate && dataUpdatedAt ? Math.ceil((closeDate.getTime() - dataUpdatedAt) / 86_400_000) : null;

  return (
    <div className="market-home">
      <div className="launch-stage">
      <section className="home-horizon" aria-labelledby="polycast-hero-title">
        <HorizonWave />
        <div className="home-horizon-copy">
          <h1 id="polycast-hero-title">See where the odds<br className="hidden sm:block" /> are moving.</h1>
          <p>Track prediction markets, follow the Yes and No prices, and try a position with demo funds in staging.</p>
          <div className="home-horizon-actions">
            <Button className="home-horizon-primary" asChild><Link to="/dashboard">Open dashboard <ArrowRight /></Link></Button>
            <Button className="home-horizon-secondary" variant="outline" asChild><Link to="/markets">Browse markets</Link></Button>
          </div>
        </div>
      </section>
      <div className="page-container launch-product">
        <div className="launch-preview-tabs" role="group" aria-label="Product preview">
          <button type="button" aria-pressed={preview === "market"} onClick={() => setPreview("market")}>Featured market</button>
          <button type="button" aria-pressed={preview === "directory"} onClick={() => setPreview("directory")}>Market list</button>
        </div>
        <div className="launch-preview-shell">
          <div className="launch-preview-bar"><strong>PolyCast</strong><span>{simulatedPrices ? "Paper trading preview" : "Market preview"}</span></div>
          {preview === "directory" ? (
            markets.length ? <div className="market-grid">{markets.slice(0, 6).map((market) => <MarketCard key={market.id} market={market} />)}</div>
              : <p className="p-5 text-sm text-mist-400">{isPending ? "Loading markets…" : "No markets available."}</p>
          ) : (
        <section className="launch-feature" aria-labelledby="featured-market-title">
          {isPending ? <div role="status" aria-label="Loading featured market"><Skeleton className="h-52" /></div>
            : !featured || !pricing || !featuredMeta ? (
              <div className="empty-state">
                <h2 id="featured-market-title">Featured market</h2>
                <p>{isError ? "Markets are temporarily unavailable." : "No open markets right now."}</p>
                {isError && <Button variant="outline" onClick={() => void refetch()}>Try again</Button>}
              </div>
            ) : (
              <>
                <header className="launch-feature-header">
                  <div>
                    <p className="launch-kicker">Featured market · {featuredMeta.category.label}</p>
                    <h2 id="featured-market-title">{featured.title}</h2>
                  </div>
                  <Link className="dashboard-action" to={`/markets/${featured.id}`}>Market details <ArrowUpRight aria-hidden="true" /></Link>
                </header>
                <div className="launch-feature-body">
                  <div className="launch-feature-chart">
                    {pricing.hasLiquidity && points?.length ? (
                      <>
                        <h3>{demoSeries ? "Simulated Yes price" : "Yes price history"}</h3>
                        <PriceChart points={points} currentYesPrice={pricing.yesPrice} />
                      </>
                    ) : (
                      <div className="launch-feature-description">
                        <h3>About this market</h3><p>{featured.description}</p>
                        <p>Price history is unavailable.</p>
                      </div>
                    )}
                  </div>
                  <div className="launch-feature-odds">
                    <h3>Current quotes</h3>
                    <div className="market-quotes">
                      <span>Yes <b>{pricing.hasLiquidity ? `${pricing.yesPrice}¢` : "—"}</b></span>
                      <span>No <b>{pricing.hasLiquidity ? `${pricing.noPrice}¢` : "—"}</b></span>
                    </div>
                    <dl>
                      <div><dt>Shares traded</dt><dd>{featured.totalQty.toLocaleString()}</dd></div>
                      {closeDate && <div><dt>Closes</dt><dd>{formatEndDate(closeDate)}{daysLeft && daysLeft > 0 ? ` · ${daysLeft}d left` : ""}</dd></div>}
                    </dl>
                  </div>
                </div>
              </>
            )}
        </section>
          )}
        </div>
      </div>
      </div>

      <div className="page-container launch-discovery">
        {!localDemo && <InternationalMarkets />}
        <section className="launch-explore" aria-labelledby="launch-market-discovery">
          <header>
            <h2 id="launch-market-discovery">Explore markets</h2>
            <Link className="dashboard-action" to="/markets">All markets <ArrowRight aria-hidden="true" /></Link>
          </header>
          {categories.length > 0 && <nav className="launch-categories" aria-label="Browse market categories">
            {categories.map(({ key, label, icon: Icon }) => (
              <Link key={key} to={`/markets?category=${encodeURIComponent(key)}`}><Icon aria-hidden="true" /> {label}</Link>
            ))}
          </nav>}
          {moreMarkets.length ? <div className="market-grid">{moreMarkets.map((market) => <MarketCard key={market.id} market={market} />)}</div>
            : !isPending && <p className="text-sm text-mist-400">Browse the directory for all available markets.</p>}
        </section>
        <section className="launch-steps" aria-labelledby="launch-steps-title">
          <h2 id="launch-steps-title" className="mb-4 text-xl font-semibold">How PolyCast works</h2>
          <ol className="market-grid">
            <li><h3>Find a market</h3><p>Browse categories and read the resolution criteria.</p></li>
            <li><h3>Compare Yes and No</h3><p>Review current prices and available market history.</p></li>
            <li><h3>Track your positions</h3><p>Follow the market and review your activity in the dashboard.</p></li>
          </ol>
        </section>
      </div>
    </div>
  );
}
