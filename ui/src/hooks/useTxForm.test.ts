import { describe, expect, test } from "vitest";
import { type TxState, multistepTxSucceeded, receiptSucceeded } from "./useTxForm";

const step = (state: TxState["state"]): TxState => ({ state });

describe("receiptSucceeded", () => {
  test("only a successful receipt lets the runner continue", () => {
    expect(receiptSucceeded("success")).toBe(true);
    expect(receiptSucceeded("reverted")).toBe(false);
  });
});

describe("multistepTxSucceeded", () => {
  test("a confirmed last step is success when nothing failed", () => {
    expect(multistepTxSucceeded({ 0: step("confirmed"), 1: step("confirmed") }, 2)).toBe(true);
  });

  test("a skipped last step is success when nothing failed", () => {
    expect(multistepTxSucceeded({ 0: step("confirmed"), 1: step("skipped") }, 2)).toBe(true);
  });

  test("a later success does not hide an earlier revert", () => {
    expect(multistepTxSucceeded({ 0: step("failed"), 1: step("confirmed"), 2: step("confirmed") }, 3)).toBe(
      false,
    );
  });

  test("a failed last step is not success", () => {
    expect(multistepTxSucceeded({ 0: step("confirmed"), 1: step("failed") }, 2)).toBe(false);
  });

  test("an unfinished flow is not success", () => {
    expect(multistepTxSucceeded({ 0: step("confirmed"), 1: step("pending") }, 2)).toBe(false);
    expect(multistepTxSucceeded({}, 0)).toBe(false);
  });
});
