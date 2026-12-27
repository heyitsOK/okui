import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1180, height: 800 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const base = process.env.OKUI_ORIGIN || "http://localhost:8793";
  await p.goto(base + "/okui");
  p.setDefaultTimeout(4000);
  await p.waitForSelector("canvas[data-ready]");
  await p.screenshot({ path: "/tmp/okui-gallery.png" });
  const beam = p.locator("canvas").first();
  const start = await beam.getAttribute("style");
  await p
    .locator(".sample")
    .first()
    .hover({ position: { x: 32, y: 145 } });
  await p.waitForFunction(
    (before) =>
      document.querySelector("canvas").getAttribute("style") !== before,
    start,
  );
  await p.getByLabel("Search components").fill("graphite");
  assert.equal(await p.locator("article").count(), 1);
  await p.locator("article a").click();
  await p.waitForSelector("canvas[data-ready]");
  await p.getByText("Ice", { exact: true }).click();
  await p.getByText("Copy code", { exact: true }).click();
  const clipboard = () => p.evaluate(() => navigator.clipboard.readText());
  assert.match(await clipboard(), /#46aaff/);
  await p.goto(base + "/okui/spotlight-button");
  await p.getByLabel("Button text").fill("Hello <world>");
  await p.getByText("Share", { exact: true }).click();
  await p.goto(await clipboard());
  await p.getByText("Hello <world>", { exact: true }).hover();
  await p.screenshot({ path: "/tmp/okui-detail.png" });
  await p.getByText("Copy for AI", { exact: true }).click();
  assert.match(await clipboard(), /export function SpotlightButton/);
  await p
    .context()
    .route("https://claude.ai/**", (r) =>
      r.fulfill({ body: "Mock Claude destination" }),
    );
  await p.locator("summary").click();
  const popup = p.waitForEvent("popup");
  await p.getByText("Copy & open Claude").click();
  const tab = await popup;
  await tab.waitForURL("https://claude.ai/new");
  await tab.close();
  await p.bringToFront();
  await p.getByText("Code", { exact: true }).click();
  await p.getByText("Preview", { exact: true }).click();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "/tmp/okui-mobile.png", fullPage: true });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.getByTitle("Collapse").click();
  await p.getByTitle("Fullscreen").click();
  await p.keyboard.press("Escape");
  assert.deepEqual(errors, []);
  console.log("Playground checks passed");
} finally {
  await browser.close();
}
