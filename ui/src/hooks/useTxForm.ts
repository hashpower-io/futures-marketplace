import { useRef, useState } from "react";
import type { TransactionReceipt } from "viem";
import { usePublicClient } from "wagmi";

export type TransactionStep = {
  label: string;
  action: (txState: Record<number, TxState>) => Promise<ActionResult>;
  postConfirmation?: (receipt: TransactionReceipt) => Promise<void>;
};

/// `state` is an opaque hand-off between steps: a step stores whatever it needs
/// and a later step casts it back to the shape it expects.
export type ActionResult =
  /// A transaction was sent; the runner waits for its receipt.
  | { isSkipped: false; isOffChain?: false; txhash: `0x${string}`; state?: unknown }
  /**
   * The step finished its work off-chain and has no receipt to wait for — an
   * EIP-2612 permit signature, say. Spelled out rather than inferred from a
   * missing `txhash`, so that a step which meant to send a transaction but
   * came back empty-handed cannot be reported to the user as a success.
   */
  | { isSkipped: false; isOffChain: true; txhash?: undefined; state?: unknown }
  /// There was nothing to do — e.g. the ERC20 allowance already covered it.
  | { isSkipped: true; state?: unknown };

export type TxState = {
  state: "pending" | "sending" | "sent" | "confirmed" | "failed" | "skipped";
  error?: Error;
  txhash?: `0x${string}`;
  /**
   * Block the step's tx was mined in (once confirmed). Later steps can pin
   * their reads/simulations to this block instead of `latest` to avoid
   * racing RPC read-after-write lag right after a dependency (e.g. an
   * ERC20 approve) confirms — see `retryUntilBlockAvailable`.
   */
  blockNumber?: bigint;
  /// See `ActionResult.state`.
  customState?: unknown;
};

/** A mined receipt completes the step only when the chain reports success. */
export function receiptSucceeded(status: TransactionReceipt["status"]): boolean {
  return status === "success";
}

/**
 * The flow succeeded only when the last step finished and no earlier step failed.
 * A reverted first step used to leave `isSuccess` true if a later step still landed.
 */
export function multistepTxSucceeded(txState: Record<number, TxState>, stepCount: number): boolean {
  if (stepCount <= 0) return false;
  if (Object.values(txState).some((step) => step.state === "failed")) return false;
  const last = txState[stepCount - 1];
  return last?.state === "confirmed" || last?.state === "skipped";
}

export function useMultistepTx(props: { steps: TransactionStep[] }) {
  const wc = usePublicClient();

  const [txState, setTxState] = useState(() => {
    return props.steps.reduce<Record<number, TxState>>((acc, _, index) => {
      acc[index] = { state: "pending", txhash: undefined };
      return acc;
    }, {});
  });

  // Ref that always holds the latest state — step actions read from this
  // instead of the React state closure, which may be stale.
  const stateRef = useRef(txState);

  const updateStep = (txNumber: number, update: Partial<TxState>) => {
    stateRef.current = {
      ...stateRef.current,
      [txNumber]: { ...stateRef.current[txNumber], ...update },
    };
    setTxState({ ...stateRef.current });
  };

  // error on any step makes the whole transaction fail
  const isError = Object.values(txState).some((state) => state.state === "failed");
  const isSuccess = multistepTxSucceeded(txState, props.steps.length);
  const isPending = !isSuccess && !isError;

  // Lifted out of MultipleTransactionProgress so the toggle survives step
  // remounts (changing steps still remounts via `key={step}`).
  const [showError, setShowError] = useState(false);
  const toggleShowError = () => setShowError((v) => !v);

  const executeNextTransaction = async (txNumber: number) => {
    try {
      const actionPromise = props.steps[txNumber].action(stateRef.current);
      updateStep(txNumber, { state: "sending" });

      const actionResult = await actionPromise;

      updateStep(txNumber, {
        state: "sent",
        txhash: actionResult.isSkipped ? undefined : actionResult.txhash,
        customState: actionResult.state,
      });

      try {
        if (actionResult.isSkipped) {
          updateStep(txNumber, { state: "skipped" });
        } else if (actionResult.isOffChain) {
          updateStep(txNumber, { state: "confirmed" });
        } else {
          if (!wc) throw new Error("No public client available to await the transaction receipt");
          const receipt = await wc.waitForTransactionReceipt({
            hash: actionResult.txhash,
          });
          // viem resolves a mined revert instead of throwing. Stop here so a
          // later Internal Transfer step cannot spend wallet USDC after a
          // failed withdraw, and so postConfirmation does not treat the revert
          // as a fill.
          if (!receiptSucceeded(receipt.status)) {
            updateStep(txNumber, {
              state: "failed",
              error: new Error("Transaction reverted"),
              txhash: actionResult.txhash,
              blockNumber: receipt.blockNumber,
            });
            return false;
          }
          updateStep(txNumber, {
            state: "confirmed",
            txhash: actionResult.txhash,
            blockNumber: receipt.blockNumber,
          });
          if (props.steps[txNumber].postConfirmation) {
            await props.steps[txNumber].postConfirmation(receipt);
          }
        }
        return true;
      } catch (error) {
        console.error(error);
        updateStep(txNumber, { state: "failed", error: error as Error });
        return false;
      }
    } catch (error) {
      console.error(error);
      updateStep(txNumber, { state: "failed", error: error as Error });
      return false;
    }
  };

  return {
    txState,
    executeNextTransaction,
    isSuccess,
    isError,
    isPending,
    showError,
    toggleShowError,
  };
}
