import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { localDemo } from "@/lib/demoMode";
import { getSupabase } from "@/lib/supabase";
import { discoverWallets, type WalletChoice } from "@/lib/solanaWallets";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

const AuthContext = createContext<{
  address: string | null;
  connecting: boolean;
  signIn: () => void;
  signOut: () => Promise<void>;
} | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [wallets, setWallets] = useState<WalletChoice[] | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [failure, setFailure] = useState("");
  const localhostUrl = window.location.hostname === "127.0.0.1"
    ? window.location.href.replace(window.location.origin, window.location.origin.replace("127.0.0.1", "localhost"))
    : null;

  useEffect(() => {
    if (localDemo) return;
    const { data: { subscription } } = getSupabase().auth.onAuthStateChange((_event, session) => {
      const value: unknown = session?.user.user_metadata.custom_claims?.address;
      setAddress(typeof value === "string" ? value : null);
    });
    return () => subscription.unsubscribe();
  }, []);

  function signIn() {
    if (localDemo) return;
    setFailure("");
    setWallets(discoverWallets());
  }

  async function connectWallet(choice: WalletChoice) {
    setConnecting(true);
    setFailure("");
    try {
      const wallet = await choice.connect();
      const { data, error } = await getSupabase().auth.signInWithWeb3({
        chain: "solana",
        statement: "Sign in to PolyCast.",
        wallet,
      });
      if (error) throw error;
      if (!data.user?.user_metadata.custom_claims?.address) {
        await getSupabase().auth.signOut();
        throw new Error("Sign-in did not return a wallet address.");
      }
      setWallets(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Wallet connection failed. Try again.";
      setFailure(/web3 provider is disabled/i.test(message)
        ? "Wallet sign-in is disabled for this project. You can use staging paper trading without a wallet."
        : message);
    } finally {
      setConnecting(false);
    }
  }

  async function signOut() {
    if (localDemo) return;
    const { error } = await getSupabase().auth.signOut();
    if (error) toast.error("Unable to disconnect your wallet. Try again.");
  }

  return (
    <AuthContext.Provider value={{ address, connecting, signIn, signOut }}>
      {children}
      <Dialog open={wallets !== null} onOpenChange={(open) => { if (!open && !connecting) setWallets(null); }}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Connect a wallet</DialogTitle>
            <DialogDescription>Choose a Solana wallet to sign in to PolyCast.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            {localhostUrl && <Button asChild><a href={localhostUrl}>Open on localhost to connect</a></Button>}
            {!localhostUrl && wallets?.map((wallet) => (
              <Button key={wallet.name} variant="outline" disabled={connecting} onClick={() => void connectWallet(wallet)}>{wallet.name}</Button>
            ))}
            {!localhostUrl && wallets?.length === 0 && (
              <>
                <p className="text-sm text-mist-300">Open PolyCast in a Solana wallet browser or install a compatible extension.</p>
                <Button variant="outline" onClick={signIn}>Check again</Button>
              </>
            )}
          </div>
          {connecting && <p role="status" className="mt-3 text-sm">Check your wallet to approve sign-in.</p>}
          {failure && <p role="alert" className="mt-3 break-words text-sm text-no-400">{failure}</p>}
        </DialogContent>
      </Dialog>
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used within AuthProvider");
  return auth;
}
