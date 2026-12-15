import type { Orderbook, PositionType } from "./types";

export type PaperDepth = Record<PositionType, number[]>;

export const initialPaperDepth: PaperDepth = {
  Yes: [5, 10, 20, 25],
  No: [10, 15, 20, 25],
};

const priceStep = 5;

export function paperAskBook(depth: PaperDepth, side: PositionType, bestAsk: number): Orderbook {
  return Object.fromEntries(depth[side].map((availableQty, index) => [
    bestAsk + index * priceStep,
    { availableQty, orders: [] },
  ]));
}

export function quotePaperFill(
  depth: PaperDepth,
  action: "Buy" | "Sell",
  side: PositionType,
  price: number,
  qty: number,
) {
  // Selling Yes consumes No asks at their complementary Yes bid, and vice versa.
  const bookSide = action === "Buy" ? side : side === "Yes" ? "No" : "Yes";
  let remaining = qty;
  let amount = 0;
  const levels = depth[bookSide].map((available, index) => {
    const filled = Math.min(remaining, available);
    const offset = index * priceStep;
    remaining -= filled;
    amount += filled * (action === "Buy" ? price + offset : price - offset);
    return available - filled;
  });
  return remaining === 0 ? { amount, depth: { ...depth, [bookSide]: levels } } : null;
}
