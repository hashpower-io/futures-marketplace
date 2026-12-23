/** A mined Claim is done only when the chain reports success. */
export function requireSuccessfulSettleReceipt(receipt: { status: "success" | "reverted" }): void {
  if (receipt.status !== "success") {
    throw new Error("Transaction reverted");
  }
}
