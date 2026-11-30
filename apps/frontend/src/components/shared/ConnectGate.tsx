import { Wallet } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";

export function ConnectGate({ label }: { label: string }) {
  const { signIn, walletAvailable, connecting } = useAuth();
  return (
    <div className="empty-state max-w-xl">
      <span className="flex size-12 items-center justify-center rounded-lg bg-ink-800 text-signal-300">
        <Wallet className="size-6" />
      </span>
      <h2 className="font-display text-xl font-semibold text-mist-50 tracking-[-0.02em]">Connect your wallet</h2>
      <p className="text-sm text-mist-300 leading-relaxed">Connect a Solana wallet to view your {label}.</p>
      <Button onClick={signIn} disabled={!walletAvailable || connecting} className="mt-2">
        {connecting ? "Connecting…" : walletAvailable ? "Connect Wallet" : "No wallet found"}
      </Button>
    </div>
  );
}