import { localDemo } from "./demoMode";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getMarkets } from "./api";
import { supabaseMarketFeedEnabled } from "./marketFeedRealtime";
import { getMarketPricing } from "./orderbook";
import { queryKeys } from "./queryClient";
import type { ChartPoint, Market } from "./types";

export const simulatedPrices = localDemo || (supabaseMarketFeedEnabled && import.meta.env.VITE_MARKET_FEED_DEMO === "true");
const tickMs = 4_000;
const offsets = [0, 2, 1, -1, 2, 0, -2, 1, -2, -1];

function simulate(market: Market, tick: number): Market {
  if (market.resolution || !market.id.startsWith("staging-")) return market;
  const { yesPrice, yesBook, noBook, hasLiquidity } = getMarketPricing(market);
  if (!hasLiquidity) return market;
  const yes = Math.max(1, Math.min(99, yesPrice + offsets[(tick + market.id.length) % offsets.length]));
  return {
    ...market,
    yesOrderbook: { [yes]: { availableQty: Object.values(yesBook)[0]?.availableQty ?? 1, orders: [] } },
    noOrderbook: { [100 - yes]: { availableQty: Object.values(noBook)[0]?.availableQty ?? 1, orders: [] } },
  };
}

export function usePublicMarketFeed(legacyRefresh: number | false = false) {
  const query = useQuery({
    queryKey: queryKeys.markets,
    queryFn: getMarkets,
    retry: false,
    refetchInterval: supabaseMarketFeedEnabled ? 30_000 : legacyRefresh,
    refetchOnWindowFocus: supabaseMarketFeedEnabled || legacyRefresh !== false ? "always" : false,
  });
  const [tick, setTick] = useState(() => Math.floor(Date.now() / tickMs));

  useEffect(() => {
    if (!simulatedPrices) return;
    const timer = window.setInterval(() => setTick(Math.floor(Date.now() / tickMs)), 500);
    return () => window.clearInterval(timer);
  }, []);

  return { ...query, sourceMarkets: query.data, demoTick: tick, data: simulatedPrices ? query.data?.map((market) => simulate(market, tick)) : query.data };
}

export function getDemoChart(market: Market, tick: number): ChartPoint[] {
  return Array.from({ length: 16 }, (_, index) => {
    const pointTick = tick - 16 + index;
    return { time: new Date(pointTick * tickMs).toISOString(), yesPrice: getMarketPricing(simulate(market, pointTick)).yesPrice };
  });
}
