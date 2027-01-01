// Book worker: writes the next section + sales copy, separately.
// Existing "Veettu Electrical Safety Guide" (₹199, WhatsApp order, UPI)
// is not overwritten; new sections/listings are drafts for approval.
// A sale counts only after UPI payment proof is recorded in the ledger.
"use strict";
async function run(ctx) {
  const price = ctx.config.bookPriceInr;
  const { text, providerUsed } = await ctx.draft(
    `Write the next short section of a Tamil home electrical safety guide
     (one topic: MCB/RCCB, earthing, switch spark, extension overload, or
     CCTV basics — pick one not generic). Simple Tamil, safety first,
     "call a qualified electrician" where risky. End with sales lines:
     price ₹${price}, order on WhatsApp ${ctx.config.whatsapp}, UPI payment.
     No income/health guarantee. DRAFT for owner approval.`);
  const file = ctx.store.writeDraft(ctx.stream.dir, `book-${ctx.today}.md`, text);
  const approval = ctx.store.requestApproval("book", "publish_or_sell_book_section",
    `Book section draft ready (₹${price}): ` + file, { file, priceInr: price });
  return { file, providerUsed, approvalId: approval.id,
    note: "Draft only. Publish/sale after approval; income only on verified UPI proof." };
}
module.exports = { run };
