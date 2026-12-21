import { _electron as electron } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import os from "node:os";
const home = fs.mkdtempSync(path.join(os.tmpdir(), "markus-test-"));
const dir = path.join(home, "Trips");
fs.mkdirSync(dir);
const file = path.join(dir, "Trail planner.md");
const original =
  "# Trail planner\n\nFollow the ridge.\n\n## Route overview\n\n```mermaid\nflowchart LR\n A --> B\n```\n\n$$\nx^2\n$$\n\n```js\nconst x = 1\n```\n";
fs.writeFileSync(file, original);
fs.writeFileSync(path.join(dir, "Ridge.md"), "ridge ridge");
const mod = process.platform === "darwin" ? "Meta" : "Control";
const env = { ...process.env, MARKUS_TEST_HOME: home };
const zoomLevel = (app) =>
  app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].webContents.getZoomLevel(),
  );
const docZoom = (p) =>
  p.evaluate(() =>
    parseFloat(
      getComputedStyle(document.querySelector("#source, #write")).zoom,
    ),
  );
async function launch(args, run) {
  const start = performance.now();
  const app = await electron.launch({
    args: [".", ...args],
    env,
    timeout: 15000,
  });
  try {
    const page = await app.firstWindow({ timeout: 8000 });
    page.setDefaultTimeout(6000);
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 300));
    });
    page.on("pageerror", console.log);
    try {
      await page.waitForSelector(".ProseMirror,.cm-content");
      console.log("editor ready", Math.round(performance.now() - start), "ms");
      await run(page, app);
    } catch (e) {
      console.log((await page.locator("body").innerText()).slice(0, 600));
      throw e;
    }
  } finally {
    await app.close();
  }
}
await launch([dir], async (p, app) => {
  await p.locator(".file").filter({ hasText: "Trail planner" }).click();
  await p.waitForSelector(".katex");
  await p.waitForSelector(".fence svg");
  await p.waitForSelector(".shiki");
  await p.keyboard.press(mod + "+,");
  await p.selectOption("select", "Paper");
  await p.click('[title="Close settings"]');
  await p.waitForSelector(".shiki.github-light");
  await p.keyboard.press(mod + "+f");
  await p.fill("#find", "ridge");
  await p.press("#find", "Enter");
  await p.waitForSelector('.summary:has-text("4 matches")');
  await p.screenshot({ path: path.join(home, "screen.png") });
  console.log(home);
  await p.keyboard.press("Escape");
  await p.click(".ProseMirror h1");
  await p.keyboard.press(
    process.platform === "darwin" ? "Meta+ArrowRight" : "End",
  );
  await p.keyboard.type(" updated");
  await p.click('[title="Toggle Markdown"]');
  await p.waitForSelector(".cm-content");
  assert.match(await p.locator(".cm-content").innerText(), /updated/);
  await p.keyboard.press(
    process.platform === "darwin" ? "Meta+ArrowDown" : "Control+End",
  );
  await p.keyboard.type("Recovery");
  await p.waitForTimeout(1250);
  assert.equal(fs.readFileSync(file, "utf8"), original);
  assert.match(
    fs.readFileSync(path.join(home, "recovery.json"), "utf8"),
    /Recovery/,
  );
  await p.keyboard.press(mod + "+=");
  await p.keyboard.press(mod + "+=");
  await p.waitForTimeout(300);
  assert.equal(
    JSON.parse(fs.readFileSync(path.join(home, "recovery.json"), "utf8")).zoom,
    2,
  );
  // Zoom (#38) scales the document with CSS only; page zoom stays at 0.
  assert.equal(await zoomLevel(app), 0);
  assert.ok(Math.abs((await docZoom(p)) - 1.44) < 0.01);
  // A page zoom left over from older versions is cleared on load.
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].webContents.setZoomLevel(2),
  );
  assert.equal(await zoomLevel(app), 2);
  await p.reload();
  await p.waitForSelector(".cm-content, .ProseMirror");
  await p.waitForTimeout(300);
  assert.equal(await zoomLevel(app), 0);
});
// Document templates (#40) are seeded once into a missing folder.
const templates = path.join(home, "templates");
for (const f of ["Dev Journal.md", "AI Skill File.md"])
  assert.ok(fs.existsSync(path.join(templates, f)), f);
