function bindSQL(sql, log) {
  const values = new Map();
  for (const [, n, type, value] of log.matchAll(
    /binding parameter\s*\[(\d+)\]\s*as\s*\[([^\]]+)\]\s*-\s*\[(.*)\]\s*$/gim,
  )) {
    let v = "'" + value.replaceAll("'", "''") + "'";
    if (value === "null") v = "NULL";
    else if (
      /INT|NUMBER|NUMERIC|DECIMAL|FLOAT|REAL|DOUBLE/i.test(type) &&
      /^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value)
    )
      v = value;
    else if (/^DATE$/i.test(type) && /^\d{4}-\d\d-\d\d$/.test(value))
      v = "DATE " + v;
    else if (/^TIMESTAMP$/i.test(type) && /^\d{4}-\d\d-\d\d /.test(value))
      v = "TIMESTAMP " + v;
    values.set(+n, v);
  }
  let i = 0;
  return sql.replace(
    /'(?:''|[^'])*'|"(?:""|[^"])*"|`[^`]*`|--[^\n]*|\/\*[\s\S]*?\*\/|\?/g,
    (x) => {
      if (x !== "?") return x;
      if (!values.has(++i)) throw Error("Missing binding " + i);
      return values.get(i);
    },
  );
}
DevDock.registerTool({
  id: "binder",
  name: "SQL binder",
  icon: "database",
  category: "Database",
  keywords: "hibernate jpa oracle mysql",
  description: "Bind Hibernate parameters and format SQL.",
  render(root, ctx) {
    const format = (sql) =>
      lib.format(sql, {
        language: ctx.settings.dialect === "Oracle" ? "plsql" : "mysql",
      });
    form(
      root,
      area("sql", "SQL", "select * from users where id = ?") +
        area(
          "log",
          "Hibernate log",
          "binding parameter [1] as [BIGINT] - [42]",
        ),
      {
        Bind: (v) => bindSQL(v("sql"), v("log")),
        Format: (v) => format(v("sql")),
        "Bind & format": (v) => format(bindSQL(v("sql"), v("log"))),
      },
    );
  },
});
