/**
 * Alchemy authenticates with the key in the URL path (`/v2/<key>`). viem copies
 * that URL into `HttpRequestError`, and logging the error prints the key.
 * The host stays so a failure is still identifiable.
 */
const ALCHEMY_KEY =
  /((?:https?|wss?):\/\/[a-z0-9-]+\.g\.alchemy\.com\/v2\/)[^\s/?#"'\\]+/gi;

export function redactSecrets(value: string): string {
  return value.replace(ALCHEMY_KEY, "$1…");
}

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * A copy safe to hand to `console.*`.
 *
 * Strings are scrubbed. Errors become plain objects so DevTools cannot expand
 * the live `url` property. The original is left untouched.
 */
export function redactForConsole(value: unknown, seen: WeakSet<object> = new WeakSet()): unknown {
  if (typeof value === "string") return redactSecrets(value);
  if (value == null || typeof value !== "object") return value;
  if (seen.has(value)) return "[Circular]";
  seen.add(value);

  if (value instanceof Error) return redactError(value, seen);
  if (Array.isArray(value)) return value.map((item) => redactForConsole(item, seen));
  if (!isPlainObject(value)) return value;

  const copy: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) {
    copy[key] = redactForConsole(nested, seen);
  }
  return copy;
}

function redactError(error: Error, seen: WeakSet<object>): Record<string, unknown> {
  const copy: Record<string, unknown> = {
    name: error.name,
    message: redactSecrets(error.message),
  };
  if (error.stack) copy.stack = redactSecrets(error.stack);
  if (error.cause !== undefined) copy.cause = redactForConsole(error.cause, seen);
  for (const key of Object.keys(error)) {
    copy[key] = redactForConsole((error as unknown as Record<string, unknown>)[key], seen);
  }
  return copy;
}