assert.match(
  fs.readFileSync(path.join(templates, "Dev Journal.md"), "utf8"),
  /^\{\{current date\}\} Dev Journal\n\n# Tasks\n/,
);
fs.rmSync(path.join(templates, "Dev Journal.md"));
await launch([], async (p, app) => {
  assert.ok(!fs.existsSync(path.join(templates, "Dev Journal.md")));
  assert.ok(fs.existsSync(path.join(templates, "AI Skill File.md")));
  const menuSend = (args) =>
    app.evaluate(({ BrowserWindow }, args) => {
      BrowserWindow.getAllWindows()[0].webContents.send(
        "command",
        "New from Template",
        args,
      );
    }, args);
  await menuSend(["Gone.md"]);
  assert.equal(
    await p.locator(".notice").evaluate((el) => el.firstChild.textContent),
    "Unknown template.",
  );
  await p.click(".notice button");
  await menuSend(["AI Skill File.md"]);
  await p.locator(".filename b").waitFor();
  await p.locator(".filename", { hasText: "Untitled" }).waitFor();
  await p.locator("text={Insert Skill Name}").first().waitFor();
  await p.keyboard.press(mod + "+w");
  await p.waitForSelector("dialog.confirm[open]");
  await p.click("dialog.confirm button.danger");
  await p.waitForSelector("dialog.confirm", { state: "detached" });
  await p.locator(".file").filter({ hasText: "Trail planner" }).click();
  assert.equal(await p.locator("html").getAttribute("data-theme"), "Paper");
  await p.waitForSelector(".cm-content");
  assert.match(await p.locator(".cm-content").innerText(), /Recovery/);
  assert.equal(await zoomLevel(app), 0);
  assert.ok(Math.abs((await docZoom(p)) - 1.44) < 0.01);
  await p.keyboard.press(mod + "+0");
  await p.waitForTimeout(100);
  assert.equal(await docZoom(p), 1);
  assert.equal(await zoomLevel(app), 0);
  await p.keyboard.press(mod + "+s");
  await p.waitForTimeout(350);
  assert.match(fs.readFileSync(file, "utf8"), /Recovery/);
});
await launch([file], async (p, app) => {
  await p.waitForSelector(".cm-content, .ProseMirror");
  await p.waitForTimeout(300);
  assert.equal(
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].isFullScreen(),
    ),
    false,
  );
  assert.equal(await p.locator("aside").count(), 0);
  assert.equal(await p.locator(".shell.full").count(), 0);
});
// Images (#46): paste, Insert → Image and name collisions, on real files.
{
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64",
  );
  const gif = path.join(home, "trail sign.gif");
  fs.writeFileSync(
    gif,
    Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"),
  );
  const assets = path.join(dir, "assets");
  assert.equal(fs.existsSync(assets), false);
  const appear = async (f) => {
    for (let i = 0; i < 100 && !fs.existsSync(f); i++)
      await new Promise((r) => setTimeout(r, 50));
    assert.ok(fs.existsSync(f), f);
  };
  await launch([file], async (p, app) => {
    const toggle = async (sel) => {
      await p.click('[title="Toggle Markdown"]');
      await p.waitForSelector(sel);
    };
    if (await p.locator(".cm-content").count()) await toggle(".ProseMirror");
    await p.click(".ProseMirror h1");
    await p.keyboard.press(
      process.platform === "darwin" ? "Meta+ArrowRight" : "End",
    );
    const paste = () =>
      p.evaluate((bytes) => {
        const dt = new DataTransfer();
        dt.items.add(
          new File([new Uint8Array(bytes)], "ridge map.png", { type: "image/png" }),
        );
        document.activeElement.dispatchEvent(
          new ClipboardEvent("paste", {
            clipboardData: dt,
            bubbles: true,
            cancelable: true,
          }),
        );
      }, [...png]);
    await paste();
    const first = path.join(assets, "ridge-map.png");
    await appear(first);
    assert.ok(fs.readFileSync(first).equals(png), "pasted bytes kept");
    await p.waitForFunction(() =>
      [...document.querySelectorAll("#write img")].some(
        (i) =>
          i.src.startsWith("markasset://") &&
          i.src.endsWith("/assets/ridge-map.png") &&
          i.complete &&
          i.naturalWidth > 0,
      ),
    );
    // Insert → Image copies the chosen file without reading it in the renderer.
    await app.evaluate(({ dialog }, gif) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [gif] });
    }, gif);
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].webContents.send("command", "Image"),
    );
    const copied = path.join(assets, "trail-sign.gif");
    await appear(copied);
    assert.ok(fs.readFileSync(copied).equals(fs.readFileSync(gif)));
    // A second paste never replaces the first file.
    await paste();
    await appear(path.join(assets, "ridge-map-1.png"));
    assert.ok(fs.readFileSync(first).equals(png), "first file unchanged");
    await toggle(".cm-content");
    await p
      .locator(".cm-content", { hasText: "![ridge map](assets/ridge-map.png)" })
      .waitFor();
    const source = await p.locator(".cm-content").innerText();
    assert.match(source, /!\[trail sign\]\(assets\/trail-sign\.gif\)/);
    assert.match(source, /!\[ridge map\]\(assets\/ridge-map-1\.png\)/);
    await toggle(".ProseMirror");
  });
}
{
  const version = JSON.parse(fs.readFileSync("package.json", "utf8")).version;
  const marker = "NOTESMARKER" + Date.now();
  const fixture = path.join(home, "releases.json");
  fs.writeFileSync(
    fixture,
    JSON.stringify([
      {
        tag_name: "v" + version,
        draft: false,
        prerelease: false,
        body: "## What's Changed\n* " + marker,
      },
    ]),
  );
  fs.writeFileSync(
    path.join(home, "version.json"),
    JSON.stringify({ version: "0.0.1" }),
  );
  const saved = env.MARKUS_TEST_NOTES;
  env.MARKUS_TEST_NOTES = fixture;
  try {
    await launch([], async (p) => {
      await p.waitForSelector(".filename:has-text(\"What's New in Markus\")");
      assert.match(
        await p.locator(".filename").innerText(),
        new RegExp("What's New in Markus " + version.replace(/\./g, "\\.")),
      );
      await p.waitForSelector("text=" + marker);
      assert.equal(
        JSON.parse(fs.readFileSync(path.join(home, "version.json"), "utf8"))
          .version,
        version,
      );
    });
  } finally {
    if (saved === undefined) delete env.MARKUS_TEST_NOTES;
    else env.MARKUS_TEST_NOTES = saved;
  }
  await launch([], async (p) => {
    await p.waitForTimeout(800);
    assert.equal(await p.locator(".filename:has-text(\"What's New\")").count(), 0);
    assert.doesNotMatch(
      fs.readFileSync(path.join(home, "recovery.json"), "utf8"),
      new RegExp(marker),
    );
  });
}
console.log("Passed");
