const $ = (s, root = document) => root.querySelector(s),
  $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (name) =>
  Object.hasOwn(icons, name) ? icons[name] : icons.blocks;
const btn = (name, action, label = "", title = label) =>
  `<button data-action="${action}" title="${esc(title)}">${name ? icon(name) : ""}${esc(label)}</button>`;
let toastTimer;
function notify(msg) {
  const t = $("#toast");
  t.hidden = false;
  t.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 4200);
}
const copy = async (text) => {
  await navigator.clipboard.writeText(text);
  notify("Copied");
};
const tools = new Map();
window.DevDock = {
  registerTool(def) {
    if (!def.id || tools.has(def.id) || typeof def.render !== "function")
      throw Error("Invalid or duplicate tool");
    tools.set(def.id, def);
  },
  search: (q) =>
    [...tools.values()].filter((t) =>
      [t.name, t.category, t.keywords, t.description]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
    ),
};
function form(root, fields, actions, live = false) {
  root.innerHTML =
    fields +
    '<div class="actions"></div><label>Output<button class="copy" title="Copy output">' +
    icon("copy") +
    '</button><textarea readonly rows="9"></textarea></label>';
  const out = $("[readonly]", root),
    value = (k) => $('[name="' + k + '"]', root).value;
  let seq = 0;
  async function run(fn) {
    const id = ++seq;
    try {
      const result = await fn(value);
      if (id === seq) {
        out.value = result;
        out.classList.remove("error");
      }
    } catch (e) {
      if (id === seq) {
        out.value = e.message;
        out.classList.add("error");
      }
    }
  }
  Object.entries(actions).forEach(([label, fn]) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = () => run(fn);
    $(".actions", root).append(b);
  });
  $(".copy", root).onclick = (e) => {
    e.preventDefault();
    copy(out.value);
  };
  if (live) root.oninput = () => run(Object.values(actions)[0]);
}
const area = (name, label, hint = "", rows = 5) =>
  `<label>${label}<textarea name="${name}" rows="${rows}" placeholder="${esc(hint)}"></textarea></label>`;
const field = (name, label, hint = "", type = "text") =>
  `<label>${label}<input type="${type}" name="${name}" placeholder="${esc(hint)}" autocomplete="off"></label>`;
const select = (name, label, choices) =>
  `<label>${label}<select name="${name}">${choices.map((x) => "<option>" + esc(x) + "</option>").join("")}</select></label>`;
const javaString = (s) => JSON.stringify(s);
