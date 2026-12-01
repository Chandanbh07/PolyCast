import { useState } from "react";
import { NavLink } from "react-router-dom";
import { AudioLines, Menu, Wallet, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { getBalance } from "@/lib/api";
import { queryKeys } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { simulatedPrices } from "@/lib/usePublicMarketFeed";
import { demoCash, usePaperAccount } from "@/lib/paperAccount";
import { balanceToUsd } from "@/lib/utils";

const links = [
  ["/markets", "Markets"],
  ["/dashboard", "Dashboard"],
  ["/portfolio", "Portfolio"],
  ["/orders", "Activity"],
  ["/leaderboard", "Leaderboard"],
  ["/profile", "Profile"],
];

function DemoBalance() {
  const account = usePaperAccount();
  return <Button size="sm" variant="outline" asChild><NavLink to="/profile" aria-label="Demo balance">{demoCash(account.cash)} demo</NavLink></Button>;
}

export function Navbar() {
  const { address, signIn, connecting } = useAuth();
  const [open, setOpen] = useState(false);
  const { data: balance } = useQuery({ queryKey: queryKeys.balance, queryFn: getBalance, enabled: !simulatedPrices && !!address });

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <NavLink to="/" className="site-brand" onClick={() => setOpen(false)}>
          <span><AudioLines aria-hidden="true" /></span> PolyCast
        </NavLink>
        <nav id="site-navigation" aria-label="Primary navigation" className={open ? "site-nav is-open" : "site-nav"}>
          {links.map(([to, label]) => <NavLink key={to} to={to} onClick={() => setOpen(false)}>{label}</NavLink>)}
        </nav>
        <div className="site-actions">
          <ThemeToggle />
          {simulatedPrices ? <DemoBalance /> : address ? <Button size="sm" variant="outline" asChild><NavLink to="/profile" aria-label="Wallet profile"><Wallet />{balance === undefined ? "Wallet" : balanceToUsd(balance)}</NavLink></Button>
            : <Button size="sm" onClick={signIn} disabled={connecting}><Wallet />{connecting ? "Connecting…" : "Connect wallet"}</Button>}
          <button type="button" className="site-menu" aria-label={open ? "Close navigation" : "Open navigation"} aria-controls="site-navigation" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        </div>
      </div>
    </header>
  );
}
