const view = $("#view"),
  drawer = $("#drawer"),
  modal = $("dialog"),
  statusEl = $("#status");
const nav = {
  tools: ["blocks", "Dev tools"],
  scratch: ["sticky-note", "Scratchpad"],
  todo: ["square-check-big", "Daily todo"],
  bookmarks: ["bookmark", "Bookmarks"],
  settings: ["settings", "Settings"],
};
let ws,
  settings,
  personal,
  handle,
  connected = false,
  page = "",
  path = "",
  timer,
  saveQueue = Promise.resolve(),
  dirty = false;
const collapsed = new Set(),
  mobile = matchMedia("(max-width: 760px)");
const locked = () => !!handle && !connected;
const cacheKey = () => (handle ? "disk" : "local");
const saveWorkspace = () => storage.set(cacheKey(), ws);
const fail = (e) => {
  if (e.name !== "AbortError") {
    notify(e.message);
    if (modal.open) {
      const err = $(".error", modal);
      if (err) err.textContent = e.message;
    }
  }
};
const guard =
  (fn) =>
  async (...args) => {
    try {
      return await fn(...args);
    } catch (e) {
      fail(e);
    }
  };
function status(label = "Saved") {
  statusEl.innerHTML =
    icon(label === "Saved" ? "cloud-check" : "hard-drive") + esc(label);
}
function flush() {
  clearTimeout(timer);
  const task = saveQueue.then(async () => {
    while (dirty) {
      const p = path,
        text = ws.notes[p];
      if (handle && connected) {
        ws.pending ??= { path: p, before: ws.original };
        await saveWorkspace();
        await diskFS.write(handle, p, text, ws.pending.before);
        ws.original = text;
        delete ws.pending;
      }
      await saveWorkspace();
      if (ws.notes[p] === text) {
        dirty = false;
        status();
      }
    }
  });
  saveQueue = task.catch(() => {
    status("Save failed");
    if (handle) {
      connected = false;
      if (ws.pending) {
        dirty = false;
        saveWorkspace()
          .then(() => go("", path))
          .then(() => {
            dialog(
              "Disk save failed",
              "<p>The editor is read only. Export your changes before reloading the folder from disk.</p>" +
                btn("download", "backup", "Export ZIP") +
                btn("refresh-cw", "refresh", "Reload folder"),
            );
          })
          .catch(fail);
      }
    }
  });
  return task;
}
function change(text) {
  ws.notes[path] = text;
  dirty = true;
  status("Saving…");
  clearTimeout(timer);
  timer = setTimeout(guard(flush), 300);
}
function applyTheme() {
  document.body.classList.toggle("light", settings.light);
  $("#theme").innerHTML = icon(settings.light ? "moon" : "sun");
}
function paintTree() {
  const tree = $("#tree");
  tree.innerHTML = "";
  function add(p, depth, dir) {
    const row = document.createElement("div");
    row.className = "item" + (!dir && !page && path === p ? " active" : "");
    row.style.paddingLeft = depth * 18 + "px";
    const open = !collapsed.has(p);
    row.innerHTML =
      '<button class="entry" title="' +
      esc(p) +
      '">' +
      (dir
        ? icon(open ? "chevron-down" : "chevron-right") +
          icon(open ? "folder-open" : "folder")
        : icon("file-text")) +
      "<span>" +
      esc(dir ? leaf(p) : titleOf(p)) +
      "</span></button>" +
      btn("ellipsis", "", "", dir ? "Folder options" : "Note actions");
    row.firstChild.onclick = dir
      ? () => {
          open ? collapsed.add(p) : collapsed.delete(p);
          paintTree();
        }
      : () => go("", p);
    row.lastChild.onclick = () => options(p, dir);
    tree.append(row);
  }
  function branch(dir, depth) {
    for (const p of ws.dirs.filter((x) => parent(x) === dir)) {
      add(p, depth, true);
      if (!collapsed.has(p)) branch(p, depth + 1);
    }
    for (const p of Object.keys(ws.notes).filter((x) => parent(x) === dir))
      add(p, depth, false);
  }
  branch("", 0);
  $("#disk").innerHTML =
    icon(handle ? "hard-drive" : "folder-open") +
    "<span>" +
    esc(
      handle
        ? connected
          ? handle.name
          : "Reconnect folder"
        : "Connect folder",
    ) +
    "</span>";
  $$("#nav button,.bottom button").forEach((b) =>
    b.classList.toggle("active", b.dataset.action === page),
  );
}
const go = guard(async (next, p) => {
  await flush();
  if (modal.open) modal.close();
  if (mobile.matches) document.body.classList.add("closed");
  page = next;
  if (p !== undefined) {
    path = p;
    for (let d = parent(p); d; d = parent(d)) collapsed.delete(d);
  }
  if (!Object.hasOwn(ws.notes, path)) path = Object.keys(ws.notes)[0] || "";
  if (!ws.pending) ws.original = ws.notes[path];
  paintTree();
  view.innerHTML = "";
  view.onclick = null;
  $("#scroll").scrollTop = 0;
  $("#more").hidden = !!page || !path;
  statusEl.hidden = !!page || !path;
  const name = page ? nav[page][1] : path ? titleOf(path) : "Notes";
  $("#crumb").innerHTML =
    (page
      ? icon(nav[page][0])
      : parent(path)
        ? icon("folder") + esc(parent(path).replaceAll("/", " / ")) + "<i>/</i>"
        : icon("file-text")) +
    "<span>" +
    esc(name) +
    "</span>";
  document.title = name + " · DevDock";
  if (page) {
    view.innerHTML = "<h1>" + esc(name) + "</h1>";
    return personalPage();
  }
  if (!path) {
    view.innerHTML = "<h1>No notes yet</h1>" + btn("plus", "new", "New note");
    return;
  }
  status(locked() ? "Read only" : "Saved");
  const glyph = /webhook/i.test(path)
    ? "webhook"
    : /database/i.test(path)
      ? "database"
      : /java/i.test(path)
        ? "code-xml"
        : "file-text";
  view.innerHTML =
    '<div class="glyph">' +
    icon(glyph) +
    '</div><h1 id="title" tabindex="0" title="Rename or move note">' +
    esc(name) +
    '</h1><div id="editor"></div>';
  $("#title").onclick = () => nameDialog(path);
  $("#title").onkeydown = (e) => {
    if (e.key === "Enter") nameDialog(path);
  };
  editBlocks($("#editor"), ws.notes[path], change, locked());
});
function dialog(title, content) {
  modal.innerHTML =
    '<div class="dialog-head"><strong>' +
    esc(title) +
    "</strong>" +
    btn("x", "close", "", "Close") +
    "</div>" +
    content +
    '<div class="error"></div>';
  if (!modal.open) modal.showModal();
  $("input", modal)?.focus();
}
function requireWrite() {
  if (locked()) throw Error("Reconnect the folder first");
}
function options(p, dir = false) {
  dialog(
    leaf(p),
    dir
      ? btn("file-plus-2", "child", "New note here") +
          btn("folder-plus", "sub", "New subfolder")
      : btn("pencil", "rename", "Rename or move"),
  );
  modal.insertAdjacentHTML(
    "beforeend",
    btn("trash-2", "delete", dir ? "Delete folder" : "Delete note"),
  );
  const bind = (a, fn) => {
    const b = $('[data-action="' + a + '"]', modal);
    if (b) b.onclick = fn;
  };
  bind("child", () => nameDialog("", false, p));
  bind("sub", () => nameDialog("", true, p));
  bind("rename", () => nameDialog(p));
  bind(
    "delete",
    guard(async () => {
      requireWrite();
      if (
        !confirm(
          "Delete " +
            p +
            (dir ? " and ALL contents including non-Markdown files" : "") +
            (handle ? " from disk" : "") +
            "? This cannot be undone.",
        )
      )
        return;
      await flush();
      if (handle) await diskFS.remove(handle, p, dir, ws.notes[p]);
      const keep = (x) => x !== p && !x.startsWith(p + "/");
      ws.dirs = ws.dirs.filter(keep);
      for (const key of Object.keys(ws.notes))
        if (!keep(key)) delete ws.notes[key];
      await saveWorkspace();
      await go("");
    }),
  );
}
function nameDialog(old = "", dir = false, base = parent(old || path)) {
  if (locked()) return notify("Reconnect the folder first");
  dialog(
    old ? "Rename or move" : dir ? "New folder" : "New note",
    '<form><label>Name<input required name="name" value="' +
      esc(titleOf(old)) +
      '"></label><label>Folder<select name="folder">' +
      ["", ...ws.dirs]
        .map(
          (p) =>
            '<option value="' +
            esc(p) +
            '" ' +
            (p === base ? "selected" : "") +
            ">" +
            esc(p || "Workspace root") +
            "</option>",
        )
        .join("") +
      '</select></label><button class="primary">' +
      (old ? "Save" : "Create") +
      "</button></form>",
  );
  $("input", modal).select();
  $("form", modal).onsubmit = guard(async (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    let name = data.get("name").trim();
    if (!dir) {
      name = name.replace(/\.md$/i, "");
      if (settings.naming === "kebab-case")
        name = name.toLowerCase().replace(/\s+/g, "-");
      name = validName(name) + ".md";
    }
    const p = join(data.get("folder"), validName(name));
    if (p === old) return modal.close();
    if (
      [...ws.dirs, ...Object.keys(ws.notes)].some(
        (x) => x.toLowerCase() === p.toLowerCase(),
      )
    )
      throw Error("Name already exists");
    await flush();
    if (dir) {
      if (handle) await diskFS.create(handle, p, true);
      ws.dirs.push(p);
    } else {
      const text = old ? ws.notes[old] : "";
      if (handle) {
        if (old) await diskFS.check(handle, old, text);
        await diskFS.write(handle, p, text);
        if (old) await diskFS.remove(handle, old, false, text);
      }
      ws.notes[p] = text;
      if (old) delete ws.notes[old];
    }
    collapsed.delete(parent(p));
    await saveWorkspace();
    await go("", dir ? path : p);
  });
}
async function connect(pick = false) {
  if (!window.showDirectoryPicker) return importFolder();
  const root =
    pick || !handle ? await showDirectoryPicker({ mode: "readwrite" }) : handle;
  if ((await root.requestPermission({ mode: "readwrite" })) !== "granted")
    throw Error("Folder permission required");
  await flush();
  const next = await diskFS.scan(root);
  if (
    ws.pending &&
    !confirm(
      "Discard unsaved cached edits and reload from disk? Export a ZIP first to keep them.",
    )
  )
    return;
  await storage.set("disk", next);
  await storage.set("handle", root);
  handle = root;
  ws = next;
  connected = true;
  collapsed.clear();
  await go("");
}
function importFolder() {
  const picker = document.createElement("input");
  picker.type = "file";
  picker.webkitdirectory = true;
  picker.onchange = guard(async () => {
    await flush();
    const local = (await storage.get("local")) || { dirs: [], notes: {} };
    let total = 0,
      skips = 0;
    for (const f of picker.files) {
      const p = f.webkitRelativePath;
      if (!/\.md$/i.test(p)) continue;
      if (Object.hasOwn(local.notes, p)) {
        skips++;
        continue;
      }
      for (let dir = parent(p); dir; dir = parent(dir))
        if (!local.dirs.includes(dir)) local.dirs.push(dir);
      local.notes[p] = await f.text();
      total++;
    }
    await storage.set("local", local);
    if (!handle) {
      ws = local;
      await go("");
    }
    notify(total + " imported into browser workspace, " + skips + " skipped");
  });
  picker.click();
}
function toolList(root, quick = false) {
  root.innerHTML =
    '<div class="tool-grid">' +
    [...tools.values()]
      .map(
        (t) =>
          "<button><b>" +
          icon(t.icon) +
          "</b><span><strong>" +
          esc(t.name) +
          "</strong><small>" +
          esc(t.description) +
          "</small></span>" +
          icon("chevron-right") +
          "</button>",
      )
      .join("") +
    "</div>";
  $$("button", root).forEach(
    (b, i) => (b.onclick = () => showTool([...tools.values()][i], quick)),
  );
}
function showTool(t, quick = true) {
  if (modal.open) modal.close();
  if (quick) openDrawer();
  const target = quick ? $("#toolbox") : view;
  target.innerHTML =
    '<button class="back">' +
    icon("arrow-left") +
    "All tools</button><h2>" +
    esc(t.name) +
    '</h2><section class="tool"></section>';
  $(".back", target).onclick = () => (quick ? openDrawer() : go("tools"));
  t.render($(".tool", target), { settings, notify, copy });
}
function openDrawer() {
  drawer.hidden = false;
  drawer.innerHTML =
    '<div class="dialog-head"><strong>' +
    icon("zap") +
    "Quick tools</strong>" +
    btn("x", "drawer", "", "Close drawer") +
    '</div><div id="toolbox"></div>';
  toolList($("#toolbox"), true);
}
function personalPage() {
  const save = () => storage.set("personal", personal).catch(fail);
  if (page === "tools") {
    view.insertAdjacentHTML("beforeend", '<div id="all"></div>');
    return toolList($("#all"));
  }
  if (page === "settings") {
    view.insertAdjacentHTML(
      "beforeend",
      select("dialect", "SQL dialect", ["Oracle", "MySQL"]) +
        select("naming", "Markdown filenames", ["Keep title", "kebab-case"]) +
        "<h2>Workspace</h2><p>" +
        esc(
          handle
            ? (connected ? "Connected to " : "Cached, read only · ") +
                handle.name
            : "Browser storage · IndexedDB",
        ) +
        '</p><div class="actions">' +
        btn(
          "folder-open",
          "pick",
          handle ? "Switch folder" : "Connect folder",
        ) +
        (handle
          ? btn("refresh-cw", "refresh", connected ? "Refresh" : "Reconnect") +
            btn("unplug", "disconnect", "Use browser workspace")
          : "") +
        btn("upload", "import", "Import folder") +
        btn("download", "backup", "Export ZIP") +
        "</div><p>Import adds Markdown files to browser storage. ZIP includes current notes, bookmarks, tasks, scratchpad and settings.</p>",
    );
    for (const el of $$("select", view)) {
      el.value = settings[el.name];
      el.onchange = () => {
        settings[el.name] = el.value;
        storage.set("settings", settings).catch(fail);
      };
    }
    return;
  }
  if (page === "scratch") {
    view.insertAdjacentHTML(
      "beforeend",
      area("scratch", "Saved in this browser", "Write anything…", 18),
    );
    const el = $("textarea", view);
    el.value = personal.scratch;
    el.oninput = () => {
      personal.scratch = el.value;
      save();
    };
    return;
  }
  const todo = page === "todo";
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  view.insertAdjacentHTML(
    "beforeend",
    (todo
      ? '<input type="date" value="' + date.toISOString().slice(0, 10) + '">'
      : "") +
      "<form>" +
      field("label", todo ? "Task" : "Title") +
      (todo ? "" : field("url", "URL", "https://", "url")) +
      '<button class="primary">Add</button></form><div id="items"></div>',
  );
  function render() {
    const list = todo
      ? (personal.todos[$("[type=date]", view).value] ??= [])
      : personal.bookmarks;
    const root = $("#items");
    root.innerHTML = "";
    list.forEach((item, i) => {
      const row = document.createElement("div");
      row.className = "list-row";
      row.innerHTML =
        (todo
          ? '<input type="checkbox" ' +
            (item.done ? "checked" : "") +
            "><span>" +
            esc(item.label) +
            "</span>"
          : '<a target="_blank" rel="noopener noreferrer" href="' +
            esc(item.url) +
            '">' +
            esc(item.label) +
            icon("external-link") +
            "</a>") + btn("trash-2", "", "", "Remove");
      if (todo)
        row.firstChild.onchange = (e) => {
          item.done = e.target.checked;
          save();
        };
      row.lastChild.onclick = () => {
        list.splice(i, 1);
        save();
        render();
      };
      root.append(row);
    });
    $("form", view).onsubmit = guard((e) => {
      e.preventDefault();
      const item = Object.fromEntries(new FormData(e.target));
      if (!item.label.trim()) throw Error("Enter a name");
      if (!todo && !["http:", "https:"].includes(new URL(item.url).protocol))
        throw Error("Use an HTTP or HTTPS URL");
      list.push(item);
      save();
      e.target.reset();
      render();
    });
  }
  if (todo) $("[type=date]", view).onchange = render;
  render();
}
function palette() {
  dialog(
    "Command palette",
    '<input placeholder="Search notes, tools, bookmarks and actions…"><div id="results"></div>',
  );
  const input = $("input", modal),
    root = $("#results");
  let selected;
  function results() {
    const q = input.value.toLowerCase();
    root.innerHTML = "";
    selected = 0;
    function add(glyph, label, group, fn) {
      const b = document.createElement("button");
      b.innerHTML =
        icon(glyph) +
        "<span>" +
        esc(label) +
        "</span><small>" +
        esc(group) +
        "</small>";
      b.onclick = () => {
        modal.close();
        fn();
      };
      root.append(b);
    }
    for (const p of Object.keys(ws.notes))
      if ((p + " " + ws.notes[p]).toLowerCase().includes(q))
        add("file-text", titleOf(p), parent(p) || "Note", () => go("", p));
    for (const t of DevDock.search(q))
      add(t.icon, t.name, "Tool", () => showTool(t));
    for (const b of personal.bookmarks)
      if ((b.label + " " + b.url).toLowerCase().includes(q))
        add("bookmark", b.label, "Bookmark", () =>
          window.open(b.url, "_blank", "noopener,noreferrer"),
        );
    for (const [k, [glyph, label]] of Object.entries({
      ...nav,
      new: ["plus", "New note"],
      folder: ["folder-plus", "New folder"],
      theme: ["sun", "Toggle theme"],
      backup: ["download", "Export ZIP"],
    }))
      if (label.toLowerCase().includes(q))
        add(glyph, label, "Action", () => act(k));
    root.firstChild?.classList.add("active");
    if (!root.firstChild) root.textContent = "No results";
  }
  input.oninput = results;
  results();
  input.onkeydown = (e) => {
    if (e.key === "Enter") root.children[selected]?.click();
    if (["ArrowDown", "ArrowUp"].includes(e.key) && root.children.length) {
      e.preventDefault();
      root.children[selected].classList.remove("active");
      selected =
        (selected + (e.key === "ArrowDown" ? -1 : 1) + root.children.length) %
        root.children.length;
      root.children[selected].classList.add("active");
      root.children[selected].scrollIntoView({ block: "nearest" });
    }
  };
}
const act = guard(async (key) => {
  if (Object.hasOwn(nav, key)) return go(key);
  switch (key) {
    case "theme":
      settings.light = !settings.light;
      applyTheme();
      return storage.set("settings", settings);
    case "search":
      return palette();
    case "toggle":
      document.body.classList.toggle("closed");
      break;
    case "drawer":
      if (modal.open) modal.close();
      if (drawer.hidden) openDrawer();
      else drawer.hidden = true;
      break;
    case "close":
      return modal.close();
    case "new":
      return nameDialog();
    case "folder":
      return nameDialog("", true, "");
    case "more":
      return options(path);
    case "disk":
      return connected ? go("settings") : connect();
    case "refresh":
      return connect();
    case "pick":
      return connect(true);
    case "import":
      return importFolder();
    case "backup":
      return backup(ws, personal, settings);
    case "disconnect":
      await flush();
      if (
        ws.pending &&
        !confirm("Keep a ZIP copy before leaving. Discard cached edits?")
      )
        return;
      await storage.set("handle", null);
      handle = null;
      connected = false;
      ws = (await storage.get("local")) || structuredClone(starter);
      return go("");
    case "update":
      await flush();
      location.reload();
  }
});
async function start() {
  settings = (await storage.get("settings")) || {
    light: false,
    dialect: "Oracle",
    naming: "Keep title",
  };
  personal = (await storage.get("personal")) || {
    scratch: "",
    bookmarks: [],
    todos: {},
  };
  handle = await storage.get("handle");
  ws = await storage.get(cacheKey());
  if (!ws) {
    ws = structuredClone(starter);
    await saveWorkspace();
  }
  if (
    handle &&
    !ws.pending &&
    (await handle.queryPermission({ mode: "readwrite" })) === "granted"
  ) {
    try {
      ws = await diskFS.scan(handle);
      connected = true;
      await saveWorkspace();
    } catch (e) {
      fail(e);
    }
  }
  if (ws.pending)
    notify("Unsaved edits in cache. Export a ZIP before refreshing.");
  for (const name of ws.dirs.slice(1)) collapsed.add(name);
  applyTheme();
  document.body.classList.toggle("closed", mobile.matches);
  $("#nav").innerHTML = Object.entries(nav)
    .filter(([k]) => k !== "settings")
    .map(([k, [glyph, label]]) => btn(glyph, k, label))
    .join("");
  for (const b of $$("[data-icon]"))
    b.insertAdjacentHTML("afterbegin", icon(b.dataset.icon));
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-action]");
    if (a) act(a.dataset.action);
    if (e.target === modal) modal.close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.open && !drawer.hidden) {
      drawer.hidden = true;
      return;
    }
    if (!e.ctrlKey && !e.metaKey) return;
    const key = e.key.toLowerCase();
    if (["s", "k", "j"].includes(key)) {
      e.preventDefault();
      if (key === "s")
        flush()
          .then(() => notify("Saved"))
          .catch(fail);
      else act(key === "k" ? "search" : "drawer");
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) flush().catch(fail);
  });
  window.addEventListener("beforeunload", (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  await go("", ws.pending?.path);
}
start().catch((e) => {
  view.textContent = "Could not open workspace. " + e.message;
});
if ("serviceWorker" in navigator) {
  let active = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (active) {
      const b = document.createElement("button");
      b.className = "update primary";
      b.dataset.action = "update";
      b.textContent = "Update available · Reload";
      document.body.append(b);
    }
    active = true;
  });
  navigator.serviceWorker
    .register("./sw.js", { updateViaCache: "none" })
    .then((reg) => {
      const check = () => reg.update().catch(() => {});
      window.addEventListener("online", check);
      setInterval(check, 3600000);
    })
    .catch(fail);
}
