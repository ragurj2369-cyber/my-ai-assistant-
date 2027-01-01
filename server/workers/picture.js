// Picture-sale worker: creates an ORIGINAL SVG poster (code-drawn, no
// copied photo) + listing metadata draft, separately. If an image API
// key is added later, swap makeSvg() for that call — approval gate stays.
// Nothing is listed/sold until owner approves platform + price + terms.
"use strict";
const esc = s => String(s).replace(/[<>&"]/g, c =>
  ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));

function makeSvg(title, line) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350">
<rect width="1080" height="1350" fill="#0b3d5c"/>
<circle cx="540" cy="430" r="210" fill="#f7b731"/>
<path d="M570 250 L450 470 L540 470 L500 640 L660 400 L565 400 Z" fill="#0b3d5c"/>
<text x="540" y="820" font-family="sans-serif" font-size="72" font-weight="bold"
 fill="#ffffff" text-anchor="middle">${esc(title)}</text>
<text x="540" y="920" font-family="sans-serif" font-size="44"
 fill="#d7ecf7" text-anchor="middle">${esc(line)}</text>
<text x="540" y="1180" font-family="sans-serif" font-size="40"
 fill="#f7b731" text-anchor="middle">Taj Electrical • Thoraipakkam</text>
</svg>\n`;
}

async function run(ctx) {
  const { text, providerUsed } = await ctx.draft(
    `Give picture-sale metadata for one original electrical-safety poster:
     title (max 5 words), one Tamil tagline, description, 8 tags, suggested
     price in ₹ digits. Original concept only, no brand logos, no copied
     artwork. DRAFT for owner approval.`);
  const svg = ctx.store.writeDraft(ctx.stream.dir, `picture-${ctx.today}.svg`,
    makeSvg("Electrical Safety", "Veetla safety first"));
  const meta = ctx.store.writeDraft(ctx.stream.dir, `picture-${ctx.today}.md`, text);
  const approval = ctx.store.requestApproval("picture", "list_picture_for_sale",
    "Picture + metadata draft ready: " + svg, { file: svg, meta });
  return { file: svg, meta, providerUsed, approvalId: approval.id,
    note: "Original SVG draft only. Listing/sale after owner approval." };
}
module.exports = { run, makeSvg };
