import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "react-router-dom";
import { localDemo } from "@/lib/demoMode";
import { availablePaperPosition, cancelPaperLimitSell, demoCash, executePaperTrade, limitSellError, placePaperLimitSell, previewPaperTrade, resetLocalDemo, usePaperAccount, type PaperAction } from "@/lib/paperAccount";

type Action = PaperAction;
type Side = "Yes" | "No";
const actions: Action[] = ["Buy", "Sell", "Split", "Merge"];

export function PaperTradeTicket({ marketId, title, yesPrice, noPrice }: { marketId: string; title: string; yesPrice: number; noPrice: number }) {
  const account = usePaperAccount();
  const position = availablePaperPosition(account, marketId);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [action, setAction] = useState<Action>("Buy");
  const [side, setSide] = useState<Side>("Yes");
  const [quantity, setQuantity] = useState("1");
  const [confirmReset, setConfirmReset] = useState(false);
  const [sellMode, setSellMode] = useState<"immediate" | "limit">("immediate");
  const [limitPrice, setLimitPrice] = useState("");
  const limit = localDemo && action === "Sell" && sellMode === "limit";
  const orders = account.limitSells?.filter((order) => order.marketId === marketId) ?? [];
  const paired = action === "Split" || action === "Merge";
  const debit = action === "Buy" || action === "Split";
  const sharePrice = paired ? 100 : side === "Yes" ? yesPrice : noPrice;
  const qty = Number(quantity);
  const trade = { action, marketId, title, side, qty, price: sharePrice };
  const { error: unavailable, fill } = limit
    ? { error: limitSellError(account, marketId, side, qty, Number(limitPrice)), fill: undefined }
    : previewPaperTrade(account, trade);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (unavailable) return;
    setPending(true);
    try {
      if (limit) {
        await placePaperLimitSell({ marketId, title, side, qty, limit: Number(limitPrice) }, sharePrice);
        setMessage("Limit sell submitted. Check open orders and activity for fills.");
      } else if (fill) {
        await executePaperTrade(trade, fill.amount);
        setMessage(action + " completed.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to complete this paper trade.");
    } finally {
      setPending(false);
    }
  }

  async function cancel(id: string) {
    setPending(true);
    try {
      await cancelPaperLimitSell(id);
      setMessage("Remaining order canceled. Unfilled shares are available again.");
    } catch {
      setMessage("Unable to cancel this order. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function reset() {
    setPending(true);
    try {
      await resetLocalDemo();
      setAction("Buy");
      setSide("Yes");
      setQuantity("1");
      setSellMode("immediate");
      setLimitPrice("");
      setConfirmReset(false);
      setMessage("Demo reset. $500.00 and all order book shares restored.");
    } catch {
      setMessage("Unable to reset the demo. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="glass p-5">
      <h2 className="font-semibold">Paper trading</h2>
      <p className="mt-1 text-sm text-mist-400">{localDemo ? "Buys take the lowest asks first. Sells fill the highest bids for the same outcome." : "Practice at the displayed price using your shared demo balance."}</p>
      <dl className="my-4 grid grid-cols-3 gap-2 text-sm">
        <div><dt className="text-mist-400">Demo cash</dt><dd className="font-semibold">{demoCash(account.cash)}</dd></div>
        <div><dt className="text-mist-400">Yes available</dt><dd className="font-semibold">{position.Yes}</dd></div>
        <div><dt className="text-mist-400">No available</dt><dd className="font-semibold">{position.No}</dd></div>
      </dl>
      <form className="space-y-4" onSubmit={submit}>
        <div role="group" aria-label="Trade action" className="grid grid-cols-2 gap-2">
          {actions.map((item) => <Button key={item} type="button" variant={action === item ? "default" : "outline"} aria-pressed={action === item} onClick={() => setAction(item)}>{item}</Button>)}
        </div>
        {!paired && <div role="group" aria-label="Outcome" className="grid grid-cols-2 gap-2">
          {(["Yes", "No"] as const).map((item) => <Button key={item} type="button" variant={side === item ? "subtle" : "outline"} aria-pressed={side === item} onClick={() => setSide(item)}>{item}{!localDemo && ` ${item === "Yes" ? yesPrice : noPrice}¢`}</Button>)}
        </div>}
        {paired && <p className="text-sm text-mist-400">{action === "Split" ? "$1 creates one Yes and one No share." : "One Yes and one No share redeem for $1."}</p>}
        {localDemo && action === "Sell" && <div role="group" aria-label="Sell order type" className="grid grid-cols-2 gap-2">
          <Button type="button" variant={sellMode === "immediate" ? "subtle" : "outline"} aria-pressed={sellMode === "immediate"} onClick={() => setSellMode("immediate")}>Immediate</Button>
          <Button type="button" variant={sellMode === "limit" ? "subtle" : "outline"} aria-pressed={sellMode === "limit"} onClick={() => setSellMode("limit")}>Limit</Button>
        </div>}
        <label className="block space-y-1 text-sm"><span>{paired ? "Pairs" : "Shares"}</span><Input type="number" min="1" max="10000" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
        {limit ? <>
          <label className="block space-y-1 text-sm"><span>Minimum price per share (¢)</span><Input type="number" min="1" max="99" step="1" value={limitPrice} onChange={(event) => setLimitPrice(event.target.value)} /></label>
          <p className="text-sm text-mist-400">Unfilled shares stay in the asks and are reserved until filled or canceled.</p>
        </> : <p className="text-sm text-mist-300">{debit ? "Cost" : "Proceeds"} <strong>{fill ? demoCash(fill.amount) : "—"}</strong></p>}
        {unavailable && <p className="text-sm text-mist-400">{unavailable} {unavailable === "Insufficient demo cash." && <Link className="text-signal-300 underline" to="/profile">Add demo cash</Link>}</p>}
        <Button type="submit" className="w-full" disabled={pending || Boolean(unavailable)}>{limit ? "Place limit sell" : `Simulate ${action.toLowerCase()}`}</Button>
      </form>
      <p role="status" className="mt-3 text-sm text-mist-300">{message}</p>
      {orders.length > 0 && <section className="mt-4 border-t border-ink-700 pt-4">
        <h3 className="text-sm font-semibold">Open limit sells</h3>
        <ul className="mt-2 space-y-2">
          {orders.map((order) => <li key={order.id} className="flex items-center justify-between gap-2 text-sm">
            <span>{order.qty} {order.side} at {order.limit}¢</span>
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => void cancel(order.id)}>Cancel order</Button>
          </li>)}
        </ul>
        <p className="mt-2 text-xs text-mist-400">Your own asks are skipped when you buy.</p>
      </section>}
      <Link className="mt-3 inline-block text-sm text-signal-300" to="/orders">View demo activity</Link>
      {localDemo && <div className="mt-4 border-t border-ink-700 pt-4">
        {confirmReset ? <>
          <p className="mb-2 text-sm text-mist-400">Restore $500 and all order books, and clear demo positions and activity in this browser?</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={pending} onClick={() => void reset()}>Confirm reset</Button>
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => setConfirmReset(false)}>Cancel</Button>
          </div>
        </> : <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => setConfirmReset(true)}>Reset demo</Button>}
      </div>}
    </section>
  );
}
