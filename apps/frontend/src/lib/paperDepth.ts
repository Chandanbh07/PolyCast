import type { Orderbook, PositionType } from "./types";

export type PaperDepth = Record<PositionType, number[]> & { bids?: Record<PositionType, number[]> };

export const initialPaperDepth: PaperDepth = {
  Yes: [5, 10, 20, 25],
  No: [10, 15, 20, 25],
};

const priceStep = 5;
const initialBids = { Yes: [5, 10, 20, 25], No: [10, 15, 20, 25] };

function levelPrice(action: "Buy" | "Sell", referencePrice: number, index: number) {
  return action === "Buy" ? referencePrice + index * priceStep : referencePrice - 2 - index * priceStep;
}

export function paperBook(depth: PaperDepth, side: PositionType, referencePrice: number, action: "Buy" | "Sell"): Orderbook {
  const levels = action === "Buy" ? depth[side] : (depth.bids ?? initialBids)[side];
  return Object.fromEntries(levels.map((availableQty, index) => [
    levelPrice(action, referencePrice, index),
    { availableQty, orders: [] },
  ]));
}

export function quotePaperFill(
  depth: PaperDepth,
  action: "Buy" | "Sell",
  side: PositionType,
  price: number,
  qty: number,
  minimumPrice?: number,
) {
  const bids = depth.bids ?? initialBids;
  const book = action === "Buy" ? depth : bids;
  let remaining = qty;
  let amount = 0;
  const levels = book[side].map((available, index) => {
    const executionPrice = levelPrice(action, price, index);
    if (minimumPrice !== undefined && executionPrice < minimumPrice) return available;
    const filled = Math.min(remaining, available);
    remaining -= filled;
    amount += filled * executionPrice;
    return available - filled;
  });
  if (remaining > 0 && minimumPrice === undefined) return null;
  return { amount, filledQty: qty - remaining, depth: action === "Buy" ? { ...depth, [side]: levels } : { ...depth, bids: { ...bids, [side]: levels } } };
}
