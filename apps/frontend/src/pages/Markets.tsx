import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { getMarkets } from "@/lib/api";
import { queryKeys } from "@/lib/queryClient";
import { getMarketPricing } from "@/lib/orderbook";
import { CATEGORIES } from "@/lib/marketMeta";
import { MarketCard } from "@/components/markets/MarketCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type SortKey = "volume" | "yes-high" | "yes-low";

export default function Markets() {
  const { data, isPending, isError, refetch } = useQuery({ queryKey: queryKeys.markets, queryFn: getMarkets });
  const [params, setParams] = useSearchParams();
  const category = CATEGORIES.find((item) => item.key === params.get("category"));
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("volume");
  const [resolved, setResolved] = useState(false);
  const term = query.trim().toLowerCase();

  const results = (data ?? [])
    .filter((market) => Boolean(market.resolution) === resolved)
    .filter((market) => !category || market.category === category.key)
    .filter((market) => market.title.toLowerCase().includes(term) || market.description.toLowerCase().includes(term))
    .map((market) => ({ market, price: getMarketPricing(market).yesPrice }))
    .sort((a, b) => {
      if (sort === "yes-high") return b.price - a.price;
      if (sort === "yes-low") return a.price - b.price;
      return b.market.totalQty - a.market.totalQty;
    });

  function selectCategory(key?: string) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (key) next.set("category", key);
      else next.delete("category");
      return next;
    });
  }

  return (
    <div className="page-container">
      <header className="page-heading"><h1>Markets</h1><p>Browse open and resolved prediction markets.</p></header>
      <div className="market-directory">
        <aside className="directory-nav" aria-label="Categories">
          <h2>Categories</h2>
          <button aria-pressed={!category} onClick={() => selectCategory()}>All markets</button>
          {CATEGORIES.map(({ key, label, icon: Icon }) => (
            <button key={key} aria-pressed={key === category?.key} onClick={() => selectCategory(key)}><Icon aria-hidden="true" />{label}</button>
          ))}
        </aside>
        <section className="min-w-0" aria-label="Market results">
          <div className="directory-toolbar">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-mist-400" aria-hidden="true" />
              <Input aria-label="Search markets" type="search" placeholder="Search markets" value={query} onChange={(event) => setQuery(event.target.value)} className="pl-9" />
            </div>
            <select aria-label="Sort markets" value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
              <option value="volume">Most traded</option>
              <option value="yes-high">Highest Yes price</option>
              <option value="yes-low">Lowest Yes price</option>
            </select>
          </div>
          <div className="directory-status">
            <div role="group" aria-label="Market status">
              <button aria-pressed={!resolved} onClick={() => setResolved(false)}>Open</button>
              <button aria-pressed={resolved} onClick={() => setResolved(true)}>Resolved</button>
            </div>
            {data && <span aria-live="polite">{results.length} {results.length === 1 ? "market" : "markets"}</span>}
          </div>
          {isPending ? <div className="market-grid" role="status" aria-label="Loading markets">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-40" />)}</div>
            : isError ? <div className="empty-state"><p>Unable to load markets.</p><Button variant="outline" onClick={() => void refetch()}>Try again</Button></div>
            : results.length ? <div className="market-grid">{results.map(({ market }) => <MarketCard key={market.id} market={market} />)}</div>
            : <p className="empty-state">No {resolved ? "resolved" : "open"} markets match these filters.</p>}
        </section>
      </div>
    </div>
  );
}
