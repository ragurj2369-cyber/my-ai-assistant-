// Content-sale worker: one original article/listing draft per run,
// kept separate from book/picture/freelancing. No account is created
// and nothing is listed until owner approves platform + price + terms.
"use strict";
async function run(ctx) {
  const { text, providerUsed } = await ctx.draft(
    `Write one original, sellable Tamil content piece (blog article or
     product/service description) about home electrical/plumbing/CCTV
     care in Chennai. Include: title, body, 5 tags, suggested listing
     price in ₹ digits with one-line reason. Original only, no copied
     text, no fake claims. DRAFT for owner approval before listing.`);
  const file = ctx.store.writeDraft(ctx.stream.dir, `content-${ctx.today}.md`, text);
  const approval = ctx.store.requestApproval("content", "list_content_for_sale",
    "Content draft ready: " + file, { file });
  return { file, providerUsed, approvalId: approval.id,
    note: "Draft only. Platform/price/terms need owner approval before listing." };
}
module.exports = { run };
