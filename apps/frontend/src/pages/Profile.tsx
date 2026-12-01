import { useQuery } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { getBalance } from "@/lib/api";
import { queryKeys } from "@/lib/queryClient";
import { useAuth } from "@/context/AuthContext";
import { balanceToUsd } from "@/lib/utils";
import { ConnectGate } from "@/components/shared/ConnectGate";
import { RampDialog } from "@/components/profile/RampDialog";
import { Skeleton } from "@/components/ui/skeleton";

export default function Profile() {
  const { address, signOut } = useAuth();
  const { data: balance, isLoading } = useQuery({
    queryKey: queryKeys.balance,
    queryFn: getBalance,
    enabled: !!address,
  });

  if (!address) {
    return (
      <div className="page-container">
        <header className="page-heading"><h1>Profile</h1><p>Manage your wallet and cash balance.</p></header>
        <ConnectGate label="profile" />
      </div>
    );
  }

  return (
    <div className="page-container">
      <header className="page-heading"><h1>Profile</h1><p>Manage your wallet and cash balance.</p></header>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="glass p-5">
          <h2 className="font-semibold">Connected wallet</h2>
          <p className="mt-4 text-xs text-mist-400">Wallet address</p>
          <div className="mt-1.5 flex items-center gap-2">
            <p className="font-mono-nums break-all text-sm text-mist-100">{address}</p>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(address);
                  toast.success("Address copied");
                } catch {
                  toast.error("Unable to copy address");
                }
              }}
              aria-label="Copy wallet address" className="shrink-0 rounded-md p-1.5 text-mist-400 transition-colors hover:bg-white/[0.06] hover:text-mist-100"
            >
              <Copy className="size-3.5" />
            </button>
          </div>

          <button
            onClick={signOut}
            className="mt-6 text-sm font-medium text-no-400 transition-colors hover:text-no-300"
          >
            Disconnect wallet
          </button>
        </section>
        <section className="glass flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="text-xs text-mist-400">Cash balance</p>
            {isLoading ? (
              <Skeleton className="mt-1.5 h-7 w-24" />
            ) : (
              <p className="font-mono-nums text-2xl font-semibold text-mist-50">{balanceToUsd(balance)}</p>
            )}
          </div>
          {import.meta.env.VITE_ENABLE_MOCK_FUNDING === "true" ? (
            <div className="flex gap-2" aria-label="Mock funding">
              <RampDialog mode="onramp" />
              <RampDialog mode="offramp" />
            </div>
          ) : <p className="text-sm text-mist-400">Payments are unavailable.</p>}
        </section>
      </div>
    </div>
  );
}