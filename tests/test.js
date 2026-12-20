// Run: node tests/test.js   (uses the pre-installed Playwright Chromium)
const { chromium } = require("playwright");
const path = require("path");
const URL = "file://" + path.resolve(__dirname, "../index.html");
let fails = 0;
const ok = (c, msg) => { if (c) console.log("  ok  " + msg); else { fails++; console.log("  FAIL " + msg); } };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(URL);

  const ROLES = ["Glass Cannon", "DPS", "Skills", "Healer", "Tank", "Team Support"];

  console.log("Saved ticks keep working");
  const ids = await page.evaluate(() => BUILDS.filter(b => !b.auto).map(b => b.id));
  ok(ids.length === 40, "all 40 original builds still there (" + ids.length + ")");
  ok(ids.includes("striker-st-elmos-glass-cannon") && ids.includes("healer-future-initiative-balanced"), "original build ids unchanged");

  console.log("Top 10 per role");
  for (const r of ROLES) {
    const t = await page.evaluate(r => top10(r).map(b => ({ id: b.id, role: b.role })), r);
    ok(t.length === 10, `${r}: 10 builds (${t.length})`);
    ok(new Set(t.map(x => x.id)).size === t.length, `${r}: no repeats`);
    ok(t.every(x => x.role === r), `${r}: all are ${r}`);
  }
  // in the page
  for (const r of ROLES) {
    await page.click(`button.role:text-is("${r}")`);
    const n = await page.locator(".card").count();
    const ranks = await page.locator(".card .rank").allTextContents();
    ok(n === 10 && ranks.join(",") === "#1,#2,#3,#4,#5,#6,#7,#8,#9,#10", `${r} tab shows ranked 1–10`);
  }

  console.log("Build around an item: one build per role");
  const items = await page.evaluate(() => ITEMS.map(i => i.name));
  ok(items.length > 150, "item list has weapons and gear (" + items.length + ")");
  const bad = await page.evaluate(ROLES => {
    const out = [];
    const order = ["mask", "backpack", "chest", "gloves", "holster", "kneepads"];
    for (const it of ITEMS) {
      let bs;
      try { bs = itemBuilds(it.name); } catch (e) { out.push(it.name + ": throws " + e.message); continue; }
      if (bs.length !== 6) { out.push(it.name + ": " + bs.length + " builds"); continue; }
      bs.forEach((b, i) => {
        const where = it.name + " / " + b.role;
        if (b.role !== ROLES[i]) out.push(where + ": wrong role order");
        const slots = b.gear.map(g => g.slot).sort().join();
        if (slots !== [...order].sort().join()) out.push(where + ": gear slots " + slots);
        if (b.weapons.length !== 3) out.push(where + ": weapons " + b.weapons.length);
        if (b.skills.length !== 2) out.push(where + ": skills " + b.skills.length);
        if (!b.spec) out.push(where + ": no spec");
        const has = b.weapons.some(w => w.name === it.name) || b.gear.some(g => g.item === it.name || g.brand === it.name);
        if (!has) out.push(where + ": item not used");
        const txt = JSON.stringify(b);
        if (/undefined|null|NaN/.test(txt)) out.push(where + ": has undefined/null");
        b.gear.forEach(g => { if (!g.core) out.push(where + ": " + g.slot + " no core"); });
        if (new Set(b.weapons.map(w => w.name)).size !== 3) out.push(where + ": repeated weapon");
      });
    }
    return out;
  }, ROLES);
  ok(bad.length === 0, "every item makes 6 good builds" + (bad.length ? "\n      " + bad.slice(0, 12).join("\n      ") : ""));

  const roleSense = await page.evaluate(() => {
    const cc = b => b.gear.map(g => CORE_COLOR(g.core));
    const bs = itemBuilds("Striker's Battlegear"), n = (b, c) => cc(b).filter(x => x === c).length;
    const by = Object.fromEntries(bs.map(b => [b.role, b]));
    return { gc: n(by["Glass Cannon"], "red"), tank: n(by["Tank"], "blue"), skills: n(by["Skills"], "yellow"), heal: n(by["Healer"], "yellow"),
      healSkill: by["Healer"].skills.some(s => /heal|repair|restor|fixer|mender|reinforcer/i.test(s.variant + s.name)) };
  });
  ok(roleSense.gc === 6, "Glass Cannon = 6 red cores");
  ok(roleSense.tank >= 4, "Tank = 4+ blue cores");
  ok(roleSense.skills >= 5 && roleSense.heal >= 5, "Skills/Healer = mostly yellow cores");
  ok(roleSense.healSkill, "Healer gets a healing skill");

  console.log("Using it in the page");
  await page.goto(URL);
  await page.fill("#itembox", "Coyote's Mask");
  await page.click("#itemgo");
  await page.waitForTimeout(150);
  ok(await page.locator(".card").count() === 6, "6 builds shown for Coyote's Mask");
  await page.locator(".card").nth(4).click();
  await page.waitForTimeout(150);
  ok(await page.locator(".tile").count() === 12, "build page shows 3 weapons + 6 gear + 2 skills + spec");
  ok(await page.locator(".tile .item", { hasText: "Coyote's Mask" }).count() === 1, "Coyote's Mask is in the build");
  await page.locator(".tile").nth(3).click();
  ok(await page.locator("#pop.open").count() === 1, "tapping a tile opens the pop-up");
  await page.click("#pop button:text-is('I\\'ve got this ✓')");
  ok(await page.locator(".tile.got").count() === 1, "tick works on an auto build");
  await page.click(".back");
  await page.waitForTimeout(150);
  ok(await page.locator(".card").count() === 6, "back goes to the item's builds");
  await page.reload();
  ok(await page.locator(".card").count() === 6, "item page survives a reload");

  ok(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.slice(0, 3).join(" | ") : ""));
  await browser.close();
  console.log(fails ? `\n${fails} FAILED` : "\nAll passed");
  process.exit(fails ? 1 : 0);
})();
