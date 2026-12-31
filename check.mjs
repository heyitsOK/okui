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
  const waitForHint = (opacity) =>
    p.waitForFunction(
      (expected) =>
        getComputedStyle(
          document.querySelector(".ok-marquee-example .ok-marquee-hint"),
        ).opacity === expected,
      opacity,
    );
  const cardMarquee = p.locator(".ok-cover .ok-marquee");
  await cardMarquee.scrollIntoViewIfNeeded();
  await p.mouse.move(0, 0);
  await waitForHint("1");
  await cardMarquee.hover();
  await waitForHint("0");
  await p.mouse.move(0, 0);
  await waitForHint("1");
  await pick("Component category", "Buttons");
  assert.equal(await p.locator(".ok-card").count(), 1);
  const sample = p.locator(".ok-sample");
  async function checkSpotlight(pulse) {
    await sample.evaluate((button) => {
      const label = button.querySelector(".ok-button-label");
      const icon = label.firstElementChild.getBoundingClientRect();
      const text = label.lastElementChild.getBoundingClientRect();
      if (button.closest(".ok-cover")) {
        const range = document.createRange();
        range.selectNodeContents(label.lastElementChild);
        if (range.getClientRects().length !== 1 || text.height > button.clientHeight)
          throw new Error("Spotlight card label wrapped or clipped");
      }
      const badge = button
        .querySelector(".ok-button-badge")
        .getBoundingClientRect();
      const bounds = button.getBoundingClientRect();
      if (
        text.left - icon.right > 12 ||
        Math.abs(icon.left - bounds.left - (bounds.right - badge.right)) > 1
      )
        throw new Error("Spotlight button content is misaligned");
    });
    await sample.hover();
    await p.waitForFunction((pulse) => {
      const glow = document.querySelector(".ok-sample").firstElementChild;
      const layer = glow.firstElementChild;
      const style = getComputedStyle(layer);
      return (
        Number(getComputedStyle(glow).opacity) > 0 &&
        new DOMMatrix(getComputedStyle(glow).transform).a >= 0.999 &&
        style.opacity === "1" &&
        (pulse
          ? new DOMMatrix(style.transform).a > 1.05
          : layer.getAnimations().length === 0)
      );
    }, pulse);
    await p.mouse.move(0, 0);
    await p.waitForFunction(() => {
      const glow = document.querySelector(".ok-sample").firstElementChild;
      const style = getComputedStyle(glow);
      const radius =
        new DOMMatrix(style.transform).a *
        new DOMMatrix(getComputedStyle(glow.firstElementChild).transform).a;
      return (
        Math.abs(radius - 1) < 0.01 &&
        Number(style.opacity) > 0 &&
        Number(style.opacity) < 0.2
      );
    });
    await sample.hover();
    await p.waitForFunction(() => {
      const glow = document.querySelector(".ok-sample").firstElementChild;
      return new DOMMatrix(getComputedStyle(glow).transform).a >= 0.999;
    });
    await p.mouse.move(0, 0);
    await p.waitForFunction(() => {
      const button = document.querySelector(".ok-sample");
      return (
        getComputedStyle(button.firstElementChild).opacity === "0" &&
        getComputedStyle(button.nextElementSibling).opacity === "1"
      );
    });
  }
  await checkSpotlight(true);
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
  const marquee = p.locator("a.ok-marquee");
  const moving = () =>
    marquee.evaluate((el) => el.getAnimations({ subtree: true }).length > 0);
  for (const side of ["right", "left"]) {
    await p.goto(
      base +
        "/okui/marquee-truncate" +
        (side === "left" ? "?truncateFrom=left" : ""),
    );
    await p.mouse.move(0, 0);
    assert.equal(
      await marquee.locator(".truncate").getAttribute("dir"),
      side === "left" ? "rtl" : "ltr",
    );
    assert.equal(await moving(), false);
    await waitForHint("1");
    await marquee.hover();
    await waitForHint("0");
    await p.waitForFunction(
      () =>
        document.querySelector("a.ok-marquee").getAnimations({ subtree: true })
          .length,
    );
    await p.mouse.move(0, 0);
    await waitForHint("1");
    await marquee.focus();
    await p.keyboard.press("Tab");
    await p.keyboard.press("Shift+Tab");
    assert.equal(await moving(), true);
    await p.emulateMedia({ reducedMotion: "reduce" });
    await marquee.locator("[title]").waitFor();
    assert.equal(await moving(), false);
    await p.emulateMedia({ reducedMotion: "no-preference" });
  }
  for (const left of [false, true]) {
    const sample = "The quick brown fox jumps over the lazy dog again";
    const params = new URLSearchParams({
      children: sample,
      truncateFrom: left ? "left" : "right",
      link: String(!left),
    });
    await p.goto(base + "/okui/marquee-truncate?" + params);
    const label = p.locator(".ok-marquee .truncate");
    const bounds = await label.boundingBox();
    const y = bounds.y + bounds.height / 2;
    const selectTo = async (x) => {
      await p.mouse.move(bounds.x + 105, y);
      await p.mouse.down();
      await p.mouse.move(bounds.x + x, y, { steps: 10 });
    };
    await selectTo(left ? 60 : 165);
    await p.mouse.up();
    const selected = () => p.evaluate(() => getSelection().toString());
    const initial = await selected();
    assert.ok(initial.length > 0);
    await p.locator(".ok-marquee [data-playing]").waitFor();
    assert.equal(await selected(), initial);
    for (let i = 0; i < 14; i++)
      await p.keyboard.press(left ? "Shift+ArrowLeft" : "Shift+ArrowRight");
    assert.equal((await selected()).length, initial.length + 14);
    await p.waitForFunction(() => {
      const range = getSelection().getRangeAt(0).cloneRange();
      range.collapse(getSelection().focusOffset === range.startOffset);
      const caret = range.getBoundingClientRect();
      const box = document.querySelector(".ok-marquee").getBoundingClientRect();
      return caret.left >= box.left - 1 && caret.right <= box.right + 1;
    });
    await p.mouse.move(0, 0);
    await p.evaluate(() => {
      document.activeElement.blur();
      getSelection().removeAllRanges();
    });
    await p.waitForFunction(() => {
      const el = document.querySelector(".ok-marquee .truncate");
      return (
        el.scrollLeft === 0 && getComputedStyle(el).textOverflow === "ellipsis"
      );
    });
    await selectTo(left ? -15 : bounds.width + 15);
    await p.waitForFunction(
      ({ left, sample }) => {
        const value = getSelection().toString();
        return (
          value.length > 20 &&
          (left ? sample.startsWith(value) : sample.endsWith(value))
        );
      },
      { left, sample },
    );
    await p.mouse.up();
  }
  await p.goto(base + "/okui/marquee-truncate?children=Short");
  await marquee.hover();
  await waitForHint("0");
  assert.equal(await moving(), false);

  const linkSwitch = action("Link", "switch");
  const destination = p.getByLabel("Link URL", { exact: true });
  const customUrl = "https://example.org/docs?a=1&b=2#intro";
  await destination.fill("javascript:alert(1)");
  assert.equal(await marquee.count(), 0);
  await destination.fill(customUrl);
  assert.equal(await marquee.getAttribute("href"), customUrl);
  await linkSwitch.click();
  assert.equal(await destination.count(), 0);
  assert.equal(await marquee.count(), 0);
  assert.equal(
    await p
      .locator(".ok-marquee .truncate")
      .evaluate((el) => getComputedStyle(el).textDecorationLine),
    "none",
  );
  await action("Copy usage").first().click();
  assert.doesNotMatch(await clipboard(), /href=/);
  await linkSwitch.click();
  assert.equal(await destination.inputValue(), customUrl);
  await action("Copy usage").first().click();
  assert.ok((await clipboard()).includes(customUrl));
  await action("Copy share link").click();
  await p.goto(await clipboard());
  assert.equal(await marquee.getAttribute("href"), customUrl);

  await p.goto(base + "/okui/spotlight-button");
  await checkSpotlight(true);
  await action("Pulse on hover", "switch").click();
  await p.getByLabel("Button text").fill("Hello <world>");
  await pick("Size", "Large");
  await pick("Tracking", "Both axes");
  await action("Copy share link").click();
  await p.goto(await clipboard());
  await checkSpotlight(false);
  await action("Hello <world>").hover();
  await action("Copy for AI").click();
  const prompt = await clipboard();
  assert.match(prompt, /export function SpotlightButton/);
  assert.match(prompt, /Hello <world>/);
  assert.match(prompt, /tracking="both"/);
  assert.ok(prompt.includes("pulse={false}"));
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
  await touch.goto(base + "/okui/marquee-truncate");
  const link = touch.locator("a.ok-marquee");
  await touch.getByText("Swipe left to preview", { exact: true }).waitFor();
  await link.evaluate((el) =>
    el.addEventListener("click", (event) => {
      event.preventDefault();
      el.dataset.clicked = "yes";
    }),
  );
  const box = await link.boundingBox();
  const session = await touch.context().newCDPSession(touch);
  const swipe = (type, offset) =>
    session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints:
        type === "touchEnd"
          ? []
          : [{ x: box.x + offset, y: box.y + box.height / 2 }],
    });
  await swipe("touchStart", 160);
  await swipe("touchMove", 100);
  await swipe("touchMove", 50);
  await swipe("touchEnd", 0);
  await link.locator("[data-playing]").waitFor();
  assert.deepEqual(
    await link
      .locator(".truncate, [aria-hidden]")
      .evaluateAll((nodes) =>
        nodes.map((node) => getComputedStyle(node).textDecorationLine),
      ),
    ["underline", "underline"],
  );
  assert.equal(await link.getAttribute("data-clicked"), null);
  await link.evaluate((el) => el.getAnimations({ subtree: true })[0].finish());
  await link.locator("[data-playing]").waitFor({ state: "detached" });
  await link.tap();
  assert.equal(await link.getAttribute("data-clicked"), "yes");
  for (const width of [320, 390, 768, 1024]) {
    await touch.setViewportSize({ width, height: 844 });
    for (const page of [
      "",
      "/marquee-truncate",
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
