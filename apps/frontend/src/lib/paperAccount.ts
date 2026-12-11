import { localDemo } from "./demoMode";
import { useSyncExternalStore } from "react";
import type { PositionType } from "./types";

export type PaperAction = "Buy" | "Sell" | "Split" | "Merge";
type Position = Record<PositionType, number>;
type Trade = { action: PaperAction; marketId: string; title: string; side: PositionType; qty: number; price: number };
type Entry = { id: string; time: string; label: string; cashDelta: number; qty?: number; marketId?: string; title?: string; side?: PositionType };
type Account = { cash: number; funding: number; positions: Record<string, Position>; entries: Entry[] };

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

export function paperTradeError(account: Account, trade: Trade) {
  const { action, marketId, side, qty, price } = trade;
  if (!Number.isSafeInteger(qty) || qty < 1 || qty > 10_000) return "Enter a whole quantity from 1 to 10,000.";
  if (!Number.isSafeInteger(price) || price < 1 || price > 100) return "Price unavailable.";
  const position = account.positions[marketId] ?? emptyPosition;
  const pairs = Math.min(position.Yes, position.No);
  if ((action === "Buy" || action === "Split") && qty * price > account.cash) return "Insufficient demo cash.";
  if (action === "Sell" && qty > position[side]) return `You hold ${position[side]} ${side} shares to sell.`;
  if (action === "Merge" && qty > pairs) return `You hold ${pairs} complete pairs to merge.`;
  return "";
}

export async function executePaperTrade(trade: Trade) {
  const { action, marketId, title, side, qty, price } = trade;
  const paired = action === "Split" || action === "Merge";
  const debit = action === "Buy" || action === "Split";
  await update((previous) => {
    const error = paperTradeError(previous, trade);
    if (error) throw new Error(error);
    const position = previous.positions[marketId] ?? emptyPosition;
    const delta = action === "Buy" || action === "Split" ? qty : -qty;
    const cashDelta = qty * price * (debit ? -1 : 1);
    return {
      ...previous,
      cash: previous.cash + cashDelta,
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
