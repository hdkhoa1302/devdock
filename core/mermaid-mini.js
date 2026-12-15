// Small offline subset. Never insert raw labels into the SVG.
function diagram(source) {
  const lines = source
    .trim()
    .split(/[;\n]/)
    .map((x) => x.trim())
    .filter((x) => x && !x.startsWith("%%"));
  const head = lines.shift() || "",
    seq = head === "sequenceDiagram",
    horizontal = / LR$/.test(head);
  const nodes = new Map(),
    edges = [];
  function node(s) {
    const [, id, label] =
      s.trim().match(/^([\w.-]+)(?:[\[({](.*)[\])}])?$/) || [];
    if (!id) throw Error();
    if (label || !nodes.has(id)) nodes.set(id, label || id);
    return id;
  }
  try {
    if (!seq && !/^(flowchart|graph) (TD|TB|LR)$/.test(head)) throw Error();
    for (const l of lines) {
      const p = l.match(/^participant (\S+)(?: as (.+))?$/);
      if (seq && p) {
        nodes.set(p[1], p[2] || p[1]);
        continue;
      }
      if (seq) {
        const [, a, arrow, b, msg] =
          l.match(/^(.+?)(--?>>?)([^:]+):\s*(.*)$/) || [];
        edges.push([node(a), node(b), msg, arrow.startsWith("--")]);
      } else {
        const chain = l.split(/-->/);
        let a = node(chain.shift());
        for (const item of chain) {
          const [, msg, b] = item.trim().match(/^(?:\|([^|]*)\|)?(.+)$/);
          edges.push([a, node(b), msg]);
          a = node(b);
        }
      }
    }
    if (!nodes.size) throw Error();
  } catch {
    return "<small>Use sequenceDiagram, flowchart TD or flowchart LR with simple arrows.</small>";
  }
  const ids = [...nodes.keys()],
    w = seq || horizontal ? ids.length * 220 : 360,
    h = seq ? 80 + edges.length * 65 : horizontal ? 110 : ids.length * 102;
  const x = (id) => (seq || horizontal ? 110 + ids.indexOf(id) * 220 : 180),
    y = (id) => (seq || horizontal ? 36 : 30 + ids.indexOf(id) * 102);
  const line = (a, b, c, d, dash, arrow) =>
    `<path d="M${a} ${b} L${c} ${d}" stroke="currentColor" ${dash ? 'stroke-dasharray="5 4"' : ""} ${arrow ? 'marker-end="url(#arrow' + uid + ')"' : ""}/>`;
  const label = (x, y, s) =>
    `<text x="${x}" y="${y}" fill="currentColor" text-anchor="middle" font-size="13">${esc(s)}</text>`;
  const uid = crypto.randomUUID();
  let svg = `<svg width="${w}" height="${h}"><defs><marker id="arrow${uid}" markerWidth="8" markerHeight="8" refX="8" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="currentColor"/></marker></defs>`;
  for (const id of ids) if (seq) svg += line(x(id), 52, x(id), h, true);
  edges.forEach(([a, b, msg, dash], i) => {
    const dir = ids.indexOf(b) > ids.indexOf(a) ? 1 : -1;
    const from = seq ? 90 + i * 65 : y(a) + (horizontal ? 0 : 20 * dir),
      to = seq ? from : y(b) - (horizontal ? 0 : 20 * dir);
    svg +=
      line(
        x(a) + (horizontal ? 74 * dir : 0),
        from,
        x(b) - (horizontal ? 74 * dir : 0),
        to,
        dash,
        true,
      ) + label((x(a) + x(b)) / 2, horizontal ? 78 : (from + to) / 2 - 6, msg);
  });
  for (const id of ids)
    svg +=
      `<rect x="${x(id) - 74}" y="${y(id) - 20}" width="148" height="40" rx="7" fill="var(--panel)" stroke="var(--mint)"/>` +
      label(x(id), y(id) + 5, nodes.get(id));
  return svg + "</svg>";
}
