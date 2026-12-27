import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const base = process.env.OKUI_ORIGIN || "http://localhost:8793";
const errors = [];
function monitor(p) {
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(5000);
}
try {
  const p = await browser.newPage({
    viewport: { width: 1280, height: 850 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  monitor(p);
  const action = (name, role = "button") =>
    p.getByRole(role, { name, exact: true });
  const pick = async (label, choice) => {
    await action(label, "combobox").click();
    await action(choice, "option").click();
    // Toolkit keeps the exiting Radix menu mounted until its animation ends.
    await p.locator(".ok-menu").waitFor({ state: "detached" });
  };
  const clipboard = () => p.evaluate(() => navigator.clipboard.readText());
  await p.goto(base + "/okui");
  const embedded = await p.locator("[data-toolkit]").count();
  const tile = p.locator(".ok-card").first();
  await tile.locator("canvas[data-ready]").waitFor();
  const beam = tile.locator("canvas").first();
  const start = await beam.getAttribute("style");
  await tile.locator(".cover").hover({ position: { x: 32, y: 145 } });
  await p.waitForFunction(
    (before) =>
      document.querySelector(".ok-card canvas").getAttribute("style") !==
      before,
    start,
  );
  await pick("Component category", "Buttons");
  assert.equal(await p.locator(".ok-card").count(), 1);
  await pick("Component category", "All categories");
  if (embedded) {
    await action("Collapse sidebar").click();
    await p.keyboard.press("Control+k");
    const search = action("Search components", "combobox");
    await search.fill("Nothing matches this");
    assert.equal(
      await p.locator("#matchStatus").textContent(),
      "No matching components",
    );
    await search.fill("graphite");
    await p.keyboard.press("Enter");
    await p.waitForURL(base + "/okui/graphite");
    await action("Expand sidebar").click();
  } else {
    await p.getByLabel("Search components").fill("graphite");
    await tile.getByRole("link").click();
  }
  await p.locator(".ok-stage canvas[data-ready]").waitFor();
  await pick("Preset", "Ice");
  await action("Copy usage").click();
  assert.match(await clipboard(), /#46aaff/);
  await p.getByRole("button", { name: /^Spotlight color/ }).click();
  await p.getByLabel("Hex", { exact: true }).fill("bada55");
  await p.keyboard.press("Escape");
  await action("Usage", "tab").click();
  assert.match(await p.locator(".ok-usage pre").innerText(), /#bada55/i);
  await p.keyboard.press("ArrowLeft");
  await action("Cursor tracking", "switch").click();
  await action("Reset settings").click();
  assert.equal(
    await action("Cursor tracking", "switch").getAttribute("aria-checked"),
    "true",
  );
  const panel = p.locator(".ok-panel");
  const before = await panel.boundingBox();
  await p.mouse.move(before.x + 55, before.y + 23);
  await p.mouse.down();
  await p.mouse.move(before.x - 145, before.y + 23, { steps: 6 });
  await p.mouse.up();
  assert(Math.abs((await panel.boundingBox()).x - before.x + 200) < 2);
  await action("Collapse").click();
  await action("Fullscreen").click();
  await p.locator(".ok-fullscreen").waitFor();
  assert.equal(
    await action("Customize").getAttribute("aria-expanded"),
    "false",
  );
  await action("Customize").click();
  await pick("Preset", "Amber");
  await p.keyboard.press("Escape");
  await p.locator(".ok-fullscreen").waitFor({ state: "detached" });
  assert.match(await p.locator(".ok-swatch").innerText(), /#FF922E/);
  await p.goto(base + "/okui/spotlight-button");
  await p.getByLabel("Button text").fill("Hello <world>");
  await pick("Size", "Large");
  await pick("Tracking", "Both axes");
  await action("Copy share link").click();
  await p.goto(await clipboard());
  await action("Hello <world>").hover();
  await action("Copy for AI").click();
  const prompt = await clipboard();
  assert.match(prompt, /export function SpotlightButton/);
  assert.match(prompt, /Hello <world>/);
  assert.match(prompt, /tracking="both"/);
  await p
    .context()
    .route("https://claude.ai/**", (r) =>
      r.fulfill({ body: "Mock Claude destination" }),
    );
  await action("Copy and open in an assistant").click();
  const popup = p.waitForEvent("popup", { timeout: 9000 });
  await action("Copy & open Claude", "menuitem").click();
  const tab = await popup;
  await tab.waitForURL("https://claude.ai/new");
  await tab.close();
  await p.bringToFront();
  await pick("Package manager", "pnpm");
  await action("Copy install command").click();
  assert.equal(
    await clipboard(),
    "pnpm dlx shadcn@latest add " + base + "/r/spotlight-button.json",
  );
  await action("Manual", "tab").click();
  await p.locator(".ok-doc .ok-token").first().waitFor();
  await action("Copy spotlight-button.tsx").click();
  assert.match(await clipboard(), /export function SpotlightButton/);
  if (embedded) {
    await p.locator('#nav [data-category="Skills"]').click();
    await p.locator("#heading-text").getByText("Skills").waitFor();
    await p.keyboard.press("Control+k");
    await p.locator("#search").fill("spotlight button");
    await p.keyboard.press("Enter");
    await p.waitForURL(base + "/okui/spotlight-button");
  }
  await p.goto(base + "/okui/dither");
  await p.emulateMedia({ reducedMotion: "reduce" });
  const graphic = p.locator(".ok-stage canvas");
  const pixels = () => graphic.evaluate((canvas) => canvas.toDataURL());
  async function recordDrawing(drawings) {
    await p.waitForFunction(
      (previous) => {
        const canvas = document.querySelector(".ok-stage canvas");
        return (
          canvas &&
          canvas
            .getContext("2d")
            .getImageData(0, 0, canvas.width, canvas.height)
            .data.some((v) => v) &&
          !previous.includes(canvas.toDataURL())
        );
      },
      [...drawings],
    );
    drawings.add(await pixels());
  }
  const drawings = new Set();
  for (const scene of ["Peak", "Ridges", "Helix", "Wave"]) {
    if (scene !== "Peak") await pick("Example", scene);
    await recordDrawing(drawings);
    if (scene === "Peak") {
      await p.getByRole("slider", { name: "Progress" }).press("End");
      assert.notEqual(await pixels(), [...drawings][0]);
      await action("Reset settings").click();
    }
  }
  assert.equal(drawings.size, 4);
  async function waitForFrames() {
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
        ),
    );
  }
  const still = await pixels();
  await waitForFrames();
  assert.equal(await pixels(), still);
  assert.equal(await p.getByRole("slider", { name: "Progress" }).count(), 0);
  await pick("Surface", "Light");
  await action("Copy usage").click();
  assert.match(await clipboard(), /scene="wave"[\s\S]*surface="light"/);
  await action("Copy share link").click();
  await p.goto(await clipboard());
  await action("Copy for AI").click();
  assert.match(await clipboard(), /wave example[\s\S]*export function Dither/);
  await p.goto(base + "/okui/binary");
  const binaryFrames = new Set();
  for (const scene of ["Helix", "Drift", "Inward", "Warning"]) {
    if (scene !== "Helix") await pick("Example", scene);
    await recordDrawing(binaryFrames);
    assert.equal(
      await action("Surge", "switch").count(),
      Number(scene === "Inward"),
    );
    assert.equal(
      await action("Top fade", "slider").count(),
      Number(scene === "Drift"),
    );
  }
  const originalWarning = await pixels();
  await action("Accent #D2303A").click();
  await p.getByLabel("Hex", { exact: true }).fill("00bf82");
  await p.keyboard.press("Escape");
  await waitForFrames();
  assert.notEqual(await pixels(), originalWarning);
  await pick("Glyphs", "Digits");
  await pick("Surface", "Light");
  await action("Copy usage").click();
  assert.match(
    await clipboard(),
    /<Binary[\s\S]*scene="warning"[\s\S]*accent="#00bf82"[\s\S]*surface="light"[\s\S]*glyphs="digits"/,
  );
  await action("Copy share link").click();
  await p.goto(await clipboard());
  await action("Copy for AI").click();
  assert.match(
    await clipboard(),
    /warning example[\s\S]*export function Binary/,
  );
  await action("Accent #00BF82").waitFor();
  const paused = await pixels();
  await waitForFrames();
  assert.equal(await pixels(), paused);
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.waitForFunction(
    (previous) =>
      document.querySelector(".ok-stage canvas").toDataURL() !== previous,
    paused,
  );
  console.log("Desktop playground checks passed");
  const touch = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  monitor(touch);
  for (const width of [320, 390, 768, 1024]) {
    await touch.setViewportSize({ width, height: 844 });
    for (const page of [
      "",
      "/graphite",
      "/dither",
      "/binary?scene=drift",
      "/spotlight-button?children=" +
        encodeURIComponent("InternationaleÜberweisungseinstellungenVerwalten") +
        "&size=large",
    ]) {
      await touch.goto(base + "/okui" + page);
      await touch.locator(".ok-head").waitFor();
      if (page) {
        const settings = touch.getByRole("button", {
          name: "Customize",
          exact: true,
        });
        if ((await settings.getAttribute("aria-expanded")) === "false")
          await settings.tap();
        await touch.locator(".ok-panel").waitFor();
        await touch
          .locator(".ok-fields")
          .evaluate((el) => (el.scrollTop = el.scrollHeight));
        const last = touch.locator(".ok-field").last();
        assert(
          (await last.boundingBox()).y <
            (await touch.locator(".ok-panel footer").boundingBox()).y,
        );
        await touch
          .getByRole("button", { name: "Collapse", exact: true })
          .tap();
      }
      assert(
        await touch.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        width + " " + page,
      );
    }
  }
  assert.deepEqual(errors, []);
  console.log("Mobile and narrow layout checks passed");
} finally {
  await browser.close();
}
