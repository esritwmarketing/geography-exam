// 114 學年度分科地理第 9–10 題：座標、日出幾何與等高線。
// 甲乙丙丁座標由考題圖 3 依公里格線比例、以水母丁三角點與樟原橋兩地標換算（OpenStreetMap 座標），誤差估計數十公尺。
export const POINTS = [
  { id: "甲", lon: 121.460883, lat: 23.397670 },
  { id: "乙", lon: 121.475999, lat: 23.400139 },
  { id: "丙", lon: 121.469222, lat: 23.404680 },
  { id: "丁", lon: 121.476389, lat: 23.406603 },
];
// 用來檢查對位的圖上高程點
export const CHECKS = [
  { name: "水母丁 379", lon: 121.469719, lat: 23.397211, elev: 379 },
  { name: "325 高程點", lon: 121.471534, lat: 23.405408, elev: 325 },
  { name: "163 高程點", lon: 121.477720, lat: 23.405472, elev: 163 },
];
export const EXTENT = { xmin: 121.45829, xmax: 121.48763, ymin: 23.39199, ymax: 23.41031 };
export const DATE_UTC = Date.UTC(2025, 11, 31, 22, 0, 0); // 2026/1/1 06:00 臺灣時間
export const EYE = 1.6;

const R = 6371000, K = 0.13, RAD = Math.PI / 180;

export function offset(lon, lat, azimuth, dist) {
  return [
    lon + dist * Math.sin(azimuth * RAD) / (111320 * Math.cos(lat * RAD)),
    lat + dist * Math.cos(azimuth * RAD) / 110750,
  ];
}

// 太陽位置（NOAA 簡式），回傳幾何高度角與方位角（度，北起順時針）
export function sunPosition(ms, lon, lat) {
  const d = ms / 86400000 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) * 15;
  const H = (gmst + lon) * RAD - ra;
  const la = lat * RAD;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  return { alt: alt / RAD, az: (az / RAD + 360) % 360 };
}

// 大氣折射（Bennett），h 為視高度角（度）
export function refraction(h) {
  const x = Math.max(h, -1);
  return 1 / Math.tan((x + 7.31 / (x + 4.4)) * RAD) / 60;
}

// 某方向的地平線仰角：考慮地球曲率與折射
export function horizonAngle(eyeElev, dists, elevs) {
  let best = -90, at = 0, z = 0;
  dists.forEach((d, i) => {
    const h = Math.max(elevs[i], 0);
    const a = Math.atan((h - eyeElev) / d - d * (1 - K) / (2 * R)) / RAD;
    if (a > best) { best = a; at = d; z = h; }
  });
  return { angle: best, dist: at, elev: z };
}

export function interp(list, az) {
  if (az <= list[0].az) return list[0].angle;
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1], b = list[i];
    if (az <= b.az) return a.angle + (b.angle - a.angle) * (az - a.az) / (b.az - a.az);
  }
  return list[list.length - 1].angle;
}

// 太陽上緣第一次高過地平線的時刻
export function firstLight(point, horizon) {
  for (let t = DATE_UTC; t < DATE_UTC + 4 * 3600000; t += 5000) {
    const s = sunPosition(t, point.lon, point.lat);
    const hz = interp(horizon, s.az);
    if (s.alt + 0.266 + refraction(hz) >= hz) return { ms: t, az: s.az, horizon: hz };
  }
  return null;
}

export function clock(ms, seconds = false) {
  return new Date(ms + 8 * 3600000).toISOString().slice(11, seconds ? 19 : 16);
}

// marching squares；grid.z 由南到北、由西到東。回傳經緯度線段。
export function contours(grid, interval) {
  const { nx, ny, z } = grid, out = [];
  const lon = i => EXTENT.xmin + (EXTENT.xmax - EXTENT.xmin) * i / (nx - 1);
  const lat = j => EXTENT.ymin + (EXTENT.ymax - EXTENT.ymin) * j / (ny - 1);
  let max = 0;
  for (const v of z) if (v > max) max = v;
  for (let level = interval; level < max; level += interval) {
    const segs = [];
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const v = c.map(([x, y]) => z[y * nx + x]);
      const cut = [];
      for (let k = 0; k < 4; k++) {
        const a = v[k], b = v[(k + 1) % 4];
        if ((a >= level) !== (b >= level)) {
          const f = (level - a) / (b - a), p = c[k], q = c[(k + 1) % 4];
          cut.push([lon(p[0] + (q[0] - p[0]) * f), lat(p[1] + (q[1] - p[1]) * f)]);
        }
      }
      for (let k = 0; k + 1 < cut.length; k += 2) segs.push([cut[k], cut[k + 1]]);
    }
    out.push({ level, segs });
  }
  return out;
}

