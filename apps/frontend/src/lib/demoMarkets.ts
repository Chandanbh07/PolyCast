import type { Market } from "./types";

function demoMarket(
  id: string,
  category: Market["category"],
  title: string,
  resolutionDescription: string,
  yes: number,
  totalQty: number,
  days: number,
): Market {
  return {
    id: `staging-${id}`,
    category,
    title,
    description: "Practice market with simulated quotes and volume.",
    resolutionDescription,
    yesOrderbook: { [yes]: { availableQty: 500, orders: [] } },
    noOrderbook: { [100 - yes]: { availableQty: 500, orders: [] } },
    totalQty,
    resolution: null,
    endDate: new Date(Date.now() + days * 86_400_000).toISOString(),
    trending: totalQty >= 8_000,
  };
}

export const demoMarkets = [
  demoMarket("bitcoin", "Crypto", "Will Bitcoin close above $100,000?", "Resolves Yes if the BTC/USD daily closing price on Coinbase exceeds $100,000 on the displayed closing date (UTC).", 62, 12_400, 14),
  demoMarket("rates", "Economy", "Will the Federal Reserve cut rates?", "Resolves Yes if the Federal Reserve announces a lower federal funds target range before this market closes.", 47, 8_600, 21),
  demoMarket("cricket", "Sports", "Will India win its next men's ODI?", "Resolves Yes if India wins its next completed men's One Day International before the closing date.", 68, 9_250, 16),
  demoMarket("oil", "World", "Will Brent crude settle above $85?", "Resolves Yes if the front-month ICE Brent crude futures contract settles above $85 on the closing date.", 39, 6_200, 29),
  demoMarket("space", "Technology", "Will a commercial mission land on the Moon?", "Resolves Yes if a commercial operator confirms a successful lunar landing before the closing date.", 32, 4_400, 60),
  demoMarket("ai", "AI", "Will an open-weight AI model lead the text leaderboard?", "Resolves Yes if an open-weight model ranks first on the public LMArena text leaderboard on the closing date.", 53, 7_100, 44),
];
