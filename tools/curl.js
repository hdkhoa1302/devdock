function parseCurl(s) {
  const args = lib.parse(s.trim().replace(/\\\r?\n/g, " "), (key) => "$" + key);
  if (args.shift() !== "curl" || args.some((x) => typeof x !== "string"))
    throw Error("Expected a single curl command");
  const headers = [],
    parts = [];
  let method, url;
  while (args.length) {
    let key = args.shift();
    if (/^-[XHd].+/.test(key)) {
      args.unshift(key.slice(2));
      key = key.slice(0, 2);
    }
    if (["-X", "--request"].includes(key)) method = args.shift();
    else if (["-H", "--header"].includes(key)) {
      const h = args.shift(),
        i = h.indexOf(":");
      if (i < 1) throw Error("Invalid header");
      headers.push([h.slice(0, i), h.slice(i + 1).trim()]);
    } else if (["--data", "--data-raw", "--data-binary", "-d"].includes(key))
      parts.push(args.shift());
    else if (key === "--url") url = args.shift();
    else if (key.startsWith("-")) throw Error("Unsupported option " + key);
    else url = key;
  }
  const u = new URL(url);
  if (!/^https?:$/.test(u.protocol)) throw Error("Expected HTTP URL");
  return {
    method: method || (parts.length ? "POST" : "GET"),
    url,
    query: [...u.searchParams],
    headers,
    body: parts.length ? parts.join("&") : null,
  };
}
function httpClient({ method, url, headers, body }) {
  return [
    "import java.net.URI;",
    "import java.net.http.*;",
    "",
    "class Example {",
    "  public static void main(String[] args) throws Exception {",
    "    var client = HttpClient.newHttpClient();",
    "    var request = HttpRequest.newBuilder(URI.create(" +
      javaString(url) +
      "))",
    ...headers.map(
      ([k, v]) =>
        "        .header(" + javaString(k) + ", " + javaString(v) + ")",
    ),
    "        .method(" +
      javaString(method) +
      ", HttpRequest.BodyPublishers." +
      (body === null ? "noBody()" : "ofString(" + javaString(body) + ")") +
      ")",
    "        .build();",
    "    var response = client.send(request, HttpResponse.BodyHandlers.ofString());",
    "    System.out.println(response.body());",
    "  }",
    "}",
  ].join("\n");
}
DevDock.registerTool({
  id: "curl",
  name: "cURL to Java",
  icon: "terminal",
  category: "Integration",
  keywords: "httpclient request headers",
  description: "Parse a request and generate Java HttpClient code.",
  render(root) {
    form(
      root,
      area(
        "curl",
        "cURL command",
        "curl -H 'Accept: application/json' 'https://example.org?q=1'",
        8,
      ),
      {
        Parse: (v) => JSON.stringify(parseCurl(v("curl")), null, 2),
        "Java HttpClient": (v) => httpClient(parseCurl(v("curl"))),
      },
    );
  },
});
