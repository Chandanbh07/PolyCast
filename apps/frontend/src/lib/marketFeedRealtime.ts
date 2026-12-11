import { useEffect } from "react";
import { localDemo } from "./demoMode";
import { useQueryClient } from "@tanstack/react-query";
import { getSupabase } from "./supabase";
import { queryKeys } from "./queryClient";

export const supabaseMarketFeedEnabled = !localDemo && import.meta.env.VITE_MARKET_FEED_SOURCE === "supabase";

export function useMarketFeedRealtime() {
  const client = useQueryClient();

  useEffect(() => {
    if (!supabaseMarketFeedEnabled) return;
    const supabase = getSupabase();

    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    function refresh() {
      if (closed || refreshTimer !== undefined) return;
      refreshTimer = setTimeout(() => {
        refreshTimer = undefined;
        void client.invalidateQueries({ queryKey: queryKeys.markets, exact: true });
      }, 250);
    }

    let channel: ReturnType<typeof supabase.channel> | undefined;
    const subscriptionTimer = setTimeout(() => {
      channel = supabase
        .channel("polycast-market-feed")
        .on("broadcast", { event: "market-change" }, refresh)
        .subscribe((status) => {
          if (status === "SUBSCRIBED") refresh();
        });
    }, 0);

    return () => {
      closed = true;
      clearTimeout(subscriptionTimer);
      clearTimeout(refreshTimer);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [client]);
}
