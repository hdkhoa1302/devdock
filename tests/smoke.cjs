const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  const site = await require("./site.cjs")();
  try {
    const page = await browser.newPage({
      viewport: { width: 1360, height: 900 },
    });
    page.setDefaultTimeout(3500);
    const errors = [],
      requests = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(site.url);
    await page.waitForSelector("#editor");
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    page.on("request", (r) => requests.push(r.url()));
    const run = (fn) => page.evaluate(fn);
    await run(async () => {
      const eq = (a, b) => {
        if (a !== b) throw Error(JSON.stringify({ a, b }));
      };
      const ok = (v) => eq(!!v, true);
      eq(tools.size, 7);
      const md =
        "# Hello\n## Hello\n- [x] Task\n> hi\n!> Test\n```java\nfoo\n```\n| Name |\n| --- |\n| hi |\n";
      eq(markdown.stringify(markdown.parse(md).map(({ raw, ...b }) => b)), md);
      eq(
        payload('{"a": 123456789123456789, "b":[false, null]}', true),
        '{"a":123456789123456789,"b":[false,null]}',
      );
      eq(payload("<a>\n  <b>hi</b>\n</a>", true), "<a><b>hi</b></a>");
      ok(javaModel('{"user_id":1}', true, true).includes("Long user_id"));
      eq(
        bindSQL(
          "select '?', ? from users where id = ?",
          "binding parameter [1] as [VARCHAR] - [O'Neil]\nbinding parameter [2] as [INTEGER] - [8]",
        ),
        "select '?', 'O''Neil' from users where id = 8",
      );
      eq(
        inClause(
          Array.from({ length: 1001 }, (_, i) => i).join(","),
          "id",
          true,
        ).endsWith("OR id IN (1000))"),
        true,
      );
      const curl = parseCurl(
        "curl -H 'X-Key: abc' -d 'hello' 'https://example.net?q=hi'",
      );
      eq(curl.method, "POST");
      eq(curl.query[0][1], "hi");
      ok(httpClient(curl).includes('.header("X-Key", "abc")'));
      ok(convertTime("0", "+07:00").includes("07:00:00"));
      eq(
        parseTime(
          "TO_TIMESTAMP('1970-01-01 07:00:00.000', 'YYYY-MM-DD HH24:MI:SS.FF3')",
          "+07:00",
        ).getTime(),
        0,
      );
      eq(parseTime("FROM_UNIXTIME(1.5)", "UTC").getTime(), 1500);
      ok(diagram("flowchart TD\nA[One] --> B[Two]").includes("Two"));
      ok(
        diagram("sequenceDiagram\nA->>B: <script>").includes("&lt;script&gt;"),
      );
      const root = await navigator.storage.getDirectory();
      await diskFS.create(root, "test", true);
      await diskFS.write(root, "test/A.md", "alpha");
      await diskFS.write(root, "test/A.md", "beta", "alpha");
      let rejected = false;
      try {
        await diskFS.write(root, "test/A.md", "gamma", "alpha");
      } catch {
        rejected = true;
      }
      ok(rejected);
      eq((await diskFS.scan(root)).notes["test/A.md"], "beta");
      await diskFS.remove(root, "test", true);
    });
    console.log("Markdown, tools, diagrams, FS conflict checks passed");
    const click = (s) => page.click(s);
    const press = (k) => page.keyboard.press(k);
    await click("[data-action=new]");
    await page.fill("dialog input", "Demo");
    await press("Enter");
    await page.waitForSelector('#title:text("Demo")');
    await click(".edit");
    await page.keyboard.type("# Hello");
    await page.waitForSelector(".h1");
    await press("Enter");
    await page.keyboard.type("/todo");
    await page.waitForSelector("#slash");
    await press("Enter");
    await page.keyboard.type("review");
    await press("Control+s");
    await page.waitForFunction(
      () => ws.notes[path] === "# Hello\n- [ ] review" && !dirty,
    );
    await press("Control+j");
    await click('#drawer button:has-text("JWT")');
    await page.fill("#drawer textarea[name=input]", "abc");
    await click('#drawer button:text-is("SHA-256")');
    await page.waitForFunction(() =>
      document
        .querySelector("#drawer textarea[readonly]")
        .value.startsWith("ba7816bf"),
    );
    await press("Control+j");
    await press("Control+k");
    await page.fill("dialog input", "review");
    await press("Enter");
    await page.waitForSelector('#title:text("Demo")');
    await click("#title");
    await page.fill("dialog input", "Renamed");
    await page.selectOption("dialog select", "Database");
    await press("Enter");
    await page.waitForFunction(() => path === "Database/Renamed.md");
    await click("[data-action=todo]");
    await page.fill("[name=label]", "Test");
    await click(".primary");
    await click("#items input");
    await click("[data-action=settings]");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      click("[data-action=backup]"),
    ]);
    assert.equal(await download.failure(), null);
    assert.deepEqual(requests, []);
    console.log(
      "Editor, shortcuts, SHA, search, move, todo, ZIP, zero requests passed",
    );
    await page.context().setOffline(true);
    await page.reload();
    await page.waitForSelector("#editor");
    await click('.entry:has-text("Database")');
    await click('.entry:has-text("Renamed")');
    await page.waitForSelector(".todo");
    assert.equal(await page.innerText(".todo .edit"), "review");
    await click("[data-action=todo]");
    assert(await page.isChecked("#items input"));
    await press("Control+j");
    await click('#drawer button:has-text("Regex")');
    await page.fill("#drawer [name=pattern]", "\\Q.x\\E");
    await page.fill("#drawer [name=sample]", "a.x");
    await page.waitForFunction(() =>
      document
        .querySelector("#drawer textarea[readonly]")
        .value.includes("1  .x"),
    );
    await press("Control+j");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await page.waitForSelector("#editor");
    assert(await run(() => document.querySelector("main").clientWidth <= 390));
    assert.deepEqual(errors, []);
    console.log("Offline reload, IndexedDB, mobile layout passed");

    await page.context().setOffline(false);
    site.upgrade();
    await run(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await page.waitForSelector(".update", { timeout: 12000 });
    await click(".update");
    await page.waitForSelector("#editor");
    await page.setViewportSize({ width: 1280, height: 800 });
    await run(async () => {
      const root = await navigator.storage.getDirectory();
      await diskFS.write(root, "disk.md", "original");
      window.showDirectoryPicker = async () => root;
      await connect();
      if (!connected) throw Error("Permission denied");
    });
    await page.fill(".edit", "updated");
    await page.waitForFunction(() => !dirty);
    assert.equal(
      await run(async () => (await diskFS.scan(handle)).notes["disk.md"]),
      "updated",
    );
    await click("#title");
    await page.fill("dialog input", "Moved");
    await press("Enter");
    await page.waitForFunction(() => path === "Moved.md");
    assert.deepEqual(await run(async () => (await diskFS.scan(handle)).notes), {
      "Moved.md": "updated",
    });
    await page.reload();
    await page.waitForSelector('#title:text("Moved")');
    await run(async () =>
      diskFS.write(handle, "Moved.md", "external", "updated"),
    );
    await page.fill(".edit", "local");
    await page.waitForSelector('dialog:has-text("Disk save failed")');
    assert.equal(
      await run(async () => (await diskFS.scan(handle)).notes["Moved.md"]),
      "external",
    );
    assert.equal(
      await run(async () => (await storage.get("disk")).notes["Moved.md"]),
      "local",
    );
    assert.deepEqual(errors, []);
    console.log(
      "Worker update, folder autosave, move, reopen and conflict recovery passed",
    );
  } finally {
    site.stop();
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
