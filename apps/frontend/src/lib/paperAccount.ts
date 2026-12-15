import { localDemo } from "./demoMode";
import { useSyncExternalStore } from "react";
import { initialPaperDepth, quotePaperFill, type PaperDepth } from "./paperDepth";
import type { PositionType } from "./types";

export type PaperAction = "Buy" | "Sell" | "Split" | "Merge";
type Position = Record<PositionType, number>;
type Trade = { action: PaperAction; marketId: string; title: string; side: PositionType; qty: number; price: number };
type Entry = { id: string; time: string; label: string; cashDelta: number; qty?: number; marketId?: string; title?: string; side?: PositionType };
type Account = { cash: number; funding: number; positions: Record<string, Position>; entries: Entry[]; depth?: Record<string, PaperDepth> };

const key = localDemo ? "polycast-local-demo-ledger-v1" : "polycast-paper-ledger-v1";
const startingCash = localDemo ? 50_000 : 0;
const empty: Account = { cash: startingCash, funding: startingCash, positions: {}, entries: [] };
const listeners = new Set<() => void>();
let serialized: string | null = null;
let snapshot = empty;
export const emptyPosition: Position = { Yes: 0, No: 0 };
export const demoCash = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

function read() {
  const next = localStorage.getItem(key);
  if (next !== serialized) {
    snapshot = next ? JSON.parse(next) as Account : empty;
    serialized = next;
  }
  return snapshot;
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  function sync(event: StorageEvent) {
    if (event.key === key || event.key === null) callback();
  }
  window.addEventListener("storage", sync);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", sync);
  };
}

export function usePaperAccount() {
  return useSyncExternalStore(subscribe, read);
}

async function update(change: (previous: Account) => Account) {
  await navigator.locks.request(key, () => {
    const next = change(read());
    localStorage.setItem(key, JSON.stringify(next));
    listeners.forEach((listener) => listener());
  });
}

function append(previous: Account, entry: Omit<Entry, "time" | "id">) {
  return [{ ...entry, time: new Date().toISOString(), id: crypto.randomUUID() }, ...previous.entries];
}

export async function resetLocalDemo() {
  if (!localDemo) return;
  await update(() => empty);
}

export async function addDemoCash(cents: number) {
  if (!Number.isSafeInteger(cents) || cents < 1 || cents > 100_000) {
    throw new Error("Enter a demo deposit between $0.01 and $1,000.");
  }
  await update((previous) => ({
    ...previous,
    cash: previous.cash + cents,
    funding: previous.funding + cents,
    entries: append(previous, { label: "Demo deposit", cashDelta: cents }),
  }));
}

export function getPaperDepth(account: Account, marketId: string) {
  return account.depth?.[marketId] ?? initialPaperDepth;
}

function pricePaperTrade(account: Account, trade: Trade) {
  const { action, marketId, side, qty, price } = trade;
  if (localDemo && (action === "Buy" || action === "Sell")) {
    return quotePaperFill(getPaperDepth(account, marketId), action, side, price, qty);
  }
  return { amount: qty * price, depth: undefined };
}

export function previewPaperTrade(account: Account, trade: Trade) {
  const { action, marketId, side, qty, price } = trade;
  if (!Number.isSafeInteger(qty) || qty < 1 || qty > 10_000) return { error: "Enter a whole quantity from 1 to 10,000." };
  if (!Number.isSafeInteger(price) || price < 1 || price > 100) return { error: "Price unavailable." };
  const position = account.positions[marketId] ?? emptyPosition;
  const pairs = Math.min(position.Yes, position.No);
  const fill = pricePaperTrade(account, trade);
  if (action === "Sell" && qty > position[side]) return { error: `You hold ${position[side]} ${side} shares to sell.`, fill };
  if (action === "Merge" && qty > pairs) return { error: `You hold ${pairs} complete pairs to merge.`, fill };
  if (!fill) return { error: "Not enough shares available at the displayed levels." };
  if ((action === "Buy" || action === "Split") && fill.amount > account.cash) return { error: "Insufficient demo cash.", fill };
  return { error: "", fill };
}

export async function executePaperTrade(trade: Trade, quotedAmount: number) {
  const { action, marketId, title, side, qty } = trade;
  const paired = action === "Split" || action === "Merge";
  const debit = action === "Buy" || action === "Split";
  await update((previous) => {
    const { error, fill } = previewPaperTrade(previous, trade);
    if (error || !fill) throw new Error(error);
    if (fill.amount !== quotedAmount) throw new Error("The available prices changed. Review the new quote and try again.");
    const position = previous.positions[marketId] ?? emptyPosition;
    const delta = action === "Buy" || action === "Split" ? qty : -qty;
    const cashDelta = fill.amount * (debit ? -1 : 1);
    return {
      ...previous,
      cash: previous.cash + cashDelta,
      ...(fill.depth && { depth: { ...previous.depth, [marketId]: fill.depth } }),
      positions: {
        ...previous.positions,
        [marketId]: {
          Yes: position.Yes + (paired || side === "Yes" ? delta : 0),
          No: position.No + (paired || side === "No" ? delta : 0),
        },
      },
      entries: append(previous, { label: action, cashDelta, marketId, title, side: paired ? undefined : side, qty }),
    };
  });
}
