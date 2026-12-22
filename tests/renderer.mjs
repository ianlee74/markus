import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const p = await browser.newPage({ viewport: { width: 1200, height: 780 } });
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 300));
  });
  p.setDefaultTimeout(5000);
  await p.addInitScript(() => {
    const text =
      "---\nname: trail-planner\ndescription: Plan a day hike\n---\n\n# Trail planner\n\nFollow the ridge to the lake.\n\n## Route overview\n\n```mermaid\nflowchart LR\n A[Trailhead] --> B[Ridge] --> C[Lake]\n```\n\n$$\nx^2\n$$\n\n```js\nconst hours = 1\n```\n";
    const path = "/Trips/Trail planner.md",
      time = Date.now();
    const files = {};
    window.markus = {
      mac: navigator.platform.startsWith("Mac"),
      listen: (f) => (window.command = f),
      persist: (s) => {
        (window.log ||= []).push("persist");
        window.session = structuredClone(s);
        sessionStorage.session = JSON.stringify(s);
        return window.failPersist ? "disk full" : "";
      },
      call: async (a, b, q, payload) => {
        (window.log ||= []).push(a);
        if (a === "about")
          return { name: "Markus", version: "1.2.3", electron: "30.0.0", chrome: "124.0", node: "20.0.0" };
        if (a === "update") {
          if (window.updateFail) throw Error("offline");
          return window.updateStatus || "current";
        }
        if (a === "install") window.installed = true;
        if (a === "importTheme")
          return {
            packageId: "sample",
            themes: ["Dark", "Light"].map((name) => ({
              id: "zip-" + name,
              packageId: "sample",
              name: "Sample " + name,
              url: "/sample-" + name + ".css",
            })),
          };
        if (a === "export") window.exported = payload;
        if (a === "start")
          return {
            s: window.session ||
              (sessionStorage.session && JSON.parse(sessionStorage.session)) || {
              docs: [{ id: "1", path, time, text, base: text, raw: false }],
              active: "1",
              root: "/Trips",
            },
            files: [],
          };
        if (a === "scan")
          return [
            {
              path,
              folder: "Trips",
              time,
              preview: "Follow the ridge to the lake.",
              hits: q ? 2 : 0,
            },
            {
              path: "/Trips/Ridge.md",
              folder: "Trips",
              time,
              preview: "Other notes",
              hits: q ? 1 : 0,
            },
          ];
        if (a === "save") {
          const p = b.path || "/Trips/Untitled.md";
          files[p] = b.text;
          (window.saved ||= []).push({ path: b.path, as: q, others: payload });
          return { path: p, time: Date.now() };
        }
        if (a === "read")
          return { text: window.fixtures?.[b] ?? files[b] ?? text, time };
        if (a === "base") return "markasset://test/";
      },
    };
  });
  const start = performance.now();
  await p.goto(server.resolvedUrls.local[0]);
  try {
    await p.waitForSelector(".ProseMirror");
    console.log("Renderer ready", Math.round(performance.now() - start));
    await p.waitForSelector(".katex");
    await p.waitForSelector(".fence svg");
    await p.waitForSelector(".shiki");
    {
      // Zoom (#38) scales only the document (#write / #source) with CSS zoom;
      // Electron page zoom is never used, so the chrome keeps its size.
      // Persisting is debounced; wait for the saved session instead of sleeping.
      const savedZoom = (z) =>
        p.waitForFunction((z) => window.session?.zoom === z, z);
      const docZoom = () =>
        p.evaluate(() => {
          const el = document.querySelector("#write, #source");
          return parseFloat(getComputedStyle(el).zoom);
        });
      const near = (a, b, tol, why) =>
        assert.ok(Math.abs(a - b) <= tol, `${why}: ${a} vs ${b}`);
      const boxes = () =>
        p.evaluate(() => ({
          header: document.querySelector("header").getBoundingClientRect()
            .height,
          aside: document.querySelector("aside").getBoundingClientRect().width,
          para: [...document.querySelectorAll("#write p")]
            .find((e) => e.textContent.includes("Follow the ridge"))
            .getBoundingClientRect().height,
        }));
      const setZoom = async (z) => {
        await p.keyboard.press("ControlOrMeta+0");
        await savedZoom(0);
        for (let i = 0; i < Math.abs(z); i++)
          await p.keyboard.press(z > 0 ? "ControlOrMeta+=" : "ControlOrMeta+-");
        await savedZoom(z);
      };
      // Click 1px inside the left edge of "lake" and type, in either view.
      const clickLake = async (raw) => {
        const pt = await p.evaluate((raw) => {
          const root = document.querySelector(raw ? ".cm-content" : "#write");
          const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          let n;
          while ((n = walk.nextNode()))
            if (n.data.includes("to the lake.")) break;
          n.parentElement.scrollIntoView({ block: "center" });
          const i = n.data.indexOf("lake.");
          const r = document.createRange();
          r.setStart(n, i);
          r.setEnd(n, i + 4);
          const b = r.getBoundingClientRect();
          return { x: b.left + 1, y: b.top + b.height / 2 };
        }, raw);
        await p.mouse.click(pt.x, pt.y);
        await p.keyboard.type("Q");
        const text = await p
          .locator(raw ? ".cm-content" : ".ProseMirror")
          .innerText();
        await p.keyboard.press("ControlOrMeta+z");
        return text;
      };
      assert.equal(await docZoom(), 1);
      const before = await boxes();
      const settingsHeading = async () => {
        await p.keyboard.press("ControlOrMeta+,");
        const h = await p
          .getByRole("heading", { name: "Settings" })
          .evaluate((el) => el.getBoundingClientRect().height);
        return h;
      };
      const heading0 = await settingsHeading();
      await p.keyboard.press("Escape");
      await p.waitForSelector(".ProseMirror");
      // Only the document grows.
      await p.keyboard.press("ControlOrMeta+=");
      await p.keyboard.press("ControlOrMeta+=");
      await savedZoom(2);
      near(await docZoom(), 1.44, 0.01, "#write zoom at +2");
      const after = await boxes();
      near(after.para / before.para, 1.44, 0.072, "paragraph grows");
      near(after.header, before.header, 0.5, "header unchanged");
      near(after.aside, before.aside, 0.5, "aside unchanged");
      // Raw view shares the zoom and still fills the article.
      const lineHeight = () =>
        p.evaluate(
          () => document.querySelector(".cm-line").getBoundingClientRect().height,
        );
      await p.click('[title="Toggle Markdown"]');
      await p.waitForSelector(".cm-content");
      const rawZoomed = await lineHeight();
      near(await docZoom(), 1.44, 0.01, "#source zoom at +2");
      near(
        await p.evaluate(
          () => document.querySelector("#source").getBoundingClientRect().height,
        ),
        await p.evaluate(() => document.querySelector("article").clientHeight),
        1,
        "#source fills article",
      );
      near(
        await p.evaluate(
          () => document.querySelector("header").getBoundingClientRect().height,
        ),
        before.header,
        0.5,
        "header unchanged in raw view",
      );
      await setZoom(0);
      assert.ok(rawZoomed > (await lineHeight()), "raw line grows with zoom");
      // Caret placement stays accurate under zoom in both views.
      for (const z of [4, -3]) {
        await setZoom(z);
        assert.match(await clickLake(true), /Qlake/, `raw click at ${z}`);
      }
      await p.click('[title="Toggle Markdown"]');
      await p.waitForSelector(".ProseMirror");
      for (const z of [4, -3]) {
        await setZoom(z);
        assert.match(await clickLake(false), /Qlake/, `rich click at ${z}`);
      }
      await p.waitForFunction(
        () => !window.session.docs[0].text.includes("Qlake"),
      );
      // The #19 column keeps its share of the window when zoomed in.
      const columnRatio = () =>
        p.evaluate(() => {
          const a = document.querySelector("article");
          const cs = getComputedStyle(a);
          const inner =
            a.clientWidth -
            parseFloat(cs.paddingLeft) -
            parseFloat(cs.paddingRight);
          return document.getElementById("write").getBoundingClientRect()
            .width / inner;
        });
      for (const z of [2, 4]) {
        await setZoom(z);
        for (const width of [1200, 1600]) {
          await p.setViewportSize({ width, height: 780 });
          near(await columnRatio(), 0.75, 0.01, `column at ${z}, ${width}px`);
          assert.ok(
            await p
              .locator("article")
              .evaluate((el) => el.scrollWidth <= el.clientWidth),
            `no horizontal scroll at ${z}, ${width}px`,
          );
        }
      }
      await p.setViewportSize({ width: 1200, height: 780 });
      await setZoom(0);
      const scroller = () =>
        p.evaluate(() => {
          const pm = document.querySelector(".ProseMirror");
          let el = pm;
          while (el && el.scrollHeight <= el.clientHeight) el = el.parentElement;
          return el ? el.scrollTop : 0;
        });
      const centre = async (sel) => {
        const b = await p.locator(sel).first().boundingBox();
        return [b.x + b.width / 2, b.y + b.height / 2];
      };
      const ctrlWheel = async (sel, ...deltas) => {
        await p.mouse.move(...(await centre(sel)));
        await p.keyboard.down("Control");
        for (const d of deltas) await p.mouse.wheel(0, d);
        await p.keyboard.up("Control");
        await p.waitForTimeout(100);
      };
      const top = await scroller();
      await ctrlWheel("article", 100);
      assert.equal(await scroller(), top, "ctrl+wheel must not scroll");
      await savedZoom(-1);
      near(await docZoom(), 1 / 1.2, 0.01, "wheel down zooms out");
      await ctrlWheel("article", -100, -100);
      await savedZoom(1);
      // Ctrl+wheel outside the document does nothing.
      for (const sel of ["aside", "header"]) {
        await ctrlWheel(sel, -100, -100, 100, 100, 100);
        assert.equal(await p.evaluate(() => window.session.zoom), 1, sel);
        near(await docZoom(), 1.2, 0.01, sel + " wheel leaves zoom");
      }
      // Export and print always render at 100%.
      await p.evaluate(() => window.command("Export HTML"));
      await p.waitForFunction(() => window.exported);
      const body = (await p.evaluate(() => window.exported)).split("<body>")[1];
      assert.doesNotMatch(body, /--zoom|zoom:/);
      assert.doesNotMatch(body, /<div id="write"[^>]*style=/);
      await p.evaluate(() => (window.exported = undefined));
      await p.emulateMedia({ media: "print" });
      assert.equal(
        await p.evaluate(
          () => getComputedStyle(document.querySelector("#write")).zoom,
        ),
        "1",
      );
      assert.equal(
        await p.evaluate(
          () => getComputedStyle(document.querySelector("#write")).maxWidth,
        ),
        "none",
      );
      await p.emulateMedia({ media: null });
      near(await docZoom(), 1.2, 0.01, "screen zoom back after print");
      const noZoomCall = async () =>
        assert.ok(
          !(await p.evaluate(() => window.log)).includes("zoom"),
          "zoom never reaches Electron",
        );
      await noZoomCall();
      // Restore after reload.
      await setZoom(3);
      await p.reload();
      await p.waitForSelector(".ProseMirror");
      near(await docZoom(), 1.728, 0.01, "zoom restored on start");
      // Settings stays unscaled; shortcuts still change the document zoom.
      near(await settingsHeading(), heading0, 0.5, "settings heading unscaled");
      await p.keyboard.press("ControlOrMeta+-");
      await savedZoom(2);
      const heading2 = await p
        .getByRole("heading", { name: "Settings" })
        .evaluate((el) => el.getBoundingClientRect().height);
      near(heading2, heading0, 0.5, "settings heading after zoom");
      await p.keyboard.press("Escape");
      await p.waitForSelector(".ProseMirror");
      near(await docZoom(), 1.44, 0.01, "new zoom shown on return");
      await p.keyboard.press("ControlOrMeta+0");
      await savedZoom(0);
      assert.equal(await docZoom(), 1);
      await noZoomCall();
    }
    // #42: the issue's Markdown plus tasks, inline code, a two-paragraph
    // item and a nested list, opened as its own file so the shared fixture
    // text is never touched.
    const spacing = [
      "# Header 1",
      "",
      "## Header 2",
      "",
      "### Header 3",
      ...Array(4).fill("- This is an unordered list."),
      "",
      ...Array(5).fill("1. This is an ordered list."),
      "",
      ...Array(5).fill("This is just some free text.  "),
      "",
      "- [ ] todo",
      "- [x] done",
      "",
      "A `b` c",
      "",
      "Plain line.",
      "",
      "- First paragraph",
      "",
      "  Second paragraph",
      "",
      "Between lists.",
      "",
      "- Parent",
      "  - Child",
      "",
    ].join("\n");
    {
      const body =
        "Setext title\n============\n\n* one\n* two\n\nSome __bold__ text\n\n## Second\n\n| a | b |\n|---|---|\n| 1 | 2 |";
      const messy = {
        "/Trips/Messy.md": body,
        "/Trips/MessyCrlf.md": "﻿" + body.replace(/\n/g, "\r\n"),
        "/Trips/Tasks.md": "# Tasks\n\n- [ ] task\n",
        "/Trips/Spacing.md": spacing,
      };
      await p.evaluate((f) => (window.fixtures = f), messy);
      const clean = async (path, why) => {
        for (const sel of [
          ".filename b",
          'header [title="Save"]',
          'header [title="Discard Changes"]',
        ])
          assert.equal(await p.locator(sel).count(), 0, why + " " + sel);
        assert.equal(
          await p.evaluate(
            (x) => {
              const d = window.session.docs.find((d) => d.path === x);
              return d.text === d.base;
            },
            path,
          ),
          true,
          why + " text",
        );
      };
      const dirty = async (path) =>
        p.evaluate(
          (x) => {
            const d = window.session.docs.find((d) => d.path === x);
            return d.text !== d.base;
          },
          path,
        );
      const discard = async () => {
        await p.click('header [title="Discard Changes"]');
        await p.waitForSelector("dialog.confirm[open]");
        await p.click("dialog.confirm button.danger");
        await p.waitForSelector("dialog.confirm", { state: "detached" });
        await p.locator(".filename b").waitFor({ state: "detached" });
      };
      for (const path of ["/Trips/Messy.md", "/Trips/MessyCrlf.md"]) {
        await p.evaluate((x) => window.command("files", [x]), path);
        await p.waitForSelector(".ProseMirror");
        await p.waitForTimeout(1250);
        await clean(path, "open");
        await p.click('[title="Toggle Markdown"]');
        await p.waitForSelector(".cm-content");
        await p.waitForTimeout(1250);
        await clean(path, "to source");
        await p.keyboard.press("ControlOrMeta+/");
        await p.waitForSelector(".ProseMirror");
        await p.waitForTimeout(1250);
        await clean(path, "to rendered");
        await p.click('[title="Toggle Markdown"]');
        await p.waitForSelector(".cm-content");
        await p.keyboard.press("ControlOrMeta+/");
        await p.waitForSelector(".ProseMirror");
        await p.waitForTimeout(1250);
        await clean(path, "repeat");
        await p.click(".ProseMirror p");
        await p.keyboard.type("x");
        await p.locator(".filename b").waitFor();
        await p.keyboard.press("ControlOrMeta+z");
        await p.locator(".filename b").waitFor({ state: "detached" });
        await p.waitForTimeout(1250);
        await clean(path, "undo");
        // source edit survives toggles
        await p.keyboard.press("ControlOrMeta+/");
        await p.waitForSelector(".cm-content");
        await p.click(".cm-content");
        await p.keyboard.press("ControlOrMeta+End");
        await p.keyboard.type("zz");
        await p.locator(".filename b").waitFor();
        await p.keyboard.press("ControlOrMeta+/");
        await p.waitForSelector(".ProseMirror");
        await p.keyboard.press("ControlOrMeta+/");
        await p.waitForSelector(".cm-content");
        assert.match(await p.locator(".cm-content").innerText(), /zz$/);
        await p.waitForTimeout(1250);
        assert.equal(await dirty(path), true);
        await discard();
        await p.evaluate(() => window.command("Close Document"));
        await p.waitForTimeout(100);
      }
      await p.evaluate(() => window.command("files", ["/Trips/Tasks.md"]));
      await p.waitForSelector(".ProseMirror");
      await p.waitForSelector("li[data-item-type=task]");
      await p.waitForTimeout(1250);
      await clean("/Trips/Tasks.md", "tasks open");
      const box = await p.locator("li[data-item-type=task]").boundingBox();
      await p.mouse.click(box.x + 5, box.y + box.height / 2);
      await p.locator(".filename b").waitFor();
      await discard();
      await p.evaluate(() => window.command("Close Document"));
      await p.waitForTimeout(100);
      {
        // #42: the formatted view is single-spaced like a document.
        const path = "/Trips/Spacing.md";
        await p.evaluate((x) => window.command("files", [x]), path);
        await p.waitForSelector(".ProseMirror li[data-item-type=task]");
        await p.waitForTimeout(1250);
        await clean(path, "spacing open");
        const m = await p.evaluate(() => {
          const w = document.getElementById("write");
          const cs = getComputedStyle(w);
          const r = (e) => e.getBoundingClientRect();
          const list = (s) =>
            [...w.querySelectorAll("ul, ol")].find((l) =>
              l.textContent.includes(s),
            );
          const para = (s) =>
            [...w.querySelectorAll("p")].find(
              (e) => e.textContent.trim() === s,
            );
          const ul = list("unordered"),
            ol = list("an ordered list"),
            free = [...w.querySelectorAll("p")].find((e) =>
              e.textContent.startsWith("This is just"),
            );
          const two = list("Second paragraph").querySelector("li");
          return {
            lh: parseFloat(cs.lineHeight),
            fs: parseFloat(cs.fontSize),
            ulTops: [...ul.children].map((li) => r(li).top),
            olTops: [...ol.children].map((li) => r(li).top),
            liP: [...w.querySelectorAll("li > p:first-child")].map((e) => {
              const s = getComputedStyle(e);
              return s.marginTop + " " + s.marginBottom;
            }),
            free: r(free).height,
            ulOl: r(ol).top - r(ul).bottom,
            olFree: r(free).top - r(ol).bottom,
            tasks: [...w.querySelectorAll("li[data-item-type=task]")].map(
              (li) => r(li).top - r(li.querySelector("p")).top,
            ),
            code: r(para("A b c")).height,
            plain: r(para("Plain line.")).height,
            nested: getComputedStyle(list("Child").querySelector("li > ul"))
              .marginTop,
            second: parseFloat(
              getComputedStyle(two.querySelectorAll(":scope > p")[1])
                .marginTop,
            ),
          };
        });
        const near = (a, b, tol, why) =>
          assert.ok(Math.abs(a - b) <= tol, `${why}: ${a} vs ${b}`);
        near(m.lh / m.fs, 1.35, 0.01, "base line height");
        assert.equal(m.ulTops.length, 4);
        assert.equal(m.olTops.length, 5);
        for (const [tops, why] of [
          [m.ulTops, "bullet"],
          [m.olTops, "ordered"],
        ])
          for (let i = 1; i < tops.length; i++)
            near(tops[i] - tops[i - 1], m.lh, 1, `tight ${why} item ${i}`);
        assert.ok(m.liP.length >= 9);
        for (const s of m.liP) assert.equal(s, "0px 0px", "li > p margin");
        near(m.free, 5 * m.lh, 2, "hard breaks single-spaced");
        for (const [gap, why] of [
          [m.ulOl, "bullet to ordered"],
          [m.olFree, "ordered to paragraph"],
        ])
          assert.ok(gap > 0 && gap <= m.fs, `${why} gap ${gap}`);
        assert.equal(m.tasks.length, 2);
        for (const d of m.tasks) near(d, 0, 1, "task checkbox aligned");
        near(m.code, m.plain, 1, "inline code line height");
        assert.equal(m.nested, "0px", "nested list margin");
        near(m.second, 0.3 * m.fs, 0.1, "second paragraph in item");
        // Styling only: the Markdown is untouched by the round trip.
        await p.click('[title="Toggle Markdown"]');
        await p.waitForSelector(".cm-content");
        await p.waitForTimeout(1250);
        await clean(path, "spacing to source");
        assert.equal(
          await p.evaluate(
            (x) => window.session.docs.find((d) => d.path === x).text,
            path,
          ),
          spacing,
        );
        assert.equal(
          (await p.locator(".cm-line").allTextContents()).join("\n"),
          spacing,
        );
        await p.keyboard.press("ControlOrMeta+/");
        await p.waitForSelector(".ProseMirror");
        await p.evaluate(() => window.command("Close Document"));
        await p.waitForTimeout(100);
      }
      {
        // #44: raw-view line numbers sit level with their lines.
        const five = "one\ntwo\nthree\nfour\nfive";
        const long = "Wrap me. ".repeat(60).trim();
        const numbered = {
          "/Trips/Five.md": five,
          "/Trips/FiveCrlf.md": five.replace(/\n/g, "\r\n"),
          "/Trips/Trailing.md": five + "\n",
          "/Trips/Long.md": "one\n" + long + "\nthree\nfour\nfive",
        };
        await p.evaluate((f) => (window.fixtures = f), numbered);
        const before = await p.evaluate(() => ({
          lines: window.session.lines,
          wrap: window.session.wrap,
          zoom: window.session.zoom,
        }));
        const setting = async (key, cmd, want) => {
          if ((await p.evaluate((k) => window.session[k], key)) !== want)
            await p.evaluate((c) => window.command(c), cmd);
          await p.waitForFunction(
            ([k, v]) => window.session?.[k] === v,
            [key, want],
          );
        };
        const zoomTo = async (z) => {
          await p.evaluate(() => window.command("Reset Zoom"));
          for (let i = 0; i < Math.abs(z); i++)
            await p.evaluate(
              (c) => window.command(c),
              z > 0 ? "Zoom In" : "Zoom Out",
            );
          await p.waitForFunction((z) => window.session?.zoom === z, z);
        };
        // The first gutter element is CodeMirror's hidden width spacer.
        const numbersShown = () =>
          p.waitForSelector(".cm-lineNumbers .cm-gutterElement", {
            state: "attached",
          });
        const gutter = () =>
          p.evaluate(() => {
            const r = (e) => e.getBoundingClientRect();
            const nums = [
              ...document.querySelectorAll(
                ".cm-lineNumbers .cm-gutterElement",
              ),
            ]
              .filter(
                (e) =>
                  /^\d+$/.test(e.textContent) &&
                  getComputedStyle(e).visibility !== "hidden",
              )
              .map((e) => ({ n: +e.textContent, top: r(e).top }));
            const lines = [...document.querySelectorAll(".cm-line")].map(
              (e) => ({ top: r(e).top, height: r(e).height }),
            );
            const g = document.querySelector(".cm-gutters");
            return {
              nums,
              lines,
              gutters: g ? r(g).height : 0,
              scroller: r(document.querySelector(".cm-scroller")).height,
              lh: parseFloat(
                getComputedStyle(document.querySelector(".cm-content"))
                  .lineHeight,
              ),
            };
          });
        const aligned = (g, why, tol = 1) => {
          assert.ok(g.lines.length > 0, why + " lines");
          assert.equal(g.nums.length, g.lines.length, why + " number count");
          assert.equal(g.nums.at(-1).n, g.lines.length, why + " last number");
          g.lines.forEach((l, i) => {
            const n = g.nums.find((x) => x.n === i + 1);
            assert.ok(n, `${why} number ${i + 1}`);
            assert.ok(
              Math.abs(n.top - l.top) <= tol,
              `${why} line ${i + 1}: number ${n.top} vs line ${l.top}`,
            );
          });
        };
        const openRaw = async (path) => {
          await p.evaluate((x) => window.command("files", [x]), path);
          await p.waitForSelector(".ProseMirror");
          await p.click('[title="Toggle Markdown"]');
          await p.waitForSelector(".cm-content");
          await numbersShown();
          await p.waitForTimeout(100);
        };
        const close = async () => {
          await p.keyboard.press("ControlOrMeta+/");
          await p.waitForSelector(".ProseMirror");
          await p.evaluate(() => window.command("Close Document"));
          await p.waitForTimeout(100);
        };
        await setting("lines", "Line Numbers", true);
        await setting("wrap", "Word Wrap", false);
        await zoomTo(0);
        // 1, 2: first line and every line aligned, nothing extra.
        await openRaw("/Trips/Five.md");
        let g = await gutter();
        assert.equal(g.lines.length, 5);
        aligned(g, "LF");
        // 6: zoom +2 keeps the alignment.
        await zoomTo(2);
        await p.waitForTimeout(100);
        aligned(await gutter(), "zoom +2", 2);
        await zoomTo(0);
        // 7: toggling numbers off and on rebuilds an aligned gutter.
        await setting("lines", "Line Numbers", false);
        await p.locator(".cm-lineNumbers").waitFor({ state: "detached" });
        assert.equal(await p.locator(".cm-lineNumbers").count(), 0);
        await setting("lines", "Line Numbers", true);
        await numbersShown();
        await p.waitForTimeout(100);
        aligned(await gutter(), "toggled");
        // 8: the gutter column still fills the editor height.
        g = await gutter();
        assert.ok(
          g.gutters >= g.scroller - 1,
          `gutter height ${g.gutters} vs scroller ${g.scroller}`,
        );
        await close();
        // 3: CRLF matches LF.
        await openRaw("/Trips/FiveCrlf.md");
        g = await gutter();
        assert.equal(g.lines.length, 5);
        aligned(g, "CRLF");
        await close();
        // 4: a trailing newline adds one real, numbered empty line.
        await openRaw("/Trips/Trailing.md");
        g = await gutter();
        assert.equal(g.lines.length, 6);
        assert.equal(
          (await p.locator(".cm-line").allTextContents()).at(-1),
          "",
        );
        aligned(g, "trailing newline");
        await close();
        // 5: with wrap on, a wrapped line's number sits on its first row.
        await setting("wrap", "Word Wrap", true);
        await openRaw("/Trips/Long.md");
        g = await gutter();
        assert.equal(g.lines.length, 5);
        assert.ok(g.lines[1].height > 1.5 * g.lh, "long line wraps");
        aligned(g, "wrap on");
        await close();
        await setting("wrap", "Word Wrap", before.wrap);
        await setting("lines", "Line Numbers", before.lines);
        await zoomTo(before.zoom);
      }
      await p.evaluate(() => (window.fixtures = undefined));
    }
    assert.match(await p.locator(".frontmatter").innerText(), /description/);
    assert.equal(await p.locator(".ProseMirror hr").count(), 0);
    assert.equal(await p.locator(".ProseMirror h2", { hasText: "name:" }).count(), 0);
    await p.keyboard.press("ControlOrMeta+f");
    await p.fill("#find", "ridge");
    await p.press("#find", "Enter");
    await p.waitForSelector('.summary:has-text("3 matches")');
    assert.deepEqual(await p.locator(".file b").allTextContents(), ["2", "1"]);
    if (process.env.MARKUS_SCREENSHOT)
      await p.screenshot({ path: process.env.MARKUS_SCREENSHOT });
    await p.keyboard.press("Escape");
    const ridge = () => p.locator(".file", { hasText: "Ridge.md" });
    await p.locator(".item", { hasText: "Ridge.md" }).hover();
    await p
      .locator(".item", { hasText: "Ridge.md" })
      .locator(".remove")
      .click();
    await ridge().waitFor({ state: "detached" });
    await p.waitForFunction(() =>
      window.session?.hide?.includes("/Trips/Ridge.md"),
    );
    await p.keyboard.press("ControlOrMeta+f");
    await p.fill("#find", "ridge");
    await p.press("#find", "Enter");
    await p.waitForSelector('.summary:has-text("2 matches across 1 files")');
    await p.keyboard.press("Escape");
    await p.evaluate(() => window.command("Show Hidden Files"));
    await ridge().waitFor();
    await p.waitForFunction(() => window.session.hide.length === 0);
    await ridge().focus();
    await p.keyboard.press("Delete");
    await ridge().waitFor({ state: "detached" });
    await p.evaluate(() => window.command("Show Hidden Files"));
    await ridge().waitFor();
    await p.click(".ProseMirror h1");
    await p.keyboard.press(
      process.platform === "darwin" ? "Meta+ArrowRight" : "End",
    );
    await p.keyboard.type(" updated");
    await p.keyboard.press("ControlOrMeta+,");
    await p.getByRole("heading", { name: "Settings" }).waitFor();
    assert.equal(await p.locator('[role="dialog"]').count(), 0);
    assert.equal(await p.locator("section").isVisible(), false);
    const tab = (name) => p.getByRole("tab", { name, exact: true });
    assert.equal(await p.getByRole("tab").count(), 5);
    assert.equal(await tab("Appearance").getAttribute("aria-selected"), "true");
    assert.equal(await p.getByRole("checkbox").count(), 0);
    if (process.env.SETTINGS_SCREENSHOT)
      await p.screenshot({ path: process.env.SETTINGS_SCREENSHOT });
    await tab("Appearance").focus();
    await p.keyboard.press("ArrowDown");
    await p.getByRole("tabpanel", { name: "Editor" }).waitFor();
    assert.equal(await p.locator("select").count(), 0);
    await p.getByLabel("Spell check prose").click();
    await tab("Default editor").click();
    if (process.platform === "darwin") {
      await p.getByText(/In Finder, choose Get Info/).waitFor();
    } else {
      await p
        .getByRole("button", { name: "Open default apps settings" })
        .waitFor();
    }
    await p.keyboard.press("End");
    await p.getByRole("tabpanel", { name: "About" }).waitFor();
    await p.getByText("Version 1.2.3").waitFor();
    const status = p.locator('[role="status"]');
    await p.getByRole("button", { name: "Check for updates" }).click();
    await status.filter({ hasText: "Markus is up to date." }).waitFor();
    assert.ok((await p.evaluate(() => window.log)).includes("update"));
    await p.evaluate(() => (window.updateStatus = "downloading"));
    await p.getByRole("button", { name: "Check for updates" }).click();
    await status.filter({ hasText: "Downloading an update" }).waitFor();
    await p.evaluate(() => (window.updateFail = true));
    await p.getByRole("button", { name: "Check for updates" }).click();
    await status.filter({ hasText: "Could not check for updates" }).waitFor();
    assert.equal(await p.locator(".notice").count(), 0);
    await p.evaluate(() => {
      window.updateFail = false;
      window.updateStatus = "";
    });
    await p.getByRole("button", { name: "Release notes on GitHub" }).click();
    assert.ok((await p.evaluate(() => window.log)).includes("link"));
    await tab("Editor").click();
    assert.equal(await p.getByLabel("Spell check prose").isChecked(), false);
    await p.keyboard.press("Escape");
    await p.waitForSelector(".ProseMirror:focus");
    await p.keyboard.type("!");
    assert.match(await p.locator(".ProseMirror h1").innerText(), /updated!$/);
    await p.keyboard.press("ControlOrMeta+z");
    assert.doesNotMatch(await p.locator(".ProseMirror h1").innerText(), /!$/);
    await p.keyboard.press("ControlOrMeta+Shift+z");
    await p.click('[title="Toggle Markdown"]');
    await p.waitForSelector(".cm-content");
    assert.match(await p.locator(".cm-content").innerText(), /updated/);
    const markColor = () =>
      p.evaluate(() => {
        const s = [...document.querySelectorAll(".cm-line span")].find(
          (e) => e.textContent === "#",
        );
        return s && getComputedStyle(s).color;
      });
    const midnightMark = await markColor();
    assert.notEqual(midnightMark, "rgb(64, 71, 64)");
    assert.equal(midnightMark, "rgb(168, 175, 255)");
    await p.keyboard.press(
      process.platform === "darwin" ? "Meta+ArrowDown" : "Control+End",
    );
    await p.keyboard.type("Recovery");
    await p.waitForTimeout(1250);
    assert.match(
      await p.evaluate(() => window.session.docs[0].text),
      /Recovery/,
    );
    assert.ok(
      (await p.evaluate(() => window.session.docs[0].text)).startsWith(
        "---\nname: trail-planner\ndescription: Plan a day hike\n---\n",
      ),
    );
    await p.keyboard.press("ControlOrMeta+f");
    await p.fill("#find", "ridge");
    await p.press("#find", "Enter");
    await p.waitForSelector(".found");
    await p.keyboard.press("Escape");
    await p.click('[title="Settings…"]');
    await p.selectOption("select", "Sage");
    await p.selectOption("select", "Paper");
    await p.waitForSelector('html[data-theme="Paper"]');
    assert.equal(
      await p
        .locator(".shell")
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgb(255, 246, 232)",
    );
    assert.equal(await markColor(), "rgb(160, 45, 18)");
    await p.setViewportSize({ width: 680, height: 440 });
    await tab("Editor").click();
    await p.getByLabel("Show line numbers").click();
    await tab("About").click();
    await p.getByText("Version 1.2.3").waitFor();
    assert.equal(
      await p
        .locator(".settings")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
      true,
    );
    await tab("Feedback").click();
    await p
      .getByRole("button", { name: "Report a bug" })
      .scrollIntoViewIfNeeded();
    assert.equal(
      await p
        .locator(".settings")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
      true,
    );
    await p.click('[title="Close settings"]');
    await p.waitForSelector(".cm-content:focus");
    await p.keyboard.type("!");
    assert.match(
      await p.locator(".cm-content").innerText(),
      /Follow the ! to the lake/,
    );
    await p.keyboard.press("ControlOrMeta+z");
    assert.match(
      await p.locator(".cm-content").innerText(),
      /Follow the ridge to the lake/,
    );
    await p.setViewportSize({ width: 1200, height: 780 });
    await p.click('[title="Toggle Markdown"]');
    await p.waitForSelector(".ProseMirror");
    assert.match(await p.locator(".ProseMirror").innerText(), /Recovery/);
    const ratio = () =>
      p.evaluate(() => {
        const a = document.querySelector("article");
        const w = document.getElementById("write");
        const cs = getComputedStyle(a);
        const inner =
          a.clientWidth -
          parseFloat(cs.paddingLeft) -
          parseFloat(cs.paddingRight);
        return w.getBoundingClientRect().width / inner;
      });
    for (const width of [1600, 2000]) {
      await p.setViewportSize({ width, height: 780 });
      assert.ok(Math.abs((await ratio()) - 0.75) < 0.01);
      assert.ok(
        await p
          .locator("article")
          .evaluate((el) => el.scrollWidth <= el.clientWidth),
      );
    }
    await p.setViewportSize({ width: 1200, height: 780 });
    await p.evaluate(() => window.command("Close Folder"));
    await p.keyboard.press("ControlOrMeta+f");
    await p.waitForSelector("main #find");
    await p.fill("#find", "updated");
    await p.press("#find", "Enter");
    await p.waitForSelector('.bar small:has-text("1 of 1")');
    await p.keyboard.press("Escape");
    await p.evaluate(() => window.command("Export HTML"));
    const html = await p.evaluate(() => window.exported);
    assert.match(html, /Recovery/);
    assert.match(html, /Plan a day hike/);
    assert.match(html, /#write li > p/);
    assert.doesNotMatch(html.split("<body>")[1], /contenteditable="true"/);
    await p.keyboard.press("F11");
    await p.waitForSelector(".shell.full");
    await p.keyboard.press("Escape");
    await p.waitForSelector(".shell:not(.full)");
    await p.waitForFunction(
      () =>
        window.session?.theme === "Paper" &&
        !window.session.docs[0].raw &&
        window.session.root === "",
    );
    await p.addInitScript(
      (session) => {
        window.session = session;
      },
      await p.evaluate(() => window.session),
    );
    await p.reload();
    await p.waitForSelector('html[data-theme="Paper"] .shiki.github-light');
    await p.route("**/sample-*.css", (route) =>
      route.fulfill({
        contentType: "text/css",
        body: ":root { --bg-color: #dedee0; --text-color: #4b4b4e; } #write { max-width:680px } #write { line-height: 1.8 }",
      }),
    );
    await p.click('[title^="Settings"]');
    await p.getByRole("button", { name: /Import theme ZIP/ }).click();
    await p.waitForFunction(
      () =>
        getComputedStyle(document.querySelector(".shell")).backgroundColor ===
        "rgb(222, 222, 224)",
    );
    assert.equal(await p.locator("select").inputValue(), "zip-Light");
    assert.equal(await p.locator('option[value^="zip-"]').count(), 2);
    // #42: a zip theme's own line height wins over the default.
    assert.ok(
      Math.abs(
        (await p.evaluate(() => {
          const cs = getComputedStyle(document.getElementById("write"));
          return parseFloat(cs.lineHeight) / parseFloat(cs.fontSize);
        })) - 1.8,
      ) <= 0.01,
      "zip theme line height",
    );
    await p.selectOption("select", "Midnight");
    await p.waitForSelector('link[href^="/sample-"]', { state: "detached" });
    assert.equal(await p.locator('header [title="Save"]').count(), 0);
    await p.click('[title="Close settings"]');
    await p.waitForSelector(".ProseMirror");
    await p.waitForSelector(".filename b");
    assert.equal(await p.locator('header [title="Save"]').count(), 1);
    await p.click('header [title="Save"]');
    await p.waitForSelector(".filename b", { state: "detached" });
    assert.equal(await p.locator('header [title="Save"]').count(), 0);
    const last = () => p.evaluate(() => window.saved.at(-1));
    let sv = await last();
    assert.equal(sv.path, "/Trips/Trail planner.md");
    assert.equal(sv.as, false);
    await p.evaluate(() => window.command("New"));
    await p.click(".ProseMirror");
    await p.keyboard.type("Draft notes");
    await p.waitForSelector(".item .save");
    assert.equal(await p.locator(".item .save").count(), 1);
    await p.locator(".file", { hasText: "Trail planner" }).click();
    await p.click(".item .save");
    await p.waitForFunction(() => !document.querySelector(".item .save"));
    sv = await last();
    assert.equal(sv.as, false);
    assert.ok(!sv.path);
    assert.ok(sv.others.includes("/Trips/Trail planner.md"));
    assert.equal(await p.locator(".filename").innerText(), "Untitled.md");
    await p.click(".ProseMirror");
    await p.keyboard.press("ControlOrMeta+End");
    await p.keyboard.type(" more");
    await p.locator(".file", { hasText: "Trail planner" }).click();
    await p.click(".item .save");
    await p.waitForFunction(() => !document.querySelector(".item .save"));
    sv = await last();
    assert.equal(sv.path, "/Trips/Untitled.md");
    assert.equal(await p.locator(".filename").innerText(), "Trail planner.md");
    // Discard a saved file's edits
    await p.locator(".ProseMirror p").first().click();
    await p.keyboard.press("End");
    await p.keyboard.type(" zzedit");
    await p.waitForSelector(".filename b");
    await p.waitForSelector('header [title="Save"]');
    await p.waitForSelector('header [title="Discard Changes"]');
    await p.click('header [title="Discard Changes"]');
    await p.waitForSelector("dialog.confirm[open]");
    assert.equal(
      await p.evaluate(() => document.activeElement?.textContent),
      "Cancel",
    );
    // Themed with the active theme's panel colour
    assert.match(
      await p.evaluate(
        () => getComputedStyle(document.querySelector("dialog.confirm")).backgroundColor,
      ),
      /^rgb\(/,
    );
    // Escape cancels without touching other state
    await p.keyboard.press("Escape");
    await p.waitForSelector("dialog.confirm", { state: "detached" });
    assert.match(await p.locator(".ProseMirror").innerText(), /zzedit/);
    assert.equal(await p.locator(".shell.full").count(), 0);
    // Cancel button
    await p.click('header [title="Discard Changes"]');
    await p.waitForSelector("dialog.confirm[open]");
    await p.click("dialog.confirm button >> nth=0");
    await p.waitForSelector("dialog.confirm", { state: "detached" });
    assert.match(await p.locator(".ProseMirror").innerText(), /zzedit/);
    // Backdrop click cancels
    await p.click('header [title="Discard Changes"]');
    await p.waitForSelector("dialog.confirm[open]");
    await p.mouse.click(5, 5);
    await p.waitForSelector("dialog.confirm", { state: "detached" });
    assert.match(await p.locator(".ProseMirror").innerText(), /zzedit/);
    // Discard
    await p.click('header [title="Discard Changes"]');
    await p.waitForSelector("dialog.confirm[open]");
    await p.click("dialog.confirm button.danger");
    await p.waitForSelector(".filename b", { state: "detached" });
    assert.ok(
      await p.evaluate(
        () => !window.log.includes("discard") && !window.log.includes("closeDoc"),
      ),
    );
    assert.doesNotMatch(await p.locator(".ProseMirror").innerText(), /zzedit/);
    assert.ok(
      await p.evaluate(() =>
        window.session.docs.every((d) => !d.text.includes("zzedit")),
      ),
    );
    assert.equal(await p.locator('header [title="Discard Changes"]').count(), 0);
    assert.equal(await p.locator('header [title="Save"]').count(), 0);
    // Discard a draft from the sidebar
    await p.evaluate(() => window.command("New"));
    await p.click(".ProseMirror");
    await p.keyboard.type("Throwaway");
    await p.waitForSelector(".item .discard");
    const rows = await p.locator(".item").count();
    await p.click(".item.unsaved .discard");
    await p.waitForSelector("dialog.confirm[open]");
    assert.match(
      await p.locator("dialog.confirm h2").innerText(),
      /^Discard Untitled( \d+)?\?$/,
    );
    await p.click("dialog.confirm button.danger");
    await p.waitForFunction((n) => document.querySelectorAll(".item").length < n, rows);
    assert.ok(
      await p.evaluate(() =>
        window.session.docs.every((d) => !d.text.includes("Throwaway")),
      ),
    );
    // Settings mode ignores the command
    await p.click('header [title="Settings…"]');
    await p.keyboard.type("");
    await p.evaluate(() => window.command("Discard Changes"));
    assert.equal(await p.locator("dialog.confirm").count(), 0);
    await p.click('[title="Close settings"]');
    await p.click(".ProseMirror");
    await p.keyboard.type("x");
    await p.locator(".file", { hasText: "Untitled" }).click();
    await p.click(".ProseMirror");
    await p.keyboard.type(" dirty");
    await p.evaluate(() => (window.log = []));
    await p.locator(".item", { hasText: "Untitled" }).locator(".remove").click();
    await p.waitForSelector("dialog.confirm[open]");
    // No stacking while open
    await p.keyboard.press("Control+w");
    assert.equal(await p.locator("dialog[open]").count(), 1);
    await p.click("dialog.confirm button >> nth=0");
    await p.waitForSelector("dialog.confirm", { state: "detached" });
    assert.equal(await p.locator(".file").count(), 2);
    await p.locator(".item", { hasText: "Untitled" }).locator(".remove").click();
    await p.waitForSelector("dialog.confirm[open]");
    await p.click("dialog.confirm button.danger");
    await p.waitForFunction(() => window.session.docs.length === 1);
    await p.locator("aside").waitFor({ state: "detached" });
    assert.equal(await p.locator("header .update").count(), 0);
    const icons = ["Toggle Markdown", "Full Screen", "Settings…"];
    const xs = async () =>
      Promise.all(
        icons.map(
          async (t) =>
            (await p.locator(`header [title="${t}"]`).boundingBox()).x,
        ),
      );
    const before = await xs();
    await p.evaluate(() => window.command("update-ready"));
    await p.waitForSelector("header .update");
    assert.equal(await p.locator("header .update").innerText(), "Update");
    const after = await xs();
    before.forEach((x, i) => assert.ok(Math.abs(after[i] - x) < 1));
    const pill = (await p.locator("header .update").boundingBox()).x;
    assert.ok(pill < after[0]);
    assert.ok(
      await p.evaluate(() =>
        document
          .querySelector("header .filename")
          .nextElementSibling.classList.contains("update"),
      ),
    );
    await p.evaluate(() => window.command("Settings…"));
    await p.waitForSelector('[title="Close settings"]');
    assert.equal(await p.locator("header .update").count(), 1);
    assert.ok(
      await p.evaluate(() =>
        document
          .querySelector("header .filename")
          .nextElementSibling.classList.contains("update"),
      ),
    );
    await p.click('[title="Close settings"]');
    await p.evaluate(() => window.command("Full Screen"));
    await p.waitForSelector(".shell.full");
    assert.equal(await p.locator("header .update").count(), 1);
    await p.evaluate(() => window.command("Full Screen"));
    await p.waitForSelector(".shell:not(.full)");
    await p.evaluate(() => {
      window.failPersist = true;
      window.log = [];
    });
    await p.click("header .update");
    await p.waitForSelector(".notice");
    assert.ok(!(await p.evaluate(() => window.log.includes("install"))));
    assert.equal(await p.locator("header .update").innerText(), "Update");
    assert.equal(await p.locator("header .update").isDisabled(), false);
    await p.click(".notice button");
    await p.evaluate(() => {
      window.failPersist = false;
      window.log = [];
    });
    await p.click("header .update");
    await p.waitForFunction(() => window.installed);
    const log = await p.evaluate(() => window.log);
    assert.ok(log.indexOf("persist") >= 0);
    assert.ok(log.indexOf("persist") < log.indexOf("install"));
    {
      const n = await browser.newPage({ viewport: { width: 1200, height: 780 } });
      n.on("pageerror", console.error);
      n.setDefaultTimeout(5000);
      await n.addInitScript(() => {
        const note =
          "# What's New in Markus 9.9.9\n\n## Markus 9.9.9\n\n### What's Changed\n\n* Thing in [PR 30](https://github.com/ianlee74/markus/pull/30)\n\n[All releases on GitHub](https://github.com/ianlee74/markus/releases)\n";
        window.markus = {
          mac: false,
          listen: (f) => (window.command = f),
          persist: (s) => {
            window.session = structuredClone(s);
            return "";
          },
          call: async (a) => {
            (window.log ||= []).push(a);
            if (a === "start")
              return {
                s: {
                  docs: [
                    {
                      id: "1",
                      path: "/Trips/A.md",
                      time: 1,
                      text: "# A\n",
                      base: "# A\n",
                      raw: false,
                    },
                  ],
                  active: "1",
                  root: "",
                },
                files: [],
              };
            if (a === "notes") return { version: "9.9.9", text: note };
            if (a === "scan") return [];
            if (a === "read") return { text: "# A\n", time: 1 };
            if (a === "base") return "markasset://test/";
          },
        };
      });
      await n.goto(server.resolvedUrls.local[0]);
      await n.waitForSelector(".ProseMirror a");
      assert.equal(
        (await n.locator(".filename").innerText()).trim(),
        "What's New in Markus 9.9.9",
      );
      for (const sel of [
        ".filename b",
        'header [title="Save"]',
        'header [title="Discard Changes"]',
      ])
        assert.equal(await n.locator(sel).count(), 0, sel);
      assert.equal(await n.locator(".file").count(), 2);
      await n.waitForFunction(() => window.session);
      assert.equal(
        await n.evaluate(() => window.session.docs.some((d) => d.notes)),
        false,
      );
      await n.locator(".ProseMirror a").first().click();
      assert.ok(await n.evaluate(() => window.log.includes("link")));
      await n.click(".ProseMirror h3");
      await n.keyboard.press("End");
      await n.keyboard.type(" edited");
      await n.waitForSelector(".filename b");
      await n.waitForFunction(() => window.session.docs.some((d) => d.notes));
      await n.close();
    }
    {
      // Document templates (#40), on a clean page with template stubs.
      const t = await browser.newPage({ viewport: { width: 1200, height: 780 } });
      t.on("pageerror", console.error);
      t.setDefaultTimeout(5000);
      await t.addInitScript(() => {
        const text = "# Trail planner\n\nFollow the ridge.\n";
        window.templateCalls = [];
        window.markus = {
          mac: navigator.platform.startsWith("Mac"),
          listen: (f) => (window.command = f),
          persist: (s) => {
            window.session = structuredClone(s);
            return "";
          },
          call: async (a, b, c, d) => {
            (window.log ||= []).push(a);
            if (a === "start")
              return {
                s: {
                  docs: [
                    {
                      id: "1",
                      path: "/Trips/Trail planner.md",
                      time: 1,
                      text,
                      base: text,
                      raw: false,
                    },
                  ],
                  active: "1",
                  root: "",
                },
                files: [],
              };
            if (a === "template") {
              if (window.templateFail) throw Error("Unknown template.");
              return "{{current date}} Dev Journal\n\n# Tasks\n- \n";
            }
            if (a === "saveTemplate") {
              window.templateCalls.push([b, c, d]);
              return window.templateCalls.length === 1
                ? { exists: true }
                : { file: b + ".md" };
            }
            if (a === "save") {
              (window.saved ||= []).push({ path: b.path, as: c });
              return { path: "/Trips/Journal.md", time: 2 };
            }
            if (a === "scan") return [];
            if (a === "read") return { text, time: 1 };
            if (a === "base") return "markasset://test/";
          },
        };
      });
      await t.goto(server.resolvedUrls.local[0]);
      await t.waitForSelector(".ProseMirror");
      const calls = () => t.evaluate(() => window.templateCalls);
      // Save As Template…: prefilled name, replace prompt, document unchanged.
      await t.evaluate(() => void window.command("Save As Template…"));
      await t.waitForSelector("dialog.confirm[open]");
      assert.equal(
        await t.locator("dialog.confirm h2").innerText(),
        "Save as template",
      );
      const field = t.getByLabel("Template name");
      assert.equal(await field.inputValue(), "Trail planner");
      assert.equal(
        await t.evaluate(() => document.activeElement?.id),
        "confirm-input",
      );
      await t.click("dialog.confirm button.primary");
      await t.waitForSelector(
        'dialog.confirm h2:has-text("Replace template \\"Trail planner\\"?")',
      );
      assert.equal(await field.count(), 0);
      assert.match(
        await t.locator("dialog.confirm p").innerText(),
        /The existing template will be overwritten\./,
      );
      await t.click("dialog.confirm button.danger");
      await t.waitForSelector("dialog.confirm", { state: "detached" });
      await t.waitForFunction(() => window.templateCalls.length === 2);
      const doc = "# Trail planner\n\nFollow the ridge.\n";
      assert.deepEqual(await calls(), [
        ["Trail planner", doc, false],
        ["Trail planner", doc, true],
      ]);
      assert.equal(await t.locator(".filename b").count(), 0);
      assert.equal(await t.locator(".filename").innerText(), "Trail planner.md");
      // An invalid name keeps the dialog open; Cancel saves nothing.
      await t.evaluate(() => void window.command("Save As Template…"));
      await t.waitForSelector("dialog.confirm[open]");
      await field.fill("a/b");
      await field.press("Enter");
      await t
        .locator("dialog.confirm .error")
        .filter({ hasText: "Template names can't be empty" })
        .waitFor();
      assert.equal(await t.locator("dialog.confirm[open]").count(), 1);
      await field.fill("CON");
      assert.equal(await t.locator("dialog.confirm .error").count(), 0);
      await t.click("dialog.confirm button.primary");
      await t
        .locator("dialog.confirm .error")
        .filter({ hasText: "That name is reserved by Windows." })
        .waitFor();
      await t.click("dialog.confirm button >> nth=0");
      await t.waitForSelector("dialog.confirm", { state: "detached" });
      assert.equal((await calls()).length, 2);
      // New from Template opens a dirty Untitled draft with the date filled in.
      const today = await t.evaluate(() => {
        const d = new Date(),
          p = (n) => String(n).padStart(2, "0");
        return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
      });
      await t.evaluate(() => window.command("New from Template", ["Dev Journal.md"]));
      await t.waitForFunction(() => window.session?.docs.length === 2);
      const made = await t.evaluate(() => {
        const s = window.session,
          d = s.docs.find((x) => x.id === s.active);
        return { path: d.path, text: d.text, base: d.base };
      });
      // The document saved as a template kept its path and baseline.
      assert.deepEqual(
        await t.evaluate(() => {
          const d = window.session.docs[0];
          return { path: d.path, text: d.text, base: d.base };
        }),
        { path: "/Trips/Trail planner.md", text: doc, base: doc },
      );
      assert.equal(made.path, "");
      assert.equal(made.base, "");
      assert.ok(made.text.startsWith(today + " Dev Journal"), made.text);
      assert.match(made.text, /# Tasks/);
      assert.doesNotMatch(made.text, /\{\{/);
      assert.match(await t.locator(".filename").innerText(), /Untitled 1/);
      await t.locator(".filename b").waitFor();
      await t.keyboard.press("ControlOrMeta+s");
      await t.waitForFunction(() => window.saved?.length === 1);
      assert.deepEqual(await t.evaluate(() => window.saved[0]), {
        path: "",
        as: false,
      });
      // A failed read shows the notice and creates nothing.
      await t.evaluate(() => (window.templateFail = true));
      await t.evaluate(() => window.command("New from Template", ["Gone.md"]));
      await t.locator(".notice", { hasText: "Unknown template." }).waitFor();
      assert.equal(await t.evaluate(() => window.session.docs.length), 2);
      // Ctrl+N still opens a blank document.
      await t.keyboard.press("ControlOrMeta+n");
      await t.waitForFunction(() => window.session.docs.length === 3);
      assert.equal(
        await t.evaluate(() => {
          const s = window.session;
          return s.docs.find((x) => x.id === s.active).text;
        }),
        "",
      );
      await t.close();
    }
    {
      // Images (#46): paste, drop and Insert → Image, on a clean page.
      const im = await browser.newPage({ viewport: { width: 1200, height: 780 } });
      im.on("pageerror", console.error);
      im.setDefaultTimeout(5000);
      await im.addInitScript(() => {
        const text =
          "# Trail planner\n\nFollow the ridge to the lake.\n\nSecond paragraph here.\n";
        window.images = [];
        window.picks = [];
        window.markus = {
          mac: navigator.platform.startsWith("Mac"),
          listen: (f) => (window.command = f),
          persist: (s) => {
            window.session = structuredClone(s);
            return "";
          },
          call: async (a, b, c, d) => {
            (window.log ||= []).push(a);
            if (a === "start")
              return {
                s: {
                  docs: [
                    {
                      id: "1",
                      path: "/Trips/Trail planner.md",
                      time: 1,
                      text,
                      base: text,
                      raw: false,
                    },
                  ],
                  active: "1",
                  root: "",
                },
                files: [],
              };
            if (a === "image") {
              window.images.push({
                path: b,
                bytes: Array.from(new Uint8Array(c)),
                name: d,
              });
              return d
                ? { src: "assets/" + d.replace(/ /g, "-"), alt: d.replace(/\.[^.]*$/, "") }
                : { src: "assets/image-20261221-093005.png", alt: "Image" };
            }
            if (a === "pickImage") {
              window.picks.push(b);
              return [
                { src: "assets/one.png", alt: "one" },
                { src: "assets/two.gif", alt: "two" },
              ];
            }
            if (a === "save") {
              (window.saved ||= []).push(b.path);
              if (window.cancelSave) return;
              return { path: "/Trips/Saved.md", time: 2 };
            }
            if (a === "scan") return [];
            if (a === "read") return { text, time: 1 };
            if (a === "base") return "markasset://test/";
          },
        };
      });
      await im.goto(server.resolvedUrls.local[0]);
      await im.waitForSelector(".ProseMirror");
      const docText = () =>
        im.evaluate(() => {
          const s = window.session;
          return s?.docs.find((x) => x.id === s.active).text ?? "";
        });
      const waitText = (re) =>
        im
          .waitForFunction((src) => {
            const s = window.session;
            const d = s?.docs.find((x) => x.id === s.active);
            return d && new RegExp(src).test(d.text);
          }, re.source)
          .catch(async (e) => {
            console.log(JSON.stringify(await docText()));
            throw e;
          });
      // Paste a file event into the editor (focused element gets the event).
      const paste = (files, plain) =>
        im.evaluate(
          ([files, plain]) => {
            const dt = new DataTransfer();
            for (const f of files)
              dt.items.add(new File([new Uint8Array(f.bytes)], f.name, { type: f.type }));
            if (plain) dt.setData("text/plain", plain);
            (document.activeElement || document.body).dispatchEvent(
              new ClipboardEvent("paste", {
                clipboardData: dt,
                bubbles: true,
                cancelable: true,
              }),
            );
          },
          [files, plain],
        );
      await im.click(".ProseMirror h1");
      await im.keyboard.press("End");
      // An image file keeps its name and bytes.
      await paste([{ name: "lake view.jpg", type: "image/jpeg", bytes: [1, 2, 3] }]);
      await im.waitForFunction(() => window.images.length === 1);
      assert.deepEqual(await im.evaluate(() => window.images[0]), {
        path: "/Trips/Trail planner.md",
        bytes: [1, 2, 3],
        name: "lake view.jpg",
      });
      await waitText(/!\[lake view\]\(assets\/lake-view\.jpg\)/);
      // A raw clipboard bitmap (Chromium's "image.png") is sent with no name.
      await paste([{ name: "image.png", type: "image/png", bytes: [9, 8, 7] }]);
      await im.waitForFunction(() => window.images.length === 2);
      assert.equal(await im.evaluate(() => window.images[1].name), "");
      assert.deepEqual(await im.evaluate(() => window.images[1].bytes), [9, 8, 7]);
      await waitText(/!\[Image\]\(assets\/image-20261221-093005\.png\)/);
      // Plain text pastes as usual, with no image call.
      await paste([], "plainpasted");
      await waitText(/plainpasted/);
      assert.equal(await im.evaluate(() => window.images.length), 2);
      // Dropping an image file inserts it where it lands.
      const pt = await im.evaluate(() => {
        const root = document.querySelector("#write");
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = walk.nextNode())) if (n.data.includes("paragraph here")) break;
        const i = n.data.indexOf("here");
        const r = document.createRange();
        r.setStart(n, i);
        r.setEnd(n, i + 4);
        const b = r.getBoundingClientRect();
        return { x: b.left + 1, y: b.top + b.height / 2 };
      });
      const drop = (files) =>
        im.evaluate(
          ([files, pt]) => {
            const dt = new DataTransfer();
            for (const f of files)
              dt.items.add(new File([new Uint8Array([5])], f.name, { type: f.type }));
            const target = document.elementFromPoint(pt.x, pt.y);
            const init = {
              dataTransfer: dt,
              clientX: pt.x,
              clientY: pt.y,
              bubbles: true,
              cancelable: true,
            };
            const over = new DragEvent("dragover", init);
            target.dispatchEvent(over);
            const ev = new DragEvent("drop", init);
            target.dispatchEvent(ev);
            return { over: over.defaultPrevented, drop: ev.defaultPrevented };
          },
          [files, pt],
        );
      // A non-image file is left to the editor.
      await drop([{ name: "notes.pdf", type: "application/pdf" }]);
      await im.waitForTimeout(100);
      assert.equal(await im.evaluate(() => window.images.length), 2);
      assert.doesNotMatch(await docText(), /notes/);
      const dropped = await drop([{ name: "drop.png", type: "image/png" }]);
      assert.deepEqual(dropped, { over: true, drop: true });
      await waitText(/Second paragraph !\[drop\]\(assets\/drop\.png\)here\./);
      assert.equal(await im.evaluate(() => window.images[2].name), "drop.png");
      // Insert → Image opens the picker and inserts every chosen image.
      await im.evaluate(() => window.command("Image"));
      await waitText(/!\[one\]\(assets\/one\.png\) !\[two\]\(assets\/two\.gif\)/);
      assert.deepEqual(await im.evaluate(() => window.picks), ["/Trips/Trail planner.md"]);
      assert.doesNotMatch(await docText(), /assets\/image\.png/);
      // Source view: paste inserts the Markdown text.
      await im.click('[title="Toggle Markdown"]');
      await im.waitForSelector(".cm-content");
      await im.click(".cm-content");
      await im.keyboard.press("ControlOrMeta+End");
      await paste([{ name: "raw shot.webp", type: "image/webp", bytes: [4] }]);
      await im
        .locator(".cm-content", { hasText: "![raw shot](assets/raw-shot.webp)" })
        .waitFor();
      await im.keyboard.press("ControlOrMeta+/");
      await im.waitForSelector(".ProseMirror");
      // Settings open: Insert → Image does nothing.
      await im.evaluate(() => window.command("Settings…"));
      await im.waitForSelector('[title="Close settings"]');
      await im.evaluate(() => window.command("Image"));
      await im.waitForTimeout(100);
      assert.equal(await im.evaluate(() => window.picks.length), 1);
      await im.click('[title="Close settings"]');
      await im.waitForSelector(".ProseMirror");
      // An untitled document asks to save first; cancelling picks nothing.
      await im.evaluate(() => {
        window.cancelSave = true;
        window.command("New");
      });
      await im.waitForFunction(() => window.session?.docs.length === 2);
      await im.waitForSelector(".ProseMirror");
      await im.evaluate(() => window.command("Image"));
      await im.waitForFunction(() => window.saved?.length === 1);
      await im.waitForTimeout(100);
      assert.equal(await im.evaluate(() => window.picks.length), 1);
      assert.equal(
        await im.evaluate(() => window.log.filter((x) => x === "pickImage").length),
        1,
      );
      await im.close();
    }
    {
      // Selection highlight (#48): the code view's selection is visible on the
      // active row and matches the rendered view, on a clean page.
      const sp = await browser.newPage({ viewport: { width: 1200, height: 780 } });
      sp.on("pageerror", console.error);
      sp.setDefaultTimeout(5000);
      await sp.addInitScript(() => {
        const text =
          "Firstmountainword\n\nSecondwaterfallword\n\nThirdwildernessword";
        window.markus = {
          mac: navigator.platform.startsWith("Mac"),
          listen: (f) => (window.command = f),
          persist: () => "",
          call: async (a) => {
            if (a === "start")
              return {
                s: {
                  docs: [
                    { id: "1", path: "/Trips/Words.md", time: 1, text, base: text, raw: false },
                  ],
                  active: "1",
                  root: "",
                  theme: sessionStorage.theme || "Midnight",
                },
                themes: [
                  { id: "zip-Pick", packageId: "pick", name: "Pick", url: "/pick.css" },
                ],
                files: [],
              };
            if (a === "scan") return [];
            if (a === "read") return { text, time: 1 };
            if (a === "base") return "markasset://test/";
          },
        };
      });
      await sp.route("**/pick.css", (route) =>
        route.fulfill({
          contentType: "text/css",
          body: ":root { --bg-color: #dedee0; --text-color: #4b4b4e; } ::selection { background: rgb(200, 40, 40) }",
        }),
      );
      await sp.goto(server.resolvedUrls.local[0]);
      const openTheme = async (theme) => {
        await sp.evaluate((t) => (sessionStorage.theme = t), theme);
        await sp.reload();
        await sp.waitForSelector(`html[data-theme="${theme}"] .ProseMirror`);
        if (theme.startsWith("zip-"))
          await sp.waitForFunction(
            () =>
              getComputedStyle(document.querySelector(".shell")).backgroundColor ===
              "rgb(222, 222, 224)",
          );
      };
      const wordBox = (word) =>
        sp.evaluate((word) => {
          const root = document.querySelector(".cm-content, #write");
          const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          let n;
          while ((n = walk.nextNode())) {
            const i = n.data.indexOf(word);
            if (i < 0) continue;
            const r = document.createRange();
            r.setStart(n, i);
            r.setEnd(n, i + word.length);
            const b = r.getBoundingClientRect();
            return { x: b.left, y: b.top, width: b.width, height: b.height };
          }
          throw Error("no word " + word);
        }, word);
      // The color painted behind a word: the most common pixel in its box.
      // Computed styles would miss a selection that something else covers.
      const wordColor = async (word) => {
        const png = await sp.screenshot({ clip: await wordBox(word) });
        return sp.evaluate(async (b64) => {
          const img = new Image();
          img.src = "data:image/png;base64," + b64;
          await img.decode();
          const c = document.createElement("canvas");
          c.width = img.width;
          c.height = img.height;
          const g = c.getContext("2d");
          g.drawImage(img, 0, 0);
          const px = g.getImageData(0, 0, c.width, c.height).data;
          const seen = {};
          for (let i = 0; i < px.length; i += 4) {
            const k = px[i] + "," + px[i + 1] + "," + px[i + 2];
            seen[k] = (seen[k] || 0) + 1;
          }
          return Object.entries(seen)
            .sort((a, b) => b[1] - a[1])[0][0]
            .split(",")
            .map(Number);
        }, png.toString("base64"));
      };
      const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 2);
      const middle = async (word) => {
        const b = await wordBox(word);
        return [b.x + b.width / 2, b.y + b.height / 2];
      };
      const selectWord = async (word) => {
        await sp.mouse.dblclick(...(await middle(word)));
        await sp.waitForFunction((w) => getSelection().toString().trim() === w, word);
      };
      // A theme variable as [r, g, b].
      const themeColor = (name) =>
        sp.evaluate((name) => {
          const el = document.createElement("i");
          el.style.color = `var(${name})`;
          document.body.append(el);
          const c = getComputedStyle(el).color;
          el.remove();
          return c.match(/[\d.]+/g).map(Number);
        }, name);
      const activeRow = () =>
        sp.evaluate(() => {
          const el = document.querySelector(".cm-activeLine");
          const c = getComputedStyle(el).backgroundColor;
          return { text: el.textContent, background: c.match(/[\d.]+/g).map(Number) };
        });
      const word = "Secondwaterfallword",
        last = "Thirdwildernessword";
      // Select a word in each view: it must show, and look the same in both.
      const bothViews = async (theme) => {
        await openTheme(theme);
        await selectWord(word);
        const rendered = await wordColor(word);
        await sp.click('[title="Toggle Markdown"]');
        await sp.waitForSelector(".cm-content");
        const sel = await themeColor("--sel");
        await sp.mouse.click(...(await middle(word)));
        const caret = await wordColor(word);
        assert.ok(same(caret, sel), `${theme}: caret row is ${caret}, not --sel ${sel}`);
        await selectWord(word);
        const raw = await wordColor(word);
        assert.ok(!same(raw, sel), `${theme}: selection has the row's color ${raw}`);
        assert.ok(
          same(raw, rendered),
          `${theme}: code view ${raw}, rendered view ${rendered}`,
        );
        return raw;
      };
      let native;
      for (const theme of ["Midnight", "Sage", "Graphite", "Espresso", "Paper"])
        native = await bothViews(theme);
      // Still in Paper's code view. Select all: every row is painted alike.
      await sp.keyboard.press("ControlOrMeta+a");
      await sp.waitForFunction((w) => getSelection().toString().includes(w), last);
      assert.equal((await activeRow()).text, last);
      // CodeMirror draws neither the selection nor the caret itself.
      assert.equal(await sp.locator(".cm-selectionLayer, .cm-cursorLayer").count(), 0);
      const lastRow = await wordColor(last),
        earlierRow = await wordColor(word);
      assert.ok(same(lastRow, earlierRow), `rows ${lastRow} and ${earlierRow}`);
      assert.ok(same(lastRow, native), `select all ${lastRow}, one word ${native}`);
      // Collapsing the selection brings the row highlight back.
      const sel = await themeColor("--sel");
      await sp.keyboard.press("ArrowRight");
      await sp.waitForFunction(() => getSelection().isCollapsed);
      assert.deepEqual(await activeRow(), { text: last, background: sel });
      // The caret is the native one, in the theme's accent.
      assert.deepEqual(
        await sp.evaluate(() =>
          getComputedStyle(document.querySelector(".cm-content"))
            .caretColor.match(/[\d.]+/g)
            .map(Number),
        ),
        await themeColor("--accent"),
      );
      // Search: the current match's row stays highlighted while the box has focus.
      await sp.keyboard.press("ControlOrMeta+f");
      await sp.fill("#find", word);
      await sp.press("#find", "Enter");
      await sp.waitForSelector(".cm-content .found");
      assert.equal(await sp.evaluate(() => document.activeElement.id), "find");
      assert.deepEqual(await activeRow(), { text: word, background: sel });
      // An imported theme's ::selection colors both views.
      const themed = await bothViews("zip-Pick");
      assert.ok(!same(themed, native), `imported theme selection ${themed}`);
      await sp.close();
    }
    console.log("Renderer passed");
  } catch (e) {
    console.log((await p.locator("body").innerText()).slice(0, 600));
    throw e;
  }
} finally {
  await browser?.close();
  server.httpServer.close();
}
