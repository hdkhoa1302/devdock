const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const mime = {
  ".js": "text/javascript",
  ".html": "text/html",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};
module.exports = async () => {
  let upgrade = false;
  const server = http.createServer((req, res) => {
    const relative = req.url.replace(/^\/devdock\//, "") || "index.html";
    const target = path.resolve(root, relative);
    if (
      !target.startsWith(root + path.sep) ||
      !mime[path.extname(target)] ||
      !fs.existsSync(target)
    ) {
      res.writeHead(404);
      return res.end();
    }
    res.setHeader("Content-Type", mime[path.extname(target)]);
    const data = fs.readFileSync(target);
    res.end(
      upgrade && relative === "sw.js"
        ? data.toString().replace("v2.0.0", "v2.test")
        : data,
    );
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: "http://127.0.0.1:" + server.address().port + "/devdock/",
    upgrade: () => (upgrade = true),
    stop: () => server.close(),
  };
};
