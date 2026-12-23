import { type ConversationFlavor, conversations } from "@grammyjs/conversations";
import { Bot, type Context } from "grammy";
import { collectWalletAddress } from "./conversations.ts";
import { type Db } from "../db/connection.ts";

export function createBot(db: Db, botToken: string) {
  const bot = new Bot<ConversationFlavor<Context>>(botToken);

  bot.use(conversations());
  bot.use(collectWalletAddress(db));

  bot.command("start", async (ctx) => {
    await ctx.reply("Wallet alerts are not available.");
  });

  return bot;
}
