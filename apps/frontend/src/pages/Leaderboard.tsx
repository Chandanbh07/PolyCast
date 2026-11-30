import { useQuery } from "@tanstack/react-query";
import { getLeaderboard } from "@/lib/api";
import { queryKeys } from "@/lib/queryClient";
import { useAuth } from "@/context/AuthContext";
import { balanceToUsd, truncateAddress, cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export default function Leaderboard() {
  const { address } = useAuth();
  const { data: entries, isLoading, isError } = useQuery({
    queryKey: queryKeys.leaderboard,
    queryFn: getLeaderboard,
  });

  return (
    <div className="page-container">
      <header className="page-heading"><h1>Leaderboard</h1><p>Traders ranked by realized profit on resolved markets.</p></header>
      <div className="data-table-wrap">
        <table className="data-table min-w-[32rem]">
          <thead><tr><th scope="col">Rank</th><th scope="col">Trader</th><th scope="col">Shares traded</th><th scope="col">Win rate</th><th scope="col">Profit</th><th scope="col">ROI</th></tr></thead>
          <tbody>
            {isLoading && <tr><td colSpan={6}><Skeleton className="h-12" /></td></tr>}
            {isError && <tr><td colSpan={6}>Unable to load rankings.</td></tr>}
            {!isLoading && !isError && !entries?.length && <tr><td colSpan={6}>No ranked traders yet.</td></tr>}
            {entries?.map((entry, index) => {
              const isMe = address?.toLowerCase() === entry.address.toLowerCase();
              const profitColor = entry.profit >= 0 ? "text-yes-400" : "text-no-400";
              return (
                <tr key={entry.userId} className={cn("font-mono-nums", isMe && "bg-ink-800")}>
                  <td className="font-semibold">{index + 1}</td>
                  <td className="whitespace-nowrap">{truncateAddress(entry.address)} {isMe && <strong className="ml-1 text-xs text-signal-300">You</strong>}</td>
                  <td>{entry.volume.toLocaleString()}</td>
                  <td>{entry.resolvedPositions ? `${Math.round(entry.winRate * 100)}%` : "—"}</td>
                  <td className={cn("font-semibold", profitColor)}>{entry.profit > 0 ? "+" : ""}{balanceToUsd(entry.profit)}</td>
                  <td>{entry.resolvedPositions ? `${(entry.roi * 100).toFixed(0)}%` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