// 在 canvas 上畫「重繪版圖 3」
export function drawContourMap(ctx, w, h, grid, interval = 10, opts = {}) {
  const X = lon => (lon - EXTENT.xmin) / (EXTENT.xmax - EXTENT.xmin) * w;
  const Y = lat => (EXTENT.ymax - lat) / (EXTENT.ymax - EXTENT.ymin) * h;
  const s = w / 900;
  ctx.fillStyle = "#fbf8f0"; ctx.fillRect(0, 0, w, h);
  const cellW = w / (grid.nx - 1), cellH = h / (grid.ny - 1);
  ctx.fillStyle = "#bcd9ee";
  for (let j = 0; j < grid.ny; j++) for (let i = 0; i < grid.nx; i++)
    if (grid.z[j * grid.nx + i] <= 1) ctx.fillRect((i - 0.5) * cellW, h - (j + 0.5) * cellH, cellW + 1, cellH + 1);
  for (const { level, segs } of contours(grid, interval)) {
    const bold = level % (interval >= 50 ? interval * 5 : 50) === 0;
    ctx.strokeStyle = bold ? "#7a4a1e" : "#b88a5c";
    ctx.lineWidth = (bold ? 1.9 : 0.8) * s;
    ctx.beginPath();
    for (const [a, b] of segs) { ctx.moveTo(X(a[0]), Y(a[1])); ctx.lineTo(X(b[0]), Y(b[1])); }
    ctx.stroke();
    if (level % 100 === 0 && segs.length > 20) {
      const [p] = segs[Math.floor(segs.length * 0.5)];
      label(ctx, String(level), X(p[0]), Y(p[1]), 14 * s, "#7a4a1e");
    }
  }
  for (const c of CHECKS) {
    const x = X(c.lon), y = Y(c.lat);
    ctx.fillStyle = "#333"; ctx.beginPath();
    ctx.moveTo(x, y - 5 * s); ctx.lineTo(x + 5 * s, y + 4 * s); ctx.lineTo(x - 5 * s, y + 4 * s); ctx.fill();
    label(ctx, c.name, x, y + 14 * s, 13 * s, "#333");
  }
  label(ctx, "八仙洞", X(121.4764), Y(23.3958), 15 * s, "#333");
  label(ctx, "樟原橋", X(121.4815), Y(23.4004), 15 * s, "#333");
  label(ctx, "太平洋", X(121.4852), Y(23.3945), 18 * s, "#1c5d8c");
  for (const p of POINTS) {
    const x = X(p.lon), y = Y(p.lat);
    ctx.fillStyle = opts.highlight === p.id ? "#d7261e" : "#111";
    ctx.beginPath(); ctx.arc(x, y, 7 * s, 0, 7); ctx.fill();
    label(ctx, p.id, x, y + 22 * s, 26 * s, ctx.fillStyle);
  }
  // 比例尺與指北
  const m500 = 500 / (111320 * Math.cos(23.4 * RAD)) / (EXTENT.xmax - EXTENT.xmin) * w;
  ctx.fillStyle = "#111"; ctx.fillRect(16 * s, h - 22 * s, m500, 5 * s);
  label(ctx, "500 公尺", 16 * s + m500 / 2, h - 34 * s, 14 * s, "#111");
  label(ctx, "▲", w - 26 * s, 22 * s, 20 * s, "#111");
  label(ctx, "N", w - 26 * s, 42 * s, 18 * s, "#111");
  return { X, Y };
}

export function label(ctx, text, x, y, size, color) {
  ctx.font = `bold ${size}px "Microsoft JhengHei", sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = size / 4; ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineJoin = "round";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}
