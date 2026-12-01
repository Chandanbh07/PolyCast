import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Globe2 } from "lucide-react";

const source = "https://polymarket.com";
const path = "/api/international-markets?active=true&closed=false&tag_slug=geopolitics&order=volume24hr&ascending=false&limit=18";

type Event = {
  id: string;
  title: string;
  slug: string;
  active?: boolean;
  closed?: boolean;
  markets?: { active?: boolean; closed?: boolean; outcomes?: string; outcomePrices?: string; question?: string }[];
  volume24hr?: number;
};

type MarketLink = { id: string; title: string; slug: string; current?: { yes: number; no: number }; volume?: number };

const watchlist: MarketLink[] = [
  { id: "israel-election", title: "Who will be Israel’s next prime minister?", slug: "who-will-be-the-next-prime-minister-of-israel-after-the-next-election" },
  { id: "china-diplomacy", title: "Will Kim Jong Un visit China by December 31?", slug: "kim-jong-un-visits-china-by/kim-jong-un-visits-china-by-december-31-2026" },
  { id: "oil-price", title: "When might crude oil reach an all-time high?", slug: "crude-oil-all-time-high-by" },
];

function quotes(market: NonNullable<Event["markets"]>[number]) {
  try {
    const names = JSON.parse(market.outcomes ?? "[]") as unknown[];
    const prices = JSON.parse(market.outcomePrices ?? "[]") as unknown[];
    const yesIndex = names.findIndex((label) => label === "Yes");
    const noIndex = names.findIndex((label) => label === "No");
    if (names.length !== 2 || yesIndex < 0 || noIndex < 0 || prices.length !== 2) return null;

    const values = [prices[yesIndex], prices[noIndex]];
    if (values.some((value) => typeof value !== "number" && (typeof value !== "string" || !value.trim()))) return null;
    const [yes, no] = values.map(Number);
    return [yes, no].every((value) => Number.isFinite(value) && value >= 0 && value <= 1) ? { yes, no } : null;
  } catch {
    return null;
  }
}

async function getInternationalMarkets({ signal }: { signal: AbortSignal }) {
  const response = await fetch(path, { signal: AbortSignal.any([signal, AbortSignal.timeout(7000)]) });
  if (!response.ok) throw new Error("International market feed unavailable");
  const events: unknown = await response.json();
  if (!Array.isArray(events)) throw new Error("International market feed unavailable");

  return (events as Event[])
    .filter((event) => event.active === true && event.closed === false && /^[a-z0-9-]+$/i.test(event.slug))
    .flatMap((event) => {
      const market = event.markets?.find((item) => item.active === true && item.closed === false && quotes(item) !== null);
      const current = market && quotes(market);
      return market && current ? [{ id: event.id, title: market.question ?? event.title, slug: event.slug, current, volume: event.volume24hr }] : [];
    }).slice(0, 6);
}

const percentage = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact" });

export function InternationalMarkets() {
  const { data, dataUpdatedAt, isPending, isError } = useQuery({
    queryKey: ["international-markets"],
    queryFn: getInternationalMarkets,
    retry: false,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  return (
    <section className="launch-explore international-markets" aria-labelledby="international-heading">
      <header>
        <div>
          <h2 id="international-heading">World markets</h2>
          <p className="mt-2 text-sm text-mist-400">
            {isPending ? "Checking for active international markets…"
              : isError ? data?.length ? "Updates unavailable. Showing the last fetched quotes." : "Quotes are unavailable here. Open a source market for current prices."
              : data?.length ? "Polymarket · Ranked by 24-hour event volume · Refreshes every minute"
              : "Browse current prices on Polymarket."}
          </p>
          {dataUpdatedAt > 0 && data?.length ? <p className="mt-1 text-xs text-mist-400">Quotes fetched <time dateTime={new Date(dataUpdatedAt).toISOString()}>{new Date(dataUpdatedAt).toLocaleTimeString()}</time></p> : null}
        </div>
        <a className="dashboard-action" href={source + "/geopolitics"} target="_blank" rel="noreferrer">Polymarket <ArrowUpRight aria-hidden="true" /></a>
      </header>
      <div className="market-grid">
        {(data?.length ? data : watchlist).map((event) => (
          <a className="market-card" key={event.id} href={source + "/event/" + event.slug} target="_blank" rel="noreferrer">
            <div className="market-card-meta"><span><Globe2 aria-hidden="true" /> International · External market</span><ArrowUpRight aria-hidden="true" /></div>
            <h3>{event.title}</h3>
            {event.current && <div className="market-quotes"><span>Yes <b>{percentage.format(event.current.yes)}</b></span><span>No <b>{percentage.format(event.current.no)}</b></span></div>}
            <div className="market-card-footer"><span>{typeof event.volume === "number" ? dollars.format(event.volume) + " event volume · 24h" : "View current quotes on Polymarket"}</span></div>
          </a>
        ))}
      </div>
    </section>
  );
}
