import { Link, useParams } from "react-router-dom";
import { PriceChart } from "@/components/market-detail/PriceChart";
import { PaperTradeTicket } from "@/components/market-detail/PaperTradeTicket";
import { OrderbookView } from "@/components/market-detail/OrderbookView";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getMarketPricing } from "@/lib/orderbook";
import { localDemo } from "@/lib/demoMode";
import { getPaperDepth, paperAsksWithOrders, usePaperAccount } from "@/lib/paperAccount";
import { paperBook } from "@/lib/paperDepth";
import { formatEndDate, getMarketMeta } from "@/lib/marketMeta";
import { getDemoChart, simulatedPrices, usePublicMarketFeed } from "@/lib/usePublicMarketFeed";

export default function PublicMarketDetail() {
  const { marketId } = useParams();
  const account = usePaperAccount();
  const { data, sourceMarkets, demoTick, isPending, isError, refetch } = usePublicMarketFeed();
  const market = data?.find((item) => item.id === marketId);
  const price = market && getMarketPricing(market);
  const meta = market && getMarketMeta(market);
  const source = sourceMarkets?.find((item) => item.id === marketId);
  const demo = simulatedPrices && marketId?.startsWith("staging-") && !market?.resolution && price?.hasLiquidity;
  const depth = localDemo && market ? getPaperDepth(account, market.id) : null;
  const orders = account.limitSells?.filter((order) => order.marketId === marketId) ?? [];

  return (
    <div className={demo ? "page-container" : "page-container max-w-3xl"}>
      <Link className="mb-5 inline-flex text-sm font-medium text-signal-300" to="/markets">← Back to markets</Link>
      {isPending ? <div role="status" aria-label="Loading market"><Skeleton className="h-52" /></div>
        : market && price && meta ? (
          <div className={demo ? "trade-layout" : ""}>
            <div className="min-w-0 space-y-4">
              <section className="glass p-5 sm:p-6">
                <p className="text-sm text-mist-400">{meta.category.label}{meta.endDate && " · Closes " + formatEndDate(meta.endDate)}</p>
                <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">{market.title}</h1>
                <p className="mt-2 text-sm text-mist-300">{market.description}</p>
                {market.resolution ? <p className="mt-4 font-medium">Resolved {market.resolution}</p> : (
                  <div className="market-quotes mt-5 max-w-xs">
                    <span>Yes <b>{price.hasLiquidity ? price.yesPrice + "¢" : "—"}</b></span>
                    <span>No <b>{price.hasLiquidity ? price.noPrice + "¢" : "—"}</b></span>
                  </div>
                )}
                <p className="mt-4 text-sm text-mist-400">{market.totalQty.toLocaleString()} shares traded{demo ? " · Paper trading" : " · Read-only preview"}</p>
              </section>
              {demo && source && <section className="glass p-5" aria-labelledby="demo-price-chart">
                <h2 id="demo-price-chart" className="mb-3 font-semibold">Simulated price chart</h2>
                <PriceChart points={getDemoChart(source, demoTick)} currentYesPrice={price.yesPrice} />
              </section>}
              {!market.resolution && <section className="glass p-5">
                <h2 className="mb-4 font-semibold">Order book</h2>
                <OrderbookView showAll={Boolean(depth)} yesBook={depth ? paperAsksWithOrders(paperBook(depth, "Yes", price.yesPrice, "Buy"), orders, "Yes") : price.yesBook} noBook={depth ? paperAsksWithOrders(paperBook(depth, "No", price.noPrice, "Buy"), orders, "No") : price.noBook} />
                {depth && <div className="mt-5 border-t border-ink-700 pt-4">
                  <OrderbookView bids yesBook={paperBook(depth, "Yes", price.yesPrice, "Sell")} noBook={paperBook(depth, "No", price.noPrice, "Sell")} />
                </div>}
              </section>}
              <section className="glass p-5">
                <h2 className="font-semibold">Resolution criteria</h2>
                <p className="mt-2 text-sm text-mist-300">{market.resolutionDescription}</p>
              </section>
            </div>
            {demo && <aside className="lg:sticky lg:top-20 lg:self-start"><PaperTradeTicket key={market.id} marketId={market.id} title={market.title} yesPrice={price.yesPrice} noPrice={price.noPrice} /></aside>}
          </div>
        ) : (
          <div className="empty-state">
            <p>{isError ? "Unable to load this market." : "Market not found."}</p>
            {isError && <Button onClick={() => void refetch()} variant="outline">Try again</Button>}
          </div>
        )}
    </div>
  );
}
