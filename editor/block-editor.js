const blockTypes = {
  p: "Paragraph",
  h1: "Heading 1",
  h2: "Heading 2",
  h3: "Heading 3",
  bullet: "Bullet list",
  number: "Numbered list",
  todo: "Todo checkbox",
  quote: "Quote",
  callout: "Callout",
  code: "Code block",
  table: "Table",
  divider: "Divider",
  mermaid: "Mermaid diagram",
};
const languages = ["java", "sql", "json", "xml", "yaml", "bash", "text"];
function editBlocks(root, source, save, locked) {
  const blocks = markdown.parse(source),
    menu = $("#slash");
  const changed = () =>
    save(markdown.stringify(blocks, source.includes("\r\n") ? "\r\n" : "\n"));
  let dragged, choices, selected;
  function focus(i, pos) {
    const el = $(".edit", root.children[i]);
    if (!el) return;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    if (pos != null && el.firstChild?.nodeType === 3) {
      range.setStart(el.firstChild, Math.min(pos, el.firstChild.length));
      range.collapse(true);
    }
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  }
  function update(i, pos) {
    menu.hidden = true;
    draw();
    changed();
    if (i != null) focus(i, pos);
  }
  function convert(i, type) {
    const b = (blocks[i] = { type, text: "", lang: "java" });
    if (type === "table")
      b.rows = [
        ["Name", "Value"],
        ["", ""],
      ];
    if (type === "mermaid")
      b.text =
        "sequenceDiagram\nClient->>API: Request\nAPI-->>Client: Response";
    if (type === "divider") {
      blocks.splice(++i, 0, { type: "p", text: "" });
    }
    update(i);
  }
  function move(i, j) {
    if (j >= 0 && j < blocks.length && i !== j) {
      blocks.splice(j, 0, blocks.splice(i, 1)[0]);
      update(j);
    }
  }
  function slash(i, el, q) {
    choices = Object.keys(blockTypes).filter((k) =>
      (k + " " + blockTypes[k]).toLowerCase().includes(q.toLowerCase()),
    );
    if (!choices.length) {
      menu.hidden = true;
      return;
    }
    selected = 0;
    menu.innerHTML = choices
      .map((t) => "<button>" + blockTypes[t] + "</button>")
      .join("");
    menu.hidden = false;
    const rect = el.getBoundingClientRect();
    menu.style.left = Math.min(innerWidth - 220, rect.left) + "px";
    menu.style.top =
      (rect.bottom + menu.offsetHeight > innerHeight
        ? Math.max(5, rect.top - menu.offsetHeight)
        : rect.bottom + 3) + "px";
    menu.firstChild.classList.add("active");
    menu.onmousedown = (e) => e.preventDefault();
    Array.from(menu.children).forEach(
      (b, j) => (b.onclick = () => convert(i, choices[j])),
    );
  }
  function keys(e, i, el, code) {
    const b = blocks[i],
      k = e.key;
    if (!menu.hidden) {
      if (k === "Escape") {
        menu.hidden = true;
        e.preventDefault();
        return;
      }
      if (["ArrowDown", "ArrowUp", "Enter"].includes(k)) {
        e.preventDefault();
        if (k === "Enter") return convert(i, choices[selected]);
        menu.children[selected].classList.remove("active");
        selected =
          (selected + (k === "ArrowUp" ? -1 : 1) + choices.length) %
          choices.length;
        menu.children[selected].classList.add("active");
        menu.children[selected].scrollIntoView({ block: "nearest" });
        return;
      }
    }
    if (e.altKey && ["ArrowUp", "ArrowDown"].includes(k)) {
      e.preventDefault();
      return move(i, i + (k === "ArrowUp" ? -1 : 1));
    }
    if (code && k === "Tab") {
      e.preventDefault();
      document.execCommand("insertText", false, "    ");
      return;
    }
    const sel = getSelection();
    if (!sel.rangeCount) return;
    const r = sel.getRangeAt(0).cloneRange();
    r.selectNodeContents(el);
    r.setEnd(sel.anchorNode, sel.anchorOffset);
    const pos = r.toString().length;
    if (k === "Enter" && (!code || e.ctrlKey || e.metaKey) && !e.shiftKey) {
      e.preventDefault();
      if (!b.text && ["bullet", "number", "todo", "quote"].includes(b.type))
        return convert(i, "p");
      const at = code ? b.text.length : pos;
      const next = {
        type: ["bullet", "todo", "number"].includes(b.type) ? b.type : "p",
        text: b.text.slice(at + sel.toString().length),
        number: (b.number || 1) + 1,
      };
      b.text = b.text.slice(0, at);
      delete b.raw;
      blocks.splice(i + 1, 0, next);
      update(i + 1, 0);
    } else if (k === "Backspace" && pos === 0 && sel.isCollapsed) {
      if (b.type !== "p") {
        e.preventDefault();
        blocks[i] = { type: "p", text: b.text };
        update(i, 0);
      } else if (i) {
        e.preventDefault();
        const prev = blocks[i - 1],
          len = prev.text.length;
        if (["table", "divider"].includes(prev.type)) {
          if (!b.text) blocks.splice(i, 1);
          else return;
        } else {
          prev.text += b.text;
          delete prev.raw;
          blocks.splice(i, 1);
        }
        update(i - 1, len);
      }
    }
  }
  function draw() {
    root.innerHTML = "";
    blocks.forEach((b, i) => {
      const row = document.createElement("div"),
        code = ["code", "mermaid"].includes(b.type);
      row.className = "block " + b.type;
      root.append(row);
      if (!locked) {
        const handle = document.createElement("div");
        handle.className = "handle";
        handle.innerHTML =
          '<button title="Delete block">' +
          icon("x") +
          '</button><button draggable="true" title="Drag block">' +
          icon("grip-vertical") +
          "</button>";
        handle.firstChild.onclick = () => {
          blocks.splice(i, 1);
          if (!blocks.length) blocks.push({ type: "p", text: "" });
          update(Math.min(i, blocks.length - 1));
        };
        handle.lastChild.ondragstart = (e) => {
          dragged = i;
          e.dataTransfer.setData("text/plain", "block");
        };
        handle.lastChild.ondragend = () => (dragged = undefined);
        row.ondragover = (e) => {
          if (dragged != null) e.preventDefault();
        };
        row.ondrop = (e) => {
          if (dragged != null) {
            e.preventDefault();
            move(dragged, i);
            dragged = undefined;
          }
        };
        row.append(handle);
      }
      if (b.type === "divider") {
        row.append(document.createElement("hr"));
        return;
      }
      if (b.type === "table") {
        const wrap = document.createElement("div");
        wrap.className = "overflow";
        const table = document.createElement("table");
        wrap.append(table);
        row.append(wrap);
        b.rows.forEach((cells, j) => {
          const tr = table.insertRow();
          cells.forEach((val, k) => {
            const cell = tr.insertCell();
            cell.textContent = val;
            cell.className = "edit";
            cell.contentEditable = locked ? "false" : "plaintext-only";
            cell.oninput = () => {
              delete b.raw;
              cells[k] = cell.innerText.replace(/\n/g, " ");
              changed();
            };
            cell.onkeydown = (e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                blocks.splice(i + 1, 0, { type: "p", text: "" });
                update(i + 1);
              } else if (e.altKey) keys(e, i, cell, false);
            };
          });
        });
        if (!locked)
          for (const name of ["+ Row", "+ Column", "− Row", "− Column"]) {
            const button = document.createElement("button");
            button.textContent = name;
            button.className = "table-action";
            button.onclick = () => {
              delete b.raw;
              if (name === "+ Row") b.rows.push(b.rows[0].map(() => ""));
              if (name === "+ Column") b.rows.forEach((r) => r.push(""));
              if (name === "− Row" && b.rows.length > 1) b.rows.pop();
              if (name === "− Column" && b.rows[0].length > 1)
                b.rows.forEach((r) => r.pop());
              update();
            };
            row.append(button);
          }
        return;
      }
      if (b.type === "todo") {
        const check = document.createElement("input");
        check.type = "checkbox";
        check.checked = !!b.checked;
        check.disabled = locked;
        check.onchange = () => {
          b.checked = check.checked;
          delete b.raw;
          changed();
        };
        row.append(check);
      }
      if (b.type === "callout")
        row.insertAdjacentHTML("beforeend", icon("info"));
      if (b.type === "number")
        row.insertAdjacentText("beforeend", (b.number || 1) + ". ");
      const el = document.createElement("div");
      el.className = "edit";
      el.contentEditable = locked ? "false" : "plaintext-only";
      el.textContent = b.text;
      let paint = () => {};
      if (code) {
        const panel = document.createElement("section"),
          lang = b.type === "mermaid" ? "mermaid" : b.lang || "text";
        panel.innerHTML =
          '<div class="bar">' +
          icon("code-xml") +
          '<select aria-label="Language">' +
          [...new Set([lang, ...languages, "mermaid"])]
            .map(
              (l) =>
                '<option value="' +
                esc(l) +
                '">' +
                esc(
                  {
                    java: "Java",
                    json: "JSON",
                    xml: "XML",
                    sql: "SQL",
                    yaml: "YAML",
                    bash: "Bash",
                    mermaid: "Mermaid",
                  }[l] || l,
                ) +
                "</option>",
            )
            .join("") +
          '</select><button title="Copy code">' +
          icon("copy") +
          '</button></div><div class="overflow"><div class="source"><pre class="numbers"></pre><pre class="ink"></pre></div></div><div class="preview"></div>';
        row.append(panel);
        $(".source", panel).append(el);
        $("button", panel).onclick = () => copy(b.text);
        $("select", panel).disabled = locked;
        $("select", panel).onchange = (e) => {
          b.lang = e.target.value;
          b.type = b.lang === "mermaid" ? "mermaid" : "code";
          delete b.raw;
          update(i);
        };
        paint = () => {
          $(".numbers", panel).textContent = b.text
            .split("\n")
            .map((_, j) => j + 1)
            .join("\n");
          $(".ink", panel).innerHTML =
            languages.includes(lang) && lang !== "text"
              ? lib.hl.highlight(b.text, { language: lang }).value
              : esc(b.text);
          if (lang === "mermaid")
            $(".preview", panel).innerHTML = diagram(b.text);
        };
        paint();
      } else row.append(el);
      el.onkeydown = (e) => keys(e, i, el, code);
      el.onblur = () => (menu.hidden = true);
      el.oninput = () => {
        b.text = el.innerText.replace(/\n$/, "");
        delete b.raw;
        if (b.type === "p" && Object.hasOwn(shortcuts, b.text))
          return convert(i, shortcuts[b.text]);
        if (!code && b.text.startsWith("/")) slash(i, el, b.text.slice(1));
        else menu.hidden = true;
        paint();
        changed();
      };
    });
  }
  draw();
  root.onclick = (e) => {
    if (!locked && e.target === root) {
      if (blocks.at(-1).text || blocks.at(-1).type !== "p") {
        blocks.push({ type: "p", text: "" });
        update(blocks.length - 1);
      } else focus(blocks.length - 1);
    }
  };
}
