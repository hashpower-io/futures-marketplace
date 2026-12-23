import { createConversation } from "@grammyjs/conversations";
import { type Db } from "../db/connection.ts";

/**
 * Wallet binding is closed. The bot never shipped in the product UI, and an
 * unsigned address would let anyone claim someone else's alerts.
 */
export const collectWalletAddress = (_db: Db) =>
  createConversation(
    async function collectWalletAddress(_conversation, ctx) {
      await ctx.reply("Wallet alerts are not available.");
    },
    { id: "collectWalletAddress" },
  );
