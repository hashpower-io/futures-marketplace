import { redactForConsole } from "./redactSecrets";

const METHODS = ["log", "debug", "info", "warn", "error", "trace", "dir"] as const;
const INSTALLED = Symbol.for("hpdx.consoleRedaction");

type ConsoleWithFlag = Console & { [INSTALLED]?: boolean };

/**
 * Scrub Alchemy keys out of anything the app or a library prints.
 *
 * Installed once, from the entrypoint, before other modules log. Browser-native
 * lines (a CORS failure Firefox prints itself, the Network panel) do not pass
 * through `console` and are unaffected.
 */
export function installConsoleRedaction(): void {
  const target = console as ConsoleWithFlag;
  if (target[INSTALLED]) return;

  for (const method of METHODS) {
    const original = target[method].bind(console);
    target[method] = ((...args: unknown[]) => {
      original(...args.map((arg) => redactForConsole(arg)));
    }) as (typeof console)[typeof method];
  }

  target[INSTALLED] = true;
}

installConsoleRedaction();
