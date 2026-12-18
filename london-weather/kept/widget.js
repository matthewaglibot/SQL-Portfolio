// London weather: the temperature is a dot-matrix display on dark frosted glass.
const placeOf = ctx => ctx.state.place || "Weather", URL = (la, lo) => "https://api.open-meteo.com/v1/forecast?latitude=" + la + "&longitude=" + lo + "&current=temperature_2m,apparent_temperature,weather_code,is_day&hourly=temperature_2m,apparent_temperature,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,weather_code&forecast_days=6&timezone=auto&timeformat=unixtime";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" }, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const INK = { light: "#1A1A1A", dark: "#FFFFFF" }, GRAY = { light: "#1A1A1AB3", dark: "#FFFFFFB8" }, LINE = { light: "#1A1A1A26", dark: "#FFFFFF33" }, TRACK = { light: "#1A1A1A1F", dark: "#FFFFFF2E" };
// The ground follows the weather and the hour: soft tints in light mode, deep twins in dark mode. No data: flat #F7F7F7.
const SKIES = { sun: { light: "#FFF3D6", dark: "#2E2A18" }, cloud: { light: "#E9EDF2", dark: "#222831" }, rain: { light: "#DCE6F2", dark: "#18263A" }, snow: { light: "#E8F3F8", dark: "#243342" }, storm: { light: "#DFDAEC", dark: "#2A2640" }, fog: { light: "#ECECEC", dark: "#2A2A2A" }, night: { light: "#DADFF0", dark: "#141A33" }, none: { light: "#F7F7F7", dark: "#1C1C1E" } };
const GROUND = m => { const c = m ? m.code : 0, k = !m ? "none" : c >= 95 ? "storm" : (c >= 71 && c <= 77) || c === 85 || c === 86 ? "snow" : c >= 51 ? "rain" : c >= 45 ? "fog" : !m.isDay ? "night" : c >= 2 ? "cloud" : "sun"; return { linear: [SKIES[k], SKIES[k]] }; };
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const WORDS = { 0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains", 80: "Light showers", 81: "Showers", 82: "Heavy showers", 85: "Snow showers", 86: "Snow showers", 95: "Thunderstorm", 96: "Thunderstorm", 99: "Thunderstorm" };
const word = c => WORDS[c] ?? "Cloudy";
const iconOf = (c, day) => c <= 1 ? (day ? "sun" : "moon") : c === 2 ? (day ? "cloud-sun" : "cloud-moon") : c === 3 ? "cloud" : c <= 48 ? "cloud-fog" : c <= 67 ? "cloud-rain" : c <= 77 ? "cloud-snow" : c <= 82 ? "cloud-rain" : c <= 86 ? "cloud-snow" : "cloud-lightning";
// 5 x 7 dot-matrix digits, the same look as the picture
const GLYPHS = { 0: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."], 1: ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."], 2: [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"], 3: [".###.", "#...#", "....#", "..##.", "....#", "#...#", ".###."], 4: ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."], 5: ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."], 6: [".###.", "#...#", "#....", "####.", "#...#", "#...#", ".###."], 7: ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."], 8: [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."], 9: [".###.", "#...#", "#...#", ".####", "....#", "#...#", ".###."], "-": [".....", ".....", ".....", ".###.", ".....", ".....", "....."] };
const matrix = text => {
  const cols = [], blank = () => Array(7).fill(null), ring = [[1, 1, 1], [1, null, 1], [1, 1, 1]];
  text.split("").forEach((ch, i) => { if (i) cols.push(blank()); for (let x = 0; x < 5; x++) cols.push(GLYPHS[ch].map(r => (r[x] === "#" ? 1 : null))); });
  cols.push(blank());
  for (let x = 0; x < 3; x++) cols.push([ring[0][x], ring[1][x], ring[2][x], null, null, null, null]);
  return cols;
};
const dots = (value, maxP, maxW, o = {}) => {
  const cols = matrix(Number.isFinite(value) ? String(Math.round(value)) : "88"), n = cols.length, p = Math.min(maxP, Math.floor(maxW / n)), data = [];
  for (let r = 0; r < 7; r++) for (let x = 0; x < n; x++) data.push(cols[x][r]);
  return Dots({ data, columns: n, gap: 0.3, color: INK, accentable: true, width: n * p, height: 7 * p, ...o });
};
// the hour now, and the hours and days after it
const nowOf = ctx => {
  const w = ctx.state.w; if (!w || !w.hours.length) return null;
  const cur = w.hours.filter(h => h[0] <= ctx.now).pop(), fresh = cur && cur[0] > w.at, day = w.days.filter(d => d[0] <= ctx.now).pop() ?? w.days[0];
  return { zone: w.zone, temp: fresh ? cur[1] : w.temp, feels: fresh ? cur[4] : w.feels, code: fresh ? cur[2] : w.code, isDay: fresh ? cur[3] === 1 : w.day, hi: day[1], lo: day[2], next: w.hours.filter(h => h[0] > ctx.now), days: w.days.filter(d => d[0] > ctx.now), all: w.days };
};

widget = {
  layout: 2,
  initialState: { w: null, place: "" },
  refreshMinutes: 30,
  async load(ctx) {
    let here;   // the person's own place, about 1 km, rounded to 2 decimals for the weather
    try { here = await location.current({ maxAge: 600, place: true }); } catch (e) { if (!ctx.state.w) throw e; ctx.state.w = null; ctx.state.place = ""; return; }
    const r = await fetch(URL(here.latitude.toFixed(2), here.longitude.toFixed(2)));
    if (!r.ok) throw new Error("HTTP " + r.status + " for forecast: " + (await r.text()).slice(0, 200));
    const cv = v => (v == null || ctx.units.temperature !== "fahrenheit" ? v : v * 9 / 5 + 32);   // the API sends Celsius
    const d = await r.json(), c = d.current, h = d.hourly, i0 = Math.max(0, h.time.findIndex(t => t * 1000 > ctx.now - 3600000));
    ctx.state.place = here.place?.city ?? here.place?.name ?? "";
    ctx.state.w = { at: ctx.now, zone: d.timezone, temp: cv(c.temperature_2m), feels: cv(c.apparent_temperature), code: c.weather_code, day: c.is_day === 1,
      hours: h.time.slice(i0, i0 + 30).map((t, k) => [t * 1000, cv(h.temperature_2m[i0 + k]), h.weather_code[i0 + k], h.is_day[i0 + k], cv(h.apparent_temperature[i0 + k])]),
      days: d.daily.time.map((t, k) => [t * 1000, cv(d.daily.temperature_2m_max[k]), cv(d.daily.temperature_2m_min[k]), d.daily.weather_code[k]]) };
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"] },
  timeline(ctx) { const next = Math.ceil((ctx.now + 1000) / 3600000) * 3600000; return Array.from({ length: 6 }, (_, i) => ({ at: next + i * 3600000, state: {} })); },
  lockScreen: {
    circular: ctx => { const m = nowOf(ctx); return VStack({ spacing: 0 }, Icon(m ? iconOf(m.code, m.isDay) : "cloud", { font: 17 }), Text(m ? Math.round(m.temp) + "°" : "–", { font: 17, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const m = nowOf(ctx), u = ctx.units.temperature === "celsius" ? "°C" : "°F";
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text(placeOf(ctx), { font: 15, weight: "semibold", lineLimit: 1, privacy: true }),
        Text(m ? Math.round(m.temp) + u + " " + word(m.code) : "Loading weather", { font: 15, lineLimit: 1, minScale: 0.6 }),
        m ? Text("H:" + Math.round(m.hi) + "° L:" + Math.round(m.lo) + "°", { font: 15, lineLimit: 1, color: "secondary" }) : null); },
    inline: ctx => { const m = nowOf(ctx); return Text(m ? Math.round(m.temp) + (ctx.units.temperature === "celsius" ? "°C " : "°F ") + word(m.code) : "Local weather", { lineLimit: 1 }); },
  },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    const f = ctx.family, m = nowOf(ctx), zone = m ? m.zone : ctx.timeZone, unit = ctx.units.temperature === "celsius" ? "°C" : "°F";
    const deg = v => (Number.isFinite(v) ? Math.round(v) + "°" : "–"), degU = v => (Number.isFinite(v) ? Math.round(v) + unit : "–");
    const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o }), g = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
    const icon = (c, day, font = 17) => Icon(iconOf(c, day), { font, color: INK });
    const is12 = ctx.units.hours === 12, hour = ms => formatOf(is12 ? ctx.locale : "en-GB", { ...(is12 ? { hour: "numeric", hour12: true } : { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }), timeZone: zone }).format(new Date(ms)).replace(" ", "");
    const date = long => formatOf(ctx.locale, { weekday: long ? "long" : "short", day: "numeric", month: long ? "long" : "short", timeZone: zone }).format(new Date(ctx.now));
    const base = { containerBackground: GROUND(m), color: INK, tint: INK, lineGap: 3, padding: 4, ...FULL };
    const refresh = Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Refresh", font: 17, color: GRAY, width: 32, height: 32, frameAlign: "trailing" }));
    const nextRow = HStack({ spacing: 0, maxWidth: "infinity" }, g("Next hours", 15, LEFT), refresh);
    const rule = Rectangle({ fill: LINE, height: 1, maxWidth: "infinity" }), gap = Spacer({ minLength: 8 });
    const feels = HStack({ spacing: 16, ...LEFT }, g("Feels like " + degU(m?.feels)), g("H: " + deg(m?.hi)), g("L: " + deg(m?.lo)));
    const strip = (n, colW) => { const hours = [{ now: true, temp: m.temp, code: m.code, day: m.isDay }, ...m.next.slice(0, n - 1).map(h => ({ at: h[0], temp: h[1], code: h[2], day: h[3] === 1 }))];
      return HStack({ spacing: 0, maxWidth: "infinity" }, hours.map((h, i) => [i ? Spacer({ minLength: 0 }) : null, VStack({ spacing: 6, width: colW }, t(h.now ? "Now" : hour(h.at), 13, h.now ? "semibold" : "regular", { color: h.now ? INK : GRAY, fixedSize: true }), icon(h.code, h.day), t(deg(h.temp), 15, "regular", { monospacedDigit: true, fixedSize: true }))])); };
    const daysList = (W, rows, rowH) => { const lo = Math.min(...m.all.map(d => d[2])), hi = Math.max(...m.all.map(d => d[1])), bar = W - 48 - 24 - 72 - 32, x = v => bar * (v - lo) / Math.max(1, hi - lo), right = { monospacedDigit: true, width: 36, frameAlign: "trailing" };
      return List({ id: "days", spacing: 0 }, Header({ height: 32 }, g("Next days", 15, LEFT)), m.days.slice(0, rows).map(d => HStack({ spacing: 8, height: rowH, maxWidth: "infinity" },
        t(formatOf(ctx.locale, { weekday: "short", timeZone: zone }).format(new Date(d[0] + 43200000)), 15, "semibold", { width: 48, frameAlign: "leading" }), ZStack({ width: 24 }, icon(d[3], true)),   // 17 pt
        g(deg(d[2]), 15, right), ZStack({ align: "leading", width: bar, height: 8 }, Capsule({ fill: TRACK, width: bar, height: 8 }), Capsule({ fill: INK, width: Math.max(8, x(d[1]) - x(d[2])), height: 8, offset: { x: x(d[2]) } })), t(deg(d[1]), 15, "semibold", right)))); };
    const city = (size, o = {}) => t(placeOf(ctx), size, "semibold", { ...LEFT, minScale: 0.6, ...o });
    const now = m ? HStack({ spacing: 6 }, icon(m.code, m.isDay, 17), g(word(m.code), 15, { fixedSize: true })) : null;
    if (!m) return VStack({ align: "leading", spacing: 0, ...base }, city(f === "small" ? 17 : 20), Spacer({ minLength: 4 }), dots(null, f === "small" ? 7 : 10, 122, { opacity: 0.2 }), Spacer({ minLength: 4 }), g(ctx.loadError ? "No weather yet" : "Loading weather", 15, LEFT));
    if (f === "small") return VStack({ align: "leading", spacing: 0, ...base }, HStack({ spacing: 6, maxWidth: "infinity" }, city(17), icon(m.code, m.isDay, 17)), Spacer({ minLength: 4 }), dots(m.temp, 7, 122), Spacer({ minLength: 4 }), VStack({ align: "leading", spacing: 6, ...LEFT }, g(word(m.code), 13, LEFT), g("H:" + deg(m.hi) + " L:" + deg(m.lo), 13, LEFT)));
    if (f === "medium") return HStack({ align: "top", spacing: 16, ...base },
      VStack({ align: "leading", spacing: 0, width: 118, maxHeight: "infinity" }, city(20), Spacer({ minLength: 4 }), dots(m.temp, 7, 118), Spacer({ minLength: 4 }), g("H:" + deg(m.hi) + " L:" + deg(m.lo), 13, LEFT)),
      VStack({ align: "leading", spacing: 0, width: 168, maxHeight: "infinity" }, HStack({ spacing: 6, maxWidth: "infinity" }, icon(m.code, m.isDay, 17), g(word(m.code), 15, { ...LEFT, minScale: 0.7 }), refresh), Spacer({ minLength: 4 }), strip(4, 42)));
    const top = (W, p) => [HStack({ spacing: 8, maxWidth: "infinity", height: 41 }, city(34), now), g(date(true), 15, LEFT), gap, dots(m.temp, p, W), gap, feels];
    if (f === "large") return VStack({ align: "leading", spacing: 0, ...base }, top(302, 11), gap, rule, nextRow, strip(5, 52));
    if (f === "extraLarge") return VStack({ align: "leading", spacing: 0, ...base }, top(302, 11), gap, rule, nextRow, strip(5, 52), gap, rule, gap, daysList(302, 4, 38));
    return HStack({ align: "top", spacing: 32, ...base }, VStack({ align: "leading", spacing: 0, width: 335, maxHeight: "infinity" }, ...top(335, 14)),
      VStack({ align: "leading", spacing: 0, width: 335, maxHeight: "infinity" }, nextRow, strip(5, 52), gap, rule, gap, daysList(335, 4, 38)));
  },
};
