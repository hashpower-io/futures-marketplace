/**
 * Limit prices this far from the reference need a confirm. The env default 60
 * means 160% of the reference on the high side and 40% on the low side.
 */
export function isFatFingerPrice(
  price: number,
  reference: number,
  highPricePercentage: number,
): boolean {
  if (!(reference > 0) || !Number.isFinite(price) || !Number.isFinite(highPricePercentage)) {
    return false;
  }
  const high = reference * (1 + highPricePercentage / 100);
  const low = reference * (1 - highPricePercentage / 100);
  return price > high || price < low;
}

export function fatFingerConfirmMessage(
  price: number,
  reference: number,
): string {
  const percentageOfMarket = ((price / reference) * 100).toFixed(1);
  const direction = price > reference ? "above" : "below";
  return (
    `Your price (${price.toFixed(2)} USDC) is ${percentageOfMarket}% of the market price (${reference.toFixed(2)} USDC).\n\n` +
    `This price is significantly ${direction} the current market rate. You may experience difficulty finding a counterparty or may face higher slippage.\n\n` +
    `Do you want to proceed?`
  );
}
