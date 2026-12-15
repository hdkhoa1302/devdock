function payload(s, mini = false) {
  s = s.trim();
  if (s.startsWith("<")) {
    if (
      new DOMParser()
        .parseFromString(s, "application/xml")
        .querySelector("parsererror")
    )
      throw Error("Invalid XML");
    return lib.xml(s, {
      indentation: mini ? "" : "  ",
      lineSeparator: mini ? "" : "\n",
      collapseContent: true,
    });
  }
  JSON.parse(s);
  // Preserve numeric literals, including IDs outside the JS safe integer range.
  let depth = 0,
    out = "",
    prev = "";
  const newline = () => (mini ? "" : "\n" + "  ".repeat(depth));
  for (const [token] of s.matchAll(
    /"(?:\\.|[^"\\])*"|[^\s"{}\[\]:,]+|[^\s]/g,
  )) {
    if (["}", "]"].includes(token)) {
      depth--;
      if (!["{", "["].includes(prev)) out += newline();
    } else if (["{", "[", ","].includes(prev)) out += newline();
    out += token === ":" && !mini ? ": " : token;
    if (["{", "["].includes(token)) depth++;
    prev = token;
  }
  return out;
}
function javaModel(raw, record, jackson, lombok) {
  let obj;
  if (raw.trim().startsWith("<")) {
    const doc = new DOMParser().parseFromString(raw, "application/xml");
    if (doc.querySelector("parsererror")) throw Error("Invalid XML");
    const unpack = (node) => {
      if (!node.children.length) return node.textContent;
      const values = Object.create(null);
      for (const child of node.children) {
        const k = child.tagName,
          val = unpack(child);
        values[k] = k in values ? [].concat(values[k], val) : val;
      }
      return values;
    };
    obj = unpack(doc.documentElement);
  } else obj = JSON.parse(raw);
  if (Array.isArray(obj)) obj = obj[0];
  if (!obj || typeof obj !== "object")
    throw Error("Expected an object or array of objects");
  const names = new Set();
  const fields = Object.entries(obj).map(([key, value]) => {
    let name = key.replace(/[^\w$]+(.)?/g, (_, c) => c?.toUpperCase() || "");
    if (
      !name ||
      /^\d/.test(name) ||
      /^(class|int|public|default|void|private|new|boolean|long|switch|return|final|static|throw|package|import|enum|interface|if|this|super|native|case|do|for|extends|abstract|instanceof|true|false|null|double|float|byte|short|char|try|catch|continue|break|while|else|protected|transient|volatile|synchronized|throws|finally|strictfp|assert|implements|const|goto|_|hashCode|toString|getClass|wait|notify|notifyAll|clone|finalize)$/.test(
        name,
      )
    )
      name = "field_" + name;
    while (names.has(name)) name += "_";
    names.add(name);
    const type = Array.isArray(value)
      ? "java.util.List<Object>"
      : {
          boolean: "Boolean",
          string: "String",
          number: Number.isInteger(value) ? "Long" : "Double",
        }[typeof value] || "Object";
    return (
      "    " +
      (jackson ? "@JsonProperty(" + javaString(key) + ") " : "") +
      (record ? "" : "private ") +
      type +
      " " +
      name +
      (record ? "" : ";")
    );
  });
  return (
    (jackson ? "import com.fasterxml.jackson.annotation.JsonProperty;\n" : "") +
    (!record && lombok ? "import lombok.Data;\n\n@Data\n" : "") +
    (record
      ? "public record Payload(\n" + fields.join(",\n") + "\n) {}"
      : "public class Payload {\n" + fields.join("\n") + "\n}")
  );
}
DevDock.registerTool({
  id: "payload",
  name: "JSON & XML",
  icon: "braces",
  category: "Integration",
  keywords: "formatter minify diff java record pojo lombok jackson",
  description: "Format, compare and generate Java models.",
  render(root) {
    form(
      root,
      area("a", "Payload", "Paste JSON or XML") +
        "<details><summary>Second payload for diff</summary>" +
        area("b", "Compare with") +
        '</details><div class="checks"><label><input type="checkbox" checked name="jackson"> Jackson</label><label><input type="checkbox" name="lombok"> Lombok (class)</label></div>',
      {
        Format: (v) => payload(v("a")),
        Minify: (v) => payload(v("a"), true),
        Diff: (v) =>
          lib
            .diffLines(v("a"), v("b"))
            .map((p) =>
              p.value
                .replace(/\n$/, "")
                .split("\n")
                .map((l) => (p.added ? "+ " : p.removed ? "- " : "  ") + l)
                .join("\n"),
            )
            .join("\n"),
        "Java record": (v) =>
          javaModel(v("a"), true, $("[name=jackson]", root).checked),
        "Java class": (v) =>
          javaModel(
            v("a"),
            false,
            $("[name=jackson]", root).checked,
            $("[name=lombok]", root).checked,
          ),
      },
    );
  },
});
