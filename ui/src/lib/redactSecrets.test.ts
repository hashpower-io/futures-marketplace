import { describe, expect, test } from "vitest";
import { redactForConsole, redactSecrets } from "./redactSecrets";

const KEY = "alcht_demoKey123";
const URL = `https://base-mainnet.g.alchemy.com/v2/${KEY}`;

describe("redactSecrets", () => {
  test("replaces the path key and keeps the host", () => {
    expect(redactSecrets(`HTTP request failed.\n\nURL: ${URL}\n`)).toBe(
      "HTTP request failed.\n\nURL: https://base-mainnet.g.alchemy.com/v2/…\n",
    );
  });

  test("covers websocket URLs and more than one occurrence", () => {
    const wss = `wss://base-sepolia.g.alchemy.com/v2/${KEY}`;
    expect(redactSecrets(`${URL} ${wss}`)).toBe(
      "https://base-mainnet.g.alchemy.com/v2/… wss://base-sepolia.g.alchemy.com/v2/…",
    );
  });

  test("leaves a query string in place and other hosts alone", () => {
    expect(redactSecrets(`${URL}?x=1`)).toBe("https://base-mainnet.g.alchemy.com/v2/…?x=1");
    expect(redactSecrets("https://api.goldsky.com/api/public/project/subgraphs/x")).toBe(
      "https://api.goldsky.com/api/public/project/subgraphs/x",
    );
  });
});

describe("redactForConsole", () => {
  test("scrubs an error's message, stack, and url without mutating it", () => {
    const error = new Error(`HTTP request failed.\n\nURL: ${URL}`);
    (error as Error & { url: string }).url = URL;
    error.stack = `Error: ${URL}\n    at read`;

    const printed = redactForConsole(error) as { message: string; url: string; stack: string };

    expect(printed.message).not.toContain(KEY);
    expect(printed.url).toBe("https://base-mainnet.g.alchemy.com/v2/…");
    expect(printed.stack).not.toContain(KEY);
    expect(error.message).toContain(KEY);
    expect((error as Error & { url: string }).url).toBe(URL);
  });

  test("scrubs a nested cause and a plain object", () => {
    const cause = new Error(URL);
    const error = new Error("read failed", { cause });
    expect(JSON.stringify(redactForConsole(error))).not.toContain(KEY);
    expect(redactForConsole({ url: URL })).toEqual({
      url: "https://base-mainnet.g.alchemy.com/v2/…",
    });
  });
});
