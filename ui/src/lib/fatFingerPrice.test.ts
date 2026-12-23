import { describe, expect, test } from "vitest";
import { fatFingerConfirmMessage, isFatFingerPrice } from "./fatFingerPrice";

describe("isFatFingerPrice", () => {
  test("leaves a price near the reference alone", () => {
    expect(isFatFingerPrice(22.01, 21.84, 60)).toBe(false);
    expect(isFatFingerPrice(30, 21.84, 60)).toBe(false);
  });

  test("flags a limit more than 60% above the reference", () => {
    expect(isFatFingerPrice(35.22, 21.84, 60)).toBe(true);
  });

  test("flags a limit more than 60% below the reference", () => {
    expect(isFatFingerPrice(8.5, 21.84, 60)).toBe(true);
  });

  test("does not warn when the reference is missing", () => {
    expect(isFatFingerPrice(40, 0, 60)).toBe(false);
  });
});

describe("fatFingerConfirmMessage", () => {
  test("says above or below to match the side of the reference", () => {
    expect(fatFingerConfirmMessage(40, 20)).toContain("significantly above");
    expect(fatFingerConfirmMessage(5, 20)).toContain("significantly below");
  });
});
