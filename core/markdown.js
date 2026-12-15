const shortcuts = {
  "# ": "h1",
  "## ": "h2",
  "### ": "h3",
  "- ": "bullet",
  "1. ": "number",
  "[] ": "todo",
  "> ": "quote",
  "!> ": "callout",
  "---": "divider",
  "```": "code",
};
const markdown = (() => {
  const cells = (line) =>
    line
      .trim()
      .slice(1, -1)
      .split(/(?<!\\)\|/)
      .map((c) => c.trim().replace(/\\\|/g, "|"));
  const tableRow = (line) => /^\s*\|.*\|\s*$/.test(line);
  function parse(text) {
    const lines = text.split(/\r?\n/),
      blocks = [];
    for (let i = 0; i < lines.length; i++) {
      const start = i,
        line = lines[i];
      let b = { type: "p", text: line },
        m;
      if ((m = line.match(/^(`{3,})(.*)$/))) {
        const chunk = [];
        while (
          ++i < lines.length &&
          !new RegExp("^`{" + m[1].length + ",}\\s*$").test(lines[i])
        )
          chunk.push(lines[i]);
        const lang = m[2].trim();
        b = {
          type: lang === "mermaid" ? "mermaid" : "code",
          lang,
          text: chunk.join("\n"),
        };
      } else if (
        tableRow(line) &&
        tableRow(lines[i + 1] || "") &&
        cells(lines[i + 1]).every((x) => /^:?-+:?$/.test(x))
      ) {
        const rows = [cells(line)];
        i++;
        while (tableRow(lines[i + 1] || "")) rows.push(cells(lines[++i]));
        b = { type: "table", rows, text: "" };
      } else if ((m = line.match(/^- \[([ xX])\] (.*)$/)))
        b = { type: "todo", checked: m[1] !== " ", text: m[2] };
      else if ((m = line.match(/^(\d+)\. (.*)$/)))
        b = { type: "number", number: +m[1], text: m[2] };
      else
        for (const [prefix, type] of Object.entries(shortcuts)) {
          if (
            line.startsWith(prefix) &&
            (!["divider", "code"].includes(type) || line === prefix)
          ) {
            b = { type, text: line.slice(prefix.length) };
            break;
          }
        }
      b.raw = lines.slice(start, i + 1).join("\n");
      blocks.push(b);
    }
    return blocks;
  }
  function serialize(b) {
    if (b.raw !== undefined) return b.raw;
    if (b.type === "code" || b.type === "mermaid") {
      const fence = "`".repeat(
        Math.max(3, ...(b.text.match(/`+/g) || []).map((x) => x.length + 1)),
      );
      return (
        fence +
        (b.type === "mermaid" ? "mermaid" : b.lang || "") +
        "\n" +
        b.text +
        "\n" +
        fence
      );
    }
    if (b.type === "table") {
      const rows = b.rows.map(
        (row) =>
          "| " + row.map((x) => x.replace(/\|/g, "\\|")).join(" | ") + " |",
      );
      rows.splice(1, 0, "| " + b.rows[0].map(() => "---").join(" | ") + " |");
      return rows.join("\n");
    }
    if (b.type === "todo")
      return "- [" + (b.checked ? "x" : " ") + "] " + b.text;
    if (b.type === "number") return (b.number || 1) + ". " + b.text;
    return (
      (Object.keys(shortcuts).find((k) => shortcuts[k] === b.type) || "") +
      b.text
    );
  }
  return {
    parse,
    stringify: (blocks, eol = "\n") =>
      blocks.map(serialize).join("\n").replace(/\n/g, eol),
  };
})();
