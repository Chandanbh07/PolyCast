type Account = { address: string; chains: readonly string[] };
type StandardWallet = {
  name: string;
  chains: readonly string[];
  features: {
    "standard:connect"?: { connect: () => Promise<{ accounts: readonly Account[] }> };
    "solana:signMessage"?: { signMessage: (input: { account: Account; message: Uint8Array }) => Promise<{ signature: Uint8Array }[]> };
  };
};
type Signer = {
  publicKey: { toBase58: () => string };
  signMessage: (message: Uint8Array) => Promise<Uint8Array>;
};
type Injected = {
  connect?: () => Promise<unknown>;
  publicKey?: Signer["publicKey"] | null;
  signMessage?: (message: Uint8Array) => Promise<Uint8Array | { signature: Uint8Array }>;
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
};
export type WalletChoice = { name: string; connect: () => Promise<Signer> };

const registry = new Set<StandardWallet>();
const api = {
  register(...wallets: StandardWallet[]) {
    wallets.forEach((wallet) => registry.add(wallet));
    return () => wallets.forEach((wallet) => registry.delete(wallet));
  },
};
window.addEventListener("wallet-standard:register-wallet", (event) => {
  const register = (event as CustomEvent<(value: typeof api) => void>).detail;
  if (typeof register === "function") register(api);
});
window.dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: api }));

export function discoverWallets(): WalletChoice[] {
  const choices = new Map<string, WalletChoice>();
  const isSolana = (chain: string) => chain.startsWith("solana:");
  for (const wallet of registry) {
    const connector = wallet.features["standard:connect"];
    const signer = wallet.features["solana:signMessage"];
    if (!connector || !signer || !wallet.chains.some(isSolana)) continue;
    choices.set(wallet.name, {
      name: wallet.name,
      async connect() {
        const { accounts } = await connector.connect();
        const account = accounts.find((item) => item.chains.some(isSolana));
        if (!account) throw new Error("Select a Solana account in your wallet.");
        return {
          publicKey: { toBase58: () => account.address },
          async signMessage(message) {
            const [signed] = await signer.signMessage({ account, message });
            if (!signed) throw new Error("The wallet did not return a signature.");
            return signed.signature;
          },
        };
      },
    });
  }

  const browser = window as Window & {
    phantom?: { solana?: Injected };
    solflare?: Injected;
    backpack?: { solana?: Injected };
    braveSolana?: Injected;
    solana?: Injected;
  };
  const generic = browser.solana;
  const name = generic?.isPhantom ? "Phantom" : generic?.isSolflare ? "Solflare" : generic?.isBackpack ? "Backpack" : "Browser Solana wallet";
  const candidates: [string, Injected | undefined][] = [
    ["Phantom", browser.phantom?.solana], ["Solflare", browser.solflare],
    ["Backpack", browser.backpack?.solana], ["Brave Wallet", browser.braveSolana], [name, generic],
  ];
  const seen = new Set<Injected>();
  for (const [label, provider] of candidates) {
    if (!provider?.signMessage || seen.has(provider)) continue;
    seen.add(provider);
    if (choices.has(label)) continue;
    const sign = provider.signMessage.bind(provider);
    choices.set(label, {
      name: label,
      async connect() {
        await provider.connect?.();
        if (!provider.publicKey) throw new Error("Select a Solana account in your wallet.");
        return {
          publicKey: provider.publicKey,
          async signMessage(message) {
            const result = await sign(message);
            return result instanceof Uint8Array ? result : result.signature;
          },
        };
      },
    });
  }
  return [...choices.values()];
}
