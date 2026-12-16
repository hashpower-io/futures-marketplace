import { useQuery } from "@tanstack/react-query";
import { SNAPSHOT_TICK_MS } from "./snapshot/config";
import { graphqlRequest } from "./graphql";
import { RecentTradesQuery } from "./queries/futures";
import { subgraphRetryOptions } from "./subgraphRetry";
import type { ContractMode } from "../../types/types";
import { PAYMENT_TOKEN_SCALE_NUM, QUANTITY_SCALE_NUM } from "../../lib/units";
import { isBackstopAddress } from "./useProtocolBackstop";

export const RECENT_TRADES_QK = "RecentTrades";

/// Page size for the public trades tab. Part of the query key. The last 50
/// fills on the venue, with no expiration filter.
export const RECENT_TRADES_DEFAULT_FIRST = 50;

// One normalized public trade for the order book "Trades" tab.
export type RecentTrade = {
  id: string;
  // Aggressor side derived from the signed on-chain `tradeQuantity`.
  side: "buy" | "sell";
  // Fill price in payment-token units (USDHL/USDC).
  price: number;
  // Absolute contract quantity.
  quantity: number;
  // Notional value of the fill (price * quantity), in payment-token units.
  size: number;
  transactionHash: `0x${string}`;
  // Unix timestamp in seconds.
  timestamp: number;
  // Non-market prints: a forced liquidation close, or the protocol backstop's
  // side of one (hand-off at the mark, or a later unwind fill).
  tag?: "liquidation" | "backstop";
};

/// The public tape. Fetched by this hook, not by the venue snapshot: the order
/// book tick must not wait on these rows. `TradesList` is the only caller and
/// it mounts only while the Trades tab is open, so the interval below runs
/// then and stops when the tab closes.
export const useRecentTrades = (
  contractMode: ContractMode = "futures",
  props?: {
    first?: number;
  },
) => {
  const first = props?.first ?? RECENT_TRADES_DEFAULT_FIRST;
  const subgraphUrl =
    contractMode === "perpetual"
      ? process.env.REACT_APP_SUBGRAPH_PERPS_URL
      : process.env.REACT_APP_SUBGRAPH_FUTURES_URL;

  const quantityScale = recentTradeQuantityScale(contractMode);

  return useQuery({
    queryKey: [RECENT_TRADES_QK, contractMode, first],
    queryFn: async () => {
      const response = await graphqlRequest<RecentTradesResponse>(
        RecentTradesQuery,
        { tradesFirst: first },
        subgraphUrl,
      );

      return mapRecentTrades(response.recentTrades, quantityScale);
    },
    ...subgraphRetryOptions,
    staleTime: SNAPSHOT_TICK_MS * 2,
    refetchInterval: SNAPSHOT_TICK_MS,
    refetchIntervalInBackground: false,
  });
};

/// Quantity scale for a venue's raw `tradeQuantity`: perps carry decimals,
/// futures contracts are whole units.
export const recentTradeQuantityScale = (contractMode: ContractMode): number =>
  contractMode === "perpetual" ? QUANTITY_SCALE_NUM : 1;

/// Normalizes the `recentTrades` selection. The tab is the only reader.
export const mapRecentTrades = (
  rows: RecentTradeRow[],
  quantityScale: number,
): RecentTrade[] =>
  rows.map((trade) => {
    const signedQuantity = Number(trade.tradeQuantity) / quantityScale;
    const quantity = Math.abs(signedQuantity);
    // Some rows carry a signed tradePrice; the fill price for display is
    // always positive, side is derived from the signed quantity instead.
    const price = Math.abs(Number(trade.tradePrice)) / PAYMENT_TOKEN_SCALE_NUM;
    const tag: RecentTrade["tag"] =
      trade.isBackstopAssignment || isBackstopAddress(trade.user?.id)
        ? "backstop"
        : trade.isLiquidation
          ? "liquidation"
          : undefined;
    return {
      id: trade.id,
      side: signedQuantity >= 0 ? "buy" : "sell",
      price,
      quantity,
      size: quantity * price,
      transactionHash: trade.transactionHash as `0x${string}`,
      timestamp: Number(trade.timestamp),
      ...(tag ? { tag } : {}),
    };
  });

export type RecentTradeRow = {
  id: string;
  tradePrice: string;
  tradeQuantity: string;
  timestamp: string;
  transactionHash: string;
  isLiquidation?: boolean;
  isBackstopAssignment?: boolean;
  user?: { id: string } | null;
};

type RecentTradesResponse = {
  recentTrades: RecentTradeRow[];
};
