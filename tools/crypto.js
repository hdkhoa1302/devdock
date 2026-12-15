(() => {
  const bytes = (s) => new TextEncoder().encode(s);
  function encode(s, url) {
    let binary = "";
    for (const b of bytes(s)) binary += String.fromCharCode(b);
    const result = btoa(binary);
    return url
      ? result.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")
      : result;
  }
  const decode = (s) =>
    new TextDecoder("utf8", { fatal: true }).decode(
      Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) =>
        c.charCodeAt(0),
      ),
    );
  function jwt(v) {
    const [h, p] = v("input").trim().split("."),
      payload = JSON.parse(decode(p));
    const result = { header: JSON.parse(decode(h)), payload };
    for (const name of ["iat", "exp"])
      if (payload[name] != null) {
        const time = Number(payload[name]) * 1000;
        result[name] =
          new Date(time).toISOString() +
          " • " +
          (name === "exp"
            ? time <= Date.now()
              ? "Expired"
              : "Not expired"
            : time > Date.now()
              ? "Future issue time"
              : "Issued");
      }
    return (
      "Decoded only. Signature unverified.\n" + JSON.stringify(result, null, 2)
    );
  }
  const hash =
    (name, hmac = false) =>
    async (v) => {
      const data = bytes(v("input")),
        api = crypto.subtle;
      const buf = hmac
        ? await api.sign(
            "HMAC",
            await api.importKey(
              "raw",
              bytes(v("secret")),
              { name: "HMAC", hash: name },
              false,
              ["sign"],
            ),
            data,
          )
        : await api.digest(name, data);
      return Array.from(new Uint8Array(buf), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
    };
  DevDock.registerTool({
    id: "crypto",
    name: "JWT & crypto",
    icon: "key-round",
    category: "Integration",
    keywords: "base64 url sha hmac hash",
    description: "Decode JWTs, hash, sign and encode text.",
    render(root) {
      form(
        root,
        area("input", "Input") + field("secret", "HMAC key", "", "password"),
        {
          "Decode JWT": jwt,
          "HMAC-SHA256": hash("SHA-256", true),
          "HMAC-SHA512": hash("SHA-512", true),
          "SHA-256": hash("SHA-256"),
          "SHA-512": hash("SHA-512"),
          "SHA-1": hash("SHA-1"),
          Base64: (v) => encode(v("input")),
          Base64URL: (v) => encode(v("input"), true),
          "Decode Base64 / URL-safe": (v) => decode(v("input")),
          "URL encode": (v) => encodeURIComponent(v("input")),
          "URL decode": (v) => decodeURIComponent(v("input")),
        },
      );
    },
  });
})();
