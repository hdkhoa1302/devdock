function inClause(text, column, numeric) {
  const values = text
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map((s) => {
      if (numeric) {
        if (!/^-?\d+$/.test(s)) throw Error("Expected integers");
        return s;
      }
      return "'" + s.replaceAll("'", "''") + "'";
    });
  if (!values.length) throw Error("Enter IDs");
  if (values.length > 1000 && !column) column = "col";
  const groups = [];
  for (let i = 0; i < values.length; i += 1000)
    groups.push(
      (column ? column + " IN " : "") +
        "(" +
        values.slice(i, i + 1000).join(", ") +
        ")",
    );
  return groups.length > 1 ? "(" + groups.join("\nOR ") + ")" : groups[0];
}
DevDock.registerTool({
  id: "in",
  name: "IN clause",
  icon: "list-filter",
  category: "Database",
  keywords: "oracle mysql batch ids",
  description: "Split IDs into batches of 1,000.",
  render(root) {
    form(
      root,
      area("ids", "IDs", "A, B, C") +
        field("column", "Column (optional)", "customer_id"),
      {
        Strings: (v) => inClause(v("ids"), v("column")),
        Numbers: (v) => inClause(v("ids"), v("column"), true),
      },
    );
  },
});
