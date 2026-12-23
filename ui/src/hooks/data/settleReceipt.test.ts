import { describe, expect, test } from "vitest";
import { requireSuccessfulSettleReceipt } from "./settleReceipt";

describe("requireSuccessfulSettleReceipt", () => {
  test("lets a successful Claim receipt continue to the refresh", () => {
    expect(() => requireSuccessfulSettleReceipt({ status: "success" })).not.toThrow();
  });

  test("stops Claim when the mined receipt reverted", () => {
    expect(() => requireSuccessfulSettleReceipt({ status: "reverted" })).toThrow("Transaction reverted");
  });
});
