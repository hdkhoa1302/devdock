DevDock.registerTool({
  id: "regex",
  name: "Regex & UUID",
  icon: "regex",
  category: "Utilities",
  keywords: "java regex secret key generator",
  description: "Test patterns, escape Java strings and generate keys.",
  render(root) {
    let cancel;
    function evaluate(pattern, flags, text) {
      cancel?.();
      if (!pattern) return "";
      if (/[^idmsuxU]/.test(flags))
        throw Error("Use Java flags i, d, m, s, u, x, U");
      return new Promise((resolve, reject) => {
        let worker;
        const finish = (result, error) => {
          clearTimeout(start);
          clearTimeout(timeout);
          worker?.terminate();
          if (error) reject(Error(error));
          else resolve(result);
        };
        cancel = () => finish("");
        const timeout = setTimeout(() => finish("", "Regex timeout"), 2500);
        const start = setTimeout(() => {
          worker = new Worker("./core/regex-worker.js");
          worker.onmessage = (e) => finish(e.data);
          worker.onerror = () => finish("", "Invalid pattern or engine error");
          worker.postMessage([pattern, flags, text]);
        }, 130);
      });
    }
    form(
      root,
      field("pattern", "Java regex (TeaVM)", "\\d+") +
        field("flags", "Flags (all matches)", "im") +
        area("sample", "Test string"),
      {
        Test: (v) => evaluate(v("pattern"), v("flags"), v("sample")),
        "Copy Java string": (v) => {
          const s = javaString(v("pattern"));
          copy(s);
          return s;
        },
        "UUID v4": () => crypto.randomUUID(),
        "256-bit key": () =>
          Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
            n.toString(16).padStart(2, "0"),
          ).join(""),
      },
      true,
    );
  },
});
