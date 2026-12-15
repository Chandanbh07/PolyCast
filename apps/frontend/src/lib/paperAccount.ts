import { localDemo } from "./demoMode";
import { useSyncExternalStore } from "react";
import { initialPaperDepth, quotePaperFill, type PaperDepth } from "./paperDepth";
import type { Orderbook, PositionType } from "./types";

export type PaperAction = "Buy" | "Sell" | "Split" | "Merge";
type Position = Record<PositionType, number>;
type Trade = { action: PaperAction; marketId: string; title: string; side: PositionType; qty: number; price: number };
type Entry = { id: string; time: string; label: string; cashDelta: number; qty?: number; marketId?: string; title?: string; side?: PositionType };
type LimitSell = { id: string; marketId: string; title: string; side: PositionType; qty: number; limit: number };
type Account = { cash: number; funding: number; positions: Record<string, Position>; entries: Entry[]; depth?: Record<string, PaperDepth>; limitSells?: LimitSell[] };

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
    const previous = read();
    const next = change(previous);
    if (next === previous) return;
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

export function availablePaperPosition(account: Account, marketId: string) {
  const available = { ...(account.positions[marketId] ?? emptyPosition) };
  for (const order of account.limitSells ?? []) {
    if (order.marketId === marketId) available[order.side] -= order.qty;
  }
  return available;
}

export function limitSellError(account: Account, marketId: string, side: PositionType, qty: number, limit: number) {
  if (!Number.isSafeInteger(qty) || qty < 1 || qty > 10_000) return "Enter a whole quantity from 1 to 10,000.";
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 99) return "Enter a limit price from 1¢ to 99¢.";
  const available = availablePaperPosition(account, marketId)[side];
  return qty > available ? `You have ${available} ${side} shares available to sell.` : "";
}

export function paperAsksWithOrders(book: Orderbook, orders: LimitSell[], side: PositionType) {
  const asks = { ...book };
  for (const order of orders) {
    if (order.side !== side) continue;
    asks[order.limit] = { availableQty: (asks[order.limit]?.availableQty ?? 0) + order.qty, orders: [] };
  }
  return asks;
}

function matchLimitSell(account: Account, order: LimitSell, referencePrice: number) {
  const { marketId, side, qty, limit, title } = order;
  const fill = quotePaperFill(getPaperDepth(account, marketId), "Sell", side, referencePrice, qty, limit);
  if (!fill?.filledQty) return account;
  const position = account.positions[marketId];
  return {
    ...account,
    cash: account.cash + fill.amount,
    depth: { ...account.depth, [marketId]: fill.depth },
    positions: { ...account.positions, [marketId]: { ...position, [side]: position[side] - fill.filledQty } },
    limitSells: account.limitSells?.flatMap((item) => item.id !== order.id ? [item] :
      item.qty === fill.filledQty ? [] : [{ ...item, qty: item.qty - fill.filledQty }]),
    entries: append(account, { label: "Limit sell filled", side, qty: fill.filledQty, cashDelta: fill.amount, marketId, title }),
  };
}

export async function placePaperLimitSell(input: Omit<LimitSell, "id">, referencePrice: number) {
  if (!localDemo) return;
  await update((previous) => {
    const error = limitSellError(previous, input.marketId, input.side, input.qty, input.limit);
    if (error) throw new Error(error);
    const order = { ...input, id: crypto.randomUUID() };
    const account = { ...previous, limitSells: [...(previous.limitSells ?? []), order] };
    return matchLimitSell(account, order, referencePrice);
  });
}

export async function cancelPaperLimitSell(id: string) {
  await update((previous) => ({ ...previous, limitSells: previous.limitSells?.filter((order) => order.id !== id) }));
}

export async function matchPaperLimitSells(prices: Map<string, Position>) {
  await update((previous) => [...(previous.limitSells ?? [])]
    .sort((a, b) => a.limit - b.limit)
    .reduce((account, order) => {
      const price = prices.get(order.marketId)?.[order.side];
      return price === undefined ? account : matchLimitSell(account, order, price);
    }, previous));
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
  const position = availablePaperPosition(account, marketId);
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
