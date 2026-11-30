import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getHistory, getMarkets } from "@/lib/api";
import { queryKeys } from "@/lib/queryClient";
import { useAuth } from "@/context/AuthContext";
import { ConnectGate } from "@/components/shared/ConnectGate";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { OrderType } from "@/lib/types";

const badgeVariant: Record<OrderType, "yes" | "no" | "signal" | "default"> = {
  Buy: "yes",
  Sell: "no",
  Split: "signal",
  Merge: "default",
};

export default function Orders() {
  const { address } = useAuth();

  const { data: history, isLoading: historyLoading, isError: historyError } = useQuery({
    queryKey: queryKeys.history,
    queryFn: getHistory,
    enabled: !!address,
  });
  const { data: markets } = useQuery({ queryKey: queryKeys.markets, queryFn: getMarkets, enabled: !!address });

  const marketsById = useMemo(() => new Map((markets ?? []).map((m) => [m.id, m])), [markets]);

  if (!address) {
    return (
      <div className="page-container">
        <header className="page-heading"><h1>Activity</h1><p>Review trades, splits and merges across your markets.</p></header>
        <ConnectGate label="order history" />
      </div>
    );
  }

  const sorted = [...(history ?? [])].reverse();

  return (
    <div className="page-container">
      <header className="page-heading"><h1>Activity</h1><p>Review trades, splits and merges across your markets.</p></header>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead><tr><th scope="col">Market</th><th scope="col">Type</th><th scope="col">Price</th><th scope="col">Shares</th></tr></thead>
          <tbody>
            {historyLoading && <tr><td colSpan={4}><Skeleton className="h-12" /></td></tr>}
            {historyError && <tr><td colSpan={4}>Unable to load activity.</td></tr>}
            {!historyLoading && !historyError && sorted.length === 0 && <tr><td colSpan={4}>No activity yet.</td></tr>}
            {sorted.map((entry) => (
              <tr key={entry.id}>
                <td><Link className="font-medium text-signal-300 hover:underline" to={`/markets/${entry.marketId}`}>{marketsById.get(entry.marketId)?.title ?? entry.marketId}</Link></td>
                <td><Badge variant={badgeVariant[entry.orderType]}>{entry.orderType}</Badge></td>
                <td className="font-mono-nums">{entry.price ? `${entry.price}¢` : "—"}</td>
                <td className="font-mono-nums">{entry.qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
