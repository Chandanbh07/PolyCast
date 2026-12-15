import { localDemo } from "@/lib/demoMode";
import { useEffect } from "react";
import { getMarketPricing } from "@/lib/orderbook";
import { matchPaperLimitSells, usePaperAccount } from "@/lib/paperAccount";
import { Routes, Route } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import Home from "@/pages/Home";
import Dashboard from "@/pages/Dashboard";
import Markets from "@/pages/Markets";
import MarketDetail from "@/pages/MarketDetail";
import Portfolio from "@/pages/Portfolio";
import Orders from "@/pages/Orders";
import Leaderboard from "@/pages/Leaderboard";
import Profile from "@/pages/Profile";
import NotFound from "@/pages/NotFound";
import PublicMarketDetail from "@/pages/PublicMarketDetail";
import { PaperActivity, PaperProfile, PaperSummary } from "@/pages/PaperAccountPages";
import { simulatedPrices, usePublicMarketFeed } from "@/lib/usePublicMarketFeed";
import { supabaseMarketFeedEnabled, useMarketFeedRealtime } from "@/lib/marketFeedRealtime";

function PaperLimitMatching() {
  const { limitSells } = usePaperAccount();
  const { data } = usePublicMarketFeed();
  useEffect(() => {
    if (!limitSells?.length || !data) return;
    const prices = new Map(data.map((market) => {
      const { yesPrice, noPrice } = getMarketPricing(market);
      return [market.id, { Yes: yesPrice, No: noPrice }] as const;
    }));
    void matchPaperLimitSells(prices).catch(console.error);
  }, [data, limitSells]);
  return null;
}

function App() {
  useMarketFeedRealtime();
  return (
    <>
    {localDemo && <PaperLimitMatching />}
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="markets" element={<Markets />} />
        <Route path="markets/:marketId" element={localDemo || supabaseMarketFeedEnabled ? <PublicMarketDetail /> : <MarketDetail />} />
        <Route path="portfolio" element={simulatedPrices ? <PaperSummary /> : <Portfolio />} />
        <Route path="orders" element={simulatedPrices ? <PaperActivity /> : <Orders />} />
        <Route path="leaderboard" element={simulatedPrices ? <PaperSummary leaderboard /> : <Leaderboard />} />
        <Route path="profile" element={simulatedPrices ? <PaperProfile /> : <Profile />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </>
  );
}

export default App;
