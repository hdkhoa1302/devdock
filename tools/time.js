function parseTime(s, zone, unit) {
  s = s.trim();
  const mysql = s.match(/^from_unixtime\(\s*(-?[\d.]+)\s*\)$/i);
  if (mysql) return new Date(Number(mysql[1]) * 1000);
  if (/^-?\d+(\.\d+)?$/.test(s)) {
    const seconds =
      unit === "Seconds" ||
      (unit === "Auto" && s.replace("-", "").split(".")[0].length <= 10);
    return new Date(Math.round(Number(s) * (seconds ? 1000 : 1)));
  }
  const oracle = s.match(
    /^to_timestamp\(\s*'([^']+)'(?:\s*,\s*'[^']*')?\s*\)$/i,
  );
  const stamp = (oracle ? oracle[1] : s).replace(" ", "T");
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?$/.test(stamp))
    return new Date(stamp);
  // Resolve a wall-clock value without an offset in the selected time zone.
  const wall = Date.parse(stamp + "Z");
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: zone === "+07:00" ? "Asia/Bangkok" : zone,
    timeZoneName: "longOffset",
  });
  let candidate = wall;
  for (let i = 0; i < 4; i++) {
    const offset =
      formatter
        .formatToParts(candidate)
        .find((x) => x.type === "timeZoneName")
        .value.slice(3) || "+00:00";
    const next = Date.parse(stamp + offset);
    if (next === candidate) return new Date(next);
    candidate = next;
  }
  throw Error("This local time does not exist in the selected time zone");
}
function convertTime(s, zone, unit = "Auto") {
  const d = parseTime(s, zone, unit);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: zone === "+07:00" ? "Asia/Bangkok" : zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
      timeZoneName: "longOffset",
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  const { year, month, day, hour, minute, second, timeZoneName } = parts;
  const local =
    year +
    "-" +
    month +
    "-" +
    day +
    " " +
    hour +
    ":" +
    minute +
    ":" +
    second +
    "." +
    d.toISOString().slice(20, 23);
  return [
    "Epoch s   " + d.getTime() / 1000,
    "Epoch ms  " + d.getTime(),
    "ISO       " + d.toISOString(),
    zone + "   " + local + " " + timeZoneName,
    "",
    "TO_TIMESTAMP('" + local + "', 'YYYY-MM-DD HH24:MI:SS.FF3')",
    "FROM_UNIXTIME(" + d.getTime() / 1000 + ")",
    "MySQL uses the session time zone.",
  ].join("\n");
}
DevDock.registerTool({
  id: "time",
  name: "Timestamp converter",
  icon: "clock-3",
  category: "Utilities",
  keywords: "epoch iso timezone unix",
  description: "Convert epoch, ISO dates and SQL timestamps.",
  render(root) {
    form(
      root,
      field(
        "date",
        "Epoch, ISO-8601, TO_TIMESTAMP or FROM_UNIXTIME",
        "2026-01-01T00:00:00Z",
      ) +
        select("unit", "Epoch input unit", [
          "Auto",
          "Seconds",
          "Milliseconds",
        ]) +
        select("zone", "Time zone", [
          "+07:00",
          "UTC",
          "Asia/Tokyo",
          "America/New_York",
          ...Intl.supportedValuesOf("timeZone"),
        ]),
      {
        Convert: (v) => convertTime(v("date"), v("zone"), v("unit")),
        Now: (v) => convertTime(String(Date.now()), v("zone")),
      },
    );
  },
});
