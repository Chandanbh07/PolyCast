import { localDemo } from "@/lib/demoMode";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { addDemoCash, demoCash, usePaperAccount } from "@/lib/paperAccount";
import { getMarketPricing } from "@/lib/orderbook";
import { usePublicMarketFeed } from "@/lib/usePublicMarketFeed";

export function PaperProfile() {
  const account = usePaperAccount();
  const { address, signIn, signOut, connecting } = useAuth();
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);

  async function deposit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) throw new Error("Enter dollars and up to two decimal places.");
      const cents = Math.round(Number(amount) * 100);
      await addDemoCash(cents);
      setStatus(`${demoCash(cents)} added to demo cash.`);
      setAmount("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to add demo cash.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="page-container">
      <header className="page-heading"><h1>Profile</h1><p>{localDemo ? "Manage your browser’s paper trading balance." : "Fund your paper account or manage your wallet sign-in."}</p></header>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="glass p-5">
          <h2 className="font-semibold">Demo cash</h2>
          <p className="my-2 text-2xl font-semibold">{demoCash(account.cash)}</p>
          <p className="mb-4 text-sm text-mist-400">Demo deposits stay in this browser. No money moves from your wallet.</p>
          <form className="space-y-3" onSubmit={deposit}>
            <label className="block space-y-1 text-sm"><span>Demo deposit amount ($)</span><Input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" required /></label>
            <Button type="submit" disabled={pending}>Add demo cash</Button>
            <p className="text-sm" role="status">{status}</p>
          </form>
        </section>
        {!localDemo && <section className="glass p-5">
          <h2 className="font-semibold">Wallet sign-in</h2>
          <p className="my-3 break-all text-sm text-mist-400">{address ?? "Wallet sign-in is optional for paper trading."}</p>
          {address ? <Button variant="outline" onClick={() => void signOut()}>Disconnect wallet</Button>
            : <Button disabled={connecting} onClick={signIn}>Connect wallet</Button>}
        </section>}
      </div>
    </div>
  );
}

export function PaperActivity() {
  const { entries } = usePaperAccount();
  return (
    <div className="page-container">
      <header className="page-heading"><h1>Activity</h1><p>Demo deposits and completed paper trades in this browser.</p></header>
      {!entries.length ? <div className="empty-state"><p>No demo activity yet.</p><Link className="text-signal-300" to="/profile">Add demo cash</Link></div> :
        <div className="data-table-wrap"><table className="data-table">
          <thead><tr><th scope="col">Action</th><th scope="col">Market</th><th scope="col">Quantity</th><th scope="col">Cash change</th><th scope="col">Time</th></tr></thead>
          <tbody>{entries.map((entry) => (
            <tr key={entry.id}>
              <td>{entry.label}{entry.side && ` ${entry.side}`}</td>
              <td>{entry.marketId ? <Link className="text-signal-300" to={`/markets/${entry.marketId}`}>{entry.title}</Link> : "—"}</td>
              <td>{entry.qty ?? "—"}</td>
              <td>{entry.cashDelta > 0 ? "+" : ""}{demoCash(entry.cashDelta)}</td>
              <td><time dateTime={entry.time}>{new Date(entry.time).toLocaleString()}</time></td>
            </tr>
          ))}</tbody>
        </table></div>}
    </div>
  );
}

export function PaperSummary({ leaderboard = false }: { leaderboard?: boolean }) {
  const account = usePaperAccount();
  const { data, isError } = usePublicMarketFeed();
  const held = Object.entries(account.positions).filter(([, position]) => position.Yes > 0 || position.No > 0);
  const rows = held.map(([id, position]) => {
    const market = data?.find((item) => item.id === id);
    const pricing = market && getMarketPricing(market);
    const value = market?.resolution ? position[market.resolution] * 100
      : pricing?.hasLiquidity ? position.Yes * pricing.yesPrice + position.No * pricing.noPrice : null;
    const title = market?.title ?? account.entries.find((entry) => entry.marketId === id)?.title ?? id;
    return { id, title, position, value };
  });
  const equity = rows.every(({ value }) => value !== null) ? account.cash + rows.reduce((sum, row) => sum + (row.value ?? 0), 0) : null;
  const pnl = equity === null ? null : equity - account.funding;
  return (
    <div className="page-container">
      <header className="page-heading"><h1>{leaderboard ? "Leaderboard" : "Portfolio"}</h1><p>{leaderboard ? "Your browser’s paper account. Shared rankings are unavailable in this demo." : "Your demo cash and positions, valued at the latest available quote."}</p></header>
      {isError && held.length > 0 && <p className="mb-3 text-sm text-mist-400">Market quotes are temporarily unavailable.</p>}
      <div className="glass grid grid-cols-3 gap-3 p-4 text-sm">
        <div><p className="text-mist-400">Demo cash</p><strong>{demoCash(account.cash)}</strong></div>
        <div><p className="text-mist-400">Account value</p><strong>{equity === null ? "—" : demoCash(equity)}</strong></div>
        <div><p className="text-mist-400">Demo P&amp;L</p><strong>{pnl === null ? "—" : demoCash(pnl)}</strong></div>
      </div>
      {!leaderboard && <section className="glass mt-4 p-4">
        <h2 className="mb-3 font-semibold">Positions</h2>
        {rows.length ? <ul className="divide-y divide-ink-700">{rows.map(({ id, title, position, value }) => (
          <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><Link className="text-signal-300" to={`/markets/${id}`}>{title}</Link><span>{position.Yes} Yes · {position.No} No · {value === null ? "—" : demoCash(value)}</span></li>
        ))}</ul> : <p className="text-sm text-mist-400">No positions yet.</p>}
      </section>}
    </div>
  );
}
