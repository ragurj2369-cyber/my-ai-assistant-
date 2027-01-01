// Freelancing worker (Fiverr etc.).
// Honest limit: Fiverr has no seller API for auto-bidding/messaging, and
// automating the website risks the account. So this worker prepares gig
// copy + proposal drafts 24/7; a human approves and submits. Account
// creation, ID/tax verification and payout setup are the owner's steps.
"use strict";
async function run(ctx) {
  const { text, providerUsed } = await ctx.draft(
    `Draft ONE freelancing asset for today (rotate: gig title+packages,
     proposal template, FAQ, or portfolio description) for: Tamil
     electrical/educational YouTube Shorts editing + Tamil content writing.
     Packages in USD like comparable Tamil gigs ($5 Short / $20 / $50),
     delivery days, revisions, what buyer must send. No fake reviews,
     no income promise. Mark clearly: DRAFT - owner must approve before
     posting on Fiverr.`);
  const file = ctx.store.writeDraft(ctx.stream.dir,
    `freelancing-${ctx.today}.md`, text);
  const approval = ctx.store.requestApproval("freelancing", "post_gig_or_proposal",
    "Freelancing draft ready: " + file, { file });
  return { file, providerUsed, approvalId: approval.id,
    note: "Draft only. No bid/message sent; Fiverr submission needs owner approval + login." };
}
module.exports = { run };
