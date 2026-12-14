// © 2026 互動國際（idt）。本程式由互動國際製作，未經同意請勿複製、改作或轉載。
const $ = s => document.querySelector(s);
const narrow = matchMedia("(max-width:760px)");

// ── 圖 9 座標換算：裁切圖的像素 → 經緯度（依圖上經緯度刻度）──
const ll = ([x, y]) => [
  121 + (24 + ((x + 206) / 1.2315 - 260) / 372) / 60,
  23 + (41 - ((y + 603) / 1.2315 - 940) / 404) / 60
];
const PTS = { 甲: ll([1280, 487]), 乙: ll([1163, 775]), 丙: ll([1149, 811]), 丁: ll([1097, 935]) };
const LEVEES = [
  [[430, 333], [560, 357], [660, 380], [790, 420], [930, 470], [1070, 520], [1200, 575], [1320, 625], [1440, 665], [1563, 695]],
  [[308, 450], [385, 452], [500, 480], [660, 525], [830, 583], [925, 615], [1000, 632], [1100, 665], [1240, 715], [1340, 755], [1450, 795], [1563, 845]]
].map(l => l.map(ll));
const DAMAGE = [[1278, 775], [1291, 863], [848, 916], [862, 947], [833, 970], [817, 1056], [1172, 1025], [1028, 1058], [895, 1133], [985, 1119], [983, 1145], [976, 1158], [956, 1163], [945, 1167], [1066, 1108], [1078, 1106]].map(ll);
const FLOW = [
  [[1100, 705], [1010, 800], [930, 880], [865, 935], [835, 1010]],
  [[1200, 750], [1140, 860], [1075, 960], [1035, 1045], [985, 1110]],
  [[1270, 780], [1262, 880], [1200, 990], [1090, 1085]]
].map(l => l.map(ll));
const APEX = [121.4000, 23.6878];

// ── 作答 ──
const chosen = {};
document.querySelectorAll(".opts[data-q]").forEach(box => box.onclick = e => {
  const btn = e.target.closest(".opt");
  if (!btn || btn.disabled) return;
  chosen[box.dataset.q] = btn.dataset.v;
  box.querySelectorAll(".opt").forEach(b => b.classList.toggle("sel", b === btn));
});

// 第 41 題作答圖：甲到 120 公尺端點為作答區已畫好的部分，乙丙丁由使用者拖曳
const GIVEN = [[0, 119], [365, 120], [395, 122], [415, 124], [450, 124], [470, 122], [485, 120], [650, 120], [815, 122], [955, 120]];
const HANDLES = [{ id: "乙", m: 1195, v: 120, a: 118 }, { id: "丙", m: 1325, v: 120, a: 116 }, { id: "丁", m: 1800, v: 120, a: 114 }];
const X = m => 52 + m * 568 / 1800, Y = h => 292 - (h - 112) * 16;
let locked = false, touched = false;
const svg = $("#ansChart");
const line = (list, color, extra = "") => `<polyline points="${list.map(([m, h]) => X(m) + "," + Y(h)).join(" ")}" fill="none" stroke="${color}" stroke-width="3" ${extra}/>`;
function drawAns() {
  let s = "";
  for (let h = 112; h <= 128; h += 2) s += `<line x1="${X(0)}" x2="${X(1800)}" y1="${Y(h)}" y2="${Y(h)}" stroke="#d5dbe4"/><text x="${X(0) - 7}" y="${Y(h) + 5}" text-anchor="end" font-size="15">${h}</text>`;
  for (let m = 0; m <= 1800; m += 300) s += `<text x="${X(m)}" y="312" text-anchor="${m === 1800 ? "end" : "middle"}" font-size="15">${m}</text>`;
  s += `<text x="${X(900)}" y="334" text-anchor="middle" font-size="15">橫軸：水平距離；縱軸：高程（公尺）</text><text x="${X(0)}" y="30" font-size="17" font-weight="bold">甲</text>`;
  for (const p of HANDLES) s += `<line x1="${X(p.m)}" x2="${X(p.m)}" y1="${Y(128)}" y2="${Y(112)}" stroke="#aab2c0" stroke-dasharray="5 4"/><text x="${X(p.m) - (p.m === 1800 ? 8 : 0)}" y="30" text-anchor="middle" font-size="17" font-weight="bold">${p.id}</text>`;
  s += line(GIVEN, "#d7261e") + line([[955, 120], ...HANDLES.map(p => [p.m, p.v])], "#111");
  if (locked) s += line([[955, 120], ...HANDLES.map(p => [p.m, p.a])], "#1b7f3b", 'stroke-dasharray="7 5"')
    + HANDLES.map(p => `<circle cx="${X(p.m)}" cy="${Y(p.a)}" r="5" fill="#1b7f3b"/>`).join("");
  s += HANDLES.map((p, i) => `<g class="h" data-i="${i}" ${locked ? "" : 'tabindex="0"'} role="slider" aria-label="${p.id}點高度" aria-valuemin="112" aria-valuemax="128" aria-valuenow="${p.v}">
    <rect x="${X(p.m) - 20}" y="${Y(128)}" width="40" height="${Y(112) - Y(128)}" fill="transparent"/>
    <circle class="dot" cx="${X(p.m)}" cy="${Y(p.v)}" r="9" fill="#111" stroke="white" stroke-width="2"/>
    <text x="${X(p.m) - 12}" y="${Y(p.v) + (i === 1 ? 24 : -10)}" text-anchor="end" font-size="16" font-weight="bold">${p.v}</text></g>`).join("");
  svg.innerHTML = s;
}
function setH(i, v) {
  HANDLES[i].v = Math.max(112, Math.min(128, v)); touched = true; drawAns();
}
const heightAt = e => {
  const r = svg.getBoundingClientRect();
  return Math.round((112 + (292 - (e.clientY - r.top) * 340 / r.height) / 16) / 2) * 2;
};
let dragging = null;
svg.onpointerdown = e => {
  const g = e.target.closest(".h");
  if (!g || locked) return;
  dragging = +g.dataset.i; svg.setPointerCapture(e.pointerId); setH(dragging, heightAt(e)); e.preventDefault();
};
svg.onpointermove = e => { if (dragging !== null) setH(dragging, heightAt(e)); };
svg.onpointerup = svg.onpointercancel = () => { dragging = null; };
svg.onkeydown = e => {
  const g = e.target.closest(".h");
  const d = { ArrowUp: 2, ArrowDown: -2 }[e.key];
  if (!g || !d || locked) return;
  e.preventDefault();
  const i = +g.dataset.i;
  setH(i, HANDLES[i].v + d); svg.querySelector(`.h[data-i="${i}"]`).focus();
};
drawAns();

$("#submit").onclick = () => {
  if (!chosen[39] || !chosen[40]) { alert("第 39、40 題都選好再看答案。"); return; }
  let ok = 0;
  document.querySelectorAll(".opts[data-q]").forEach(box => {
    const a = box.dataset.answer, mine = chosen[box.dataset.q];
    if (a === mine) ok++;
    box.querySelectorAll(".opt").forEach(b => {
      b.disabled = true; b.classList.remove("sel");
      if (b.dataset.v === a) b.classList.add("right"); else if (b.dataset.v === mine) b.classList.add("wrong");
    });
  });
  const [b, c, d] = HANDLES.map(p => p.v === p.a);
  const seg = [b, b && c, c && d].filter(Boolean).length;
  const grade = seg === 3 ? "完全給分" : seg ? "部分給分" : "不給分";
  $("#m1").textContent = touched
    ? `你畫的：乙 ${HANDLES[0].v}、丙 ${HANDLES[1].v}、丁 ${HANDLES[2].v} 公尺，三個線段對 ${seg} 個（${grade}）。`
    : "你的剖面：（未作答）";
  $("#m2").textContent = "你的答案：" + ($("#why").value.trim() || "（未作答）");
  $("#why").disabled = true; locked = true; drawAns();
  $("#score").textContent = `選擇題你答對 ${ok} 題（共 2 題）。第 41 題剖面已自動比對，推論依據請對照下方參考答案自評。`;
  $("#submit").hidden = true; $("#ans").hidden = false;
  $("#score").scrollIntoView({ behavior: "smooth" });
};
const showBig = src => { $("#big img").src = src; $("#big").showModal(); };
$("#fig9").onclick = e => showBig(e.target.src);
$("#big").onclick = () => $("#big").close();

// ── 分頁（地圖第一次打開才載入）──
document.querySelectorAll("calcite-tab-title").forEach(t => t.addEventListener("calciteTabsActivate", () => {
  if (t.dataset.tab === "fan") init3D().catch(fail("#fanStatus"));
  if (t.dataset.tab === "sec") init2D().catch(fail("#profNote"));
}));
const fail = sel => err => { console.error(err); $(sel).textContent = "地圖資料載入失敗，請重新整理頁面再試。"; };
const goTab = tab => { $(`calcite-tab-title[data-tab="${tab}"]`).click(); $("calcite-tabs").scrollIntoView({ behavior: "smooth" }); };
$("#goFan").onclick = () => goTab("fan");
$("#goSec").onclick = () => goTab("sec");

// ── 地圖共用 ──
const ELEV = "https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer";
let shared;
const lib = () => shared ||= (async () => {
  const [Map, Graphic, GraphicsLayer, WebTileLayer, Basemap, ElevationLayer, Point, Extent, config] = await $arcgis.import([
    "@arcgis/core/Map", "@arcgis/core/Graphic", "@arcgis/core/layers/GraphicsLayer", "@arcgis/core/layers/WebTileLayer",
    "@arcgis/core/Basemap", "@arcgis/core/layers/ElevationLayer", "@arcgis/core/geometry/Point",
    "@arcgis/core/geometry/Extent", "@arcgis/core/config"]);
  const key = ["localhost", "127.0.0.1"].includes(location.hostname) ? "" : window.ARCGIS_API_KEY; // 金鑰只認正式網址
  if (key) config.apiKey = key;
  const elevation = new ElevationLayer({ url: ELEV });
  const sampler = await elevation.createElevationSampler(
    new Extent({ xmin: 121.388, ymin: 23.658, xmax: 121.460, ymax: 23.704, spatialReference: { wkid: 4326 } }),
    { demResolution: "finest-contiguous" });
  const elev = ([longitude, latitude]) => sampler.queryElevation(new Point({ longitude, latitude })).z;

  // 台灣圖資用測繪中心：正射影像圖（通用）＋臺灣通用電子地圖透明（繁體中文註記）
  const tile = id => new WebTileLayer({ urlTemplate: `https://wmts.nlsc.gov.tw/wmts/${id}/default/GoogleMapsCompatible/{level}/{row}/{col}`, copyright: "內政部國土測繪中心" });
  const only = id => new Basemap({ baseLayers: [tile(id)] });
  // [按鈕文字, 底圖, 是否疊電子地圖透明]。Esri 用不含註記的影像樣式，避免出現非繁體中文地名
  const BASES = [["正射影像＋電子地圖（測繪中心）", () => only("PHOTO2"), true], ["電子地圖（測繪中心）", () => only("EMAP2"), false],
    ["Esri 衛星影像＋電子地圖", () => key ? "arcgis/imagery/standard" : "satellite", true]];
  const baseSwitch = (box, map, overlay) => {
    const btns = BASES.map(([name, make, over], n) => {
      const b = document.createElement("calcite-button");
      b.textContent = name; b.scale = "s"; b.appearance = n ? "outline" : "solid";
      b.onclick = () => { map.basemap = make(); overlay.visible = over; btns.forEach((x, i) => x.appearance = i === n ? "solid" : "outline"); };
      $(box).append(b); return b;
    });
  };
  const paths = list => ({ type: "polyline", paths: list, spatialReference: { wkid: 4326 } });
  const point = ([longitude, latitude]) => ({ type: "point", longitude, latitude });
  const stroke = (list, color, width, style = "solid") => new Graphic({ geometry: paths(list), symbol: { type: "simple-line", color, width, style } });
  const text = (p, str, size = 13, yoffset = 0) => new Graphic({ geometry: point(p),
    symbol: { type: "text", text: str, color: "#111", haloColor: "white", haloSize: 2, yoffset, font: { size, weight: "bold", family: "sans-serif" } } });
  const dot = (p, color, size, outline = "white") => new Graphic({ geometry: point(p),
    symbol: { type: "simple-marker", style: "circle", color, size, outline: { color: outline, width: 2 } } });
  // 堤防：深色襯底＋白線
  const levees = () => [stroke(LEVEES, "#1c2330", 4.5), stroke(LEVEES, "white", 2)];
  return { Map, Graphic, GraphicsLayer, sampler, elev, tile, only, baseSwitch, stroke, text, dot, levees, paths, point };
})();

// ── 等高線：高程格網 → marching squares ──
function contours(elev) {
  const x0 = 121.392, x1 = 121.457, y0 = 23.661, y1 = 23.701, step = 0.0002;
  const nx = Math.round((x1 - x0) / step) + 1, ny = Math.round((y1 - y0) / step) + 1;
  const raw = Array.from({ length: ny }, (_, j) => Array.from({ length: nx }, (_, i) => elev([x0 + i * step, y0 + j * step])));
  const g = raw.map((r, j) => r.map((v, i) => { // 3×3 平滑，減少雜訊
    let s = 0, n = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const w = raw[j + a]?.[i + b]; if (w !== undefined) { s += w; n++; } }
    return s / n;
  }));
  const out = [];
  for (let level = 110; level <= 200; level += 2) {
    const segs = [];
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], cut = [];
      const z = c.map(([a, b]) => g[b][a]);
      if (Math.max(...z) - Math.min(...z) > 3) continue; // 山坡太陡、線會擠成一片，只畫平緩的扇面
      for (let k = 0; k < 4; k++) {
        const [ax, ay] = c[k], [bx, by] = c[(k + 1) % 4], a = g[ay][ax], b = g[by][bx];
        if ((a < level) !== (b < level)) { const t = (level - a) / (b - a); cut.push([x0 + (ax + (bx - ax) * t) * step, y0 + (ay + (by - ay) * t) * step]); }
      }
      for (let k = 0; k + 1 < cut.length; k += 2) segs.push([cut[k], cut[k + 1]]);
    }
    if (segs.length) out.push({ level, segs });
  }
  return out;
}

// ── 3D 沖積扇 ──
let started3D;
function init3D() {
  return started3D ||= (async () => {
    const L = await lib();
    const [SceneView, BaseElevationLayer, ElevationLayer] = await $arcgis.import([
      "@arcgis/core/views/SceneView", "@arcgis/core/layers/BaseElevationLayer", "@arcgis/core/layers/ElevationLayer"]);
    const Tall = BaseElevationLayer.createSubclass({
      properties: { factor: null },
      load() { this._src = new ElevationLayer({ url: ELEV }); this.addResolvingPromise(this._src.load()); },
      async fetchTile(level, row, col, options) {
        const data = await this._src.fetchTile(level, row, col, options);
        data.values = data.values.map(v => v === data.noDataValue ? v : v * this.factor);
        return data;
      }
    });
    const ground = f => ({ layers: [new Tall({ factor: f })] });

    const overlay = L.tile("EMAP2"), lines = new L.GraphicsLayer({ elevationInfo: { mode: "on-the-ground" } });
    const fan = new L.GraphicsLayer({ elevationInfo: { mode: "on-the-ground" } });
    const marks = new L.GraphicsLayer({ elevationInfo: { mode: "relative-to-ground", offset: 40 } });
    const map = new L.Map({ basemap: L.only("PHOTO2"), ground: ground(4), layers: [overlay, lines, fan, marks] });
    // 鏡頭直接指定位置；手機畫面窄，拉遠一點
    const VIEWS = {
      east: () => narrow.matches
        ? { position: { longitude: 121.508, latitude: 23.674, z: 5600 }, heading: 275, tilt: 62 }
        : { position: { longitude: 121.479, latitude: 23.677, z: 3600 }, heading: 275, tilt: 62 },
      top: () => ({ position: { longitude: 121.424, latitude: 23.681, z: narrow.matches ? 19000 : 11000 }, heading: 0, tilt: 0 })
    };
    const view = new SceneView({ container: "view3d", map, popupEnabled: false, camera: VIEWS.east() });
    await view.when();

    // 扇形展開方向（示意）
    const rays = [50, 75, 100, 125, 148].map(b => {
      const r = b * Math.PI / 180, d = 3600;
      return [APEX, [APEX[0] + d * Math.sin(r) / 101960, APEX[1] + d * Math.cos(r) / 110750]];
    });
    fan.add(L.stroke(rays, "#e8590c", 2.5, "dash"));
    fan.addMany(L.levees());
    fan.add(L.stroke([[PTS.甲, PTS.丁]], "#111", 2));

    const label3d = (p, str) => new L.Graphic({ geometry: L.point(p), symbol: { type: "point-3d",
      symbolLayers: [{ type: "text", text: str, size: 13, material: { color: "white" }, halo: { color: "#111", size: 2 }, font: { weight: "bold" } }],
      verticalOffset: { screenLength: 30, maxWorldLength: 600, minWorldLength: 20 }, callout: { type: "line", color: "white", size: 1 } } });
    marks.addMany([label3d(APEX, "扇頂（出山口）"), label3d([121.4232, 23.6690], "光復市街")]);

    for (const { level, segs } of contours(L.elev)) {
      const main = level % 10 === 0;
      lines.add(L.stroke(segs, main ? [255, 216, 77, .95] : [255, 216, 77, .55], main ? 1.6 : .7));
      if (main && level >= 120 && level <= 160) {
        const near = segs.reduce((best, s) => Math.abs(s[0][1] - 23.6935) < Math.abs(best[0][1] - 23.6935) && s[0][0] > 121.404 ? s : best, segs[0]);
        marks.add(label3d(near[0], level + " 公尺"));
      }
    }
    $("#fanStatus").textContent = "高度放大 4 倍，扇面的起伏才看得出來。";

    let factor = 4;
    const tools = $("#views");
    const add = (name, fn) => {
      const b = document.createElement("calcite-button");
      b.textContent = name; b.scale = "s"; b.appearance = "outline"; b.onclick = () => fn(b); tools.append(b); return b;
    };
    add("從東邊斜看", () => view.goTo(VIEWS.east()));
    add("正上方俯視", () => view.goTo(VIEWS.top()));
    add("隱藏等高線", b => { lines.visible = !lines.visible; b.textContent = lines.visible ? "隱藏等高線" : "顯示等高線"; });
    add("改回實際高度", b => {
      factor = factor === 4 ? 1 : 4; map.ground = ground(factor);
      b.textContent = factor === 4 ? "改回實際高度" : "高度放大 4 倍";
      $("#fanStatus").textContent = factor === 4 ? "高度放大 4 倍，扇面的起伏才看得出來。" : "目前是實際高度：扇面坡度很緩，肉眼幾乎看不出起伏。";
    });
    L.baseSwitch("#bases3d", map, overlay);
  })();
}

// ── 剖面與淹水 ──
let started2D;
function init2D() {
  return started2D ||= (async () => {
    const L = await lib();
    const [MapView] = await $arcgis.import(["@arcgis/core/views/MapView"]);
    const overlay = L.tile("EMAP2");
    const base = new L.GraphicsLayer(), flood = new L.GraphicsLayer({ visible: false }), sec = new L.GraphicsLayer();
    const map = new L.Map({ basemap: L.only("PHOTO2"), layers: [overlay, base, flood, sec] });
    const view = new MapView({ container: "view2d", map, popupEnabled: false, constraints: { snapToZoom: false },
      extent: { xmin: 121.405, ymin: 23.664, xmax: 121.450, ymax: 23.689, spatialReference: { wkid: 4326 } } });

    base.addMany(L.levees());
    for (const p of DAMAGE) base.add(L.dot(p, "white", 8, "#c4123c"));
    for (const f of FLOW) {
      flood.add(L.stroke([f], "white", 7));
      flood.add(new L.Graphic({ geometry: L.paths([f]), symbol: { type: "simple-line", color: "#0b6fd6", width: 4,
        marker: { style: "arrow", placement: "end", color: "#0b6fd6" } } }));
    }

    let ends = [PTS.甲, PTS.丁], cursor = null, data = [], dist = 0;
    const isExam = () => ends[0] === PTS.甲 && ends[1] === PTS.丁;
    function drawLine() {
      sec.removeAll(); cursor = null;
      sec.add(L.stroke([ends], "white", 5)); sec.add(L.stroke([ends], "#111", 2.5));
      if (isExam()) for (const [id, p] of Object.entries(PTS)) {
        sec.add(L.dot(p, "#111", id === "甲" || id === "丁" ? 13 : 8));
        sec.add(L.text([p[0] + (id === "乙" ? .0011 : -.0011), p[1]], id, 15, -5));
      } else ends.forEach((p, i) => { sec.add(L.dot(p, "#111", 13)); sec.add(L.text(p, i ? "終點" : "起點", 13, 10)); });
    }

    const W = 640, H = 300, x0 = 46, x1 = 624, y0 = 260, y1 = 34;
    let px, py;
    function profile() {
      const [a, b] = ends;
      dist = Math.hypot((b[0] - a[0]) * 101960, (b[1] - a[1]) * 110750);
      data = Array.from({ length: 181 }, (_, i) => {
        const t = i / 180, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        return { m: dist * t, p, h: L.elev(p) };
      });
      const hs = data.map(d => d.h);
      const lo = Math.floor((Math.min(...hs) - 1) / 2) * 2, hi = Math.max(lo + 8, Math.ceil((Math.max(...hs) + 1) / 2) * 2);
      const tick = Math.max(2, Math.ceil((hi - lo) / 10 / 2) * 2);
      px = m => x0 + (x1 - x0) * m / (dist || 1); py = h => y0 - (y0 - y1) * (h - lo) / (hi - lo);
      let s = "";
      for (let h = lo; h <= hi; h += tick) s += `<line x1="${x0}" x2="${x1}" y1="${py(h)}" y2="${py(h)}" stroke="#d5dbe4"/><text x="${x0 - 6}" y="${py(h) + 5}" text-anchor="end" font-size="14">${h}</text>`;
      if (isExam()) {
        s += `<rect x="${px(455)}" y="${y1}" width="${px(900) - px(455)}" height="${y0 - y1}" fill="#cfe8fb" opacity=".55"/><text x="${px(677)}" y="${y1 + 18}" text-anchor="middle" font-size="16" font-weight="bold" fill="#0b4f8a">河道</text>`;
        for (const [m, t] of [[430, "堤防"], [908, "堤防"]]) s += `<line x1="${px(m)}" x2="${px(m)}" y1="${y1}" y2="${y0}" stroke="#5a6475" stroke-dasharray="3 3"/><text x="${px(m)}" y="${y0 - 6}" text-anchor="middle" font-size="13">${t}</text>`;
        for (const [id, m] of [["甲", 0], ["乙", 1195], ["丙", 1325], ["丁", 1800]]) s += `<text x="${Math.min(px(m), x1 - 8)}" y="22" text-anchor="middle" font-size="17" font-weight="bold">${id}</text>`;
      }
      const pts = data.map(d => `${px(d.m)},${py(d.h)}`).join(" ");
      s += `<polygon points="${x0},${y0} ${pts} ${x1},${y0}" fill="#c9a978" opacity=".35"/><polyline points="${pts}" fill="none" stroke="#7a4f1d" stroke-width="2.5"/>`;
      if (isExam()) s += [[0, 119], [1195, 118], [1325, 116], [1800, 114]].map(([m, h]) => `<circle cx="${px(m)}" cy="${py(h)}" r="5" fill="#1b7f3b" stroke="white" stroke-width="1.5"/>`).join("");
      s += `<text x="${x0}" y="${y0 + 18}" font-size="14">0</text><text x="${x1}" y="${y0 + 18}" text-anchor="end" font-size="14">${Math.round(dist)} 公尺</text><text x="${(x0 + x1) / 2}" y="${y0 + 32}" text-anchor="middle" font-size="14">橫軸：水平距離；縱軸：高程（公尺）</text><g id="cur"></g>`;
      $("#prof").innerHTML = s;
      if (isExam()) {
        const bed = data.filter(d => d.m > 500 && d.m < 860).map(d => d.h);
        const river = Math.round(bed.reduce((t, v) => t + v, 0) / bed.length), town = Math.round(data.at(-1).h);
        $("#profNote").innerHTML = `河道約 <b>${river} 公尺</b>，丁點（往光復市街方向）約 <b>${town} 公尺</b>：河床比市街高約 <b>${river - town} 公尺</b>，水一旦越過南側堤防，就會往低處的市街流。<span class="src">綠點是大考中心參考答案的高度（丁為 114 公尺）；曲線是網路高程資料，會差約 1 公尺。</span>`;
      } else {
        $("#profNote").textContent = `剖面長 ${Math.round(dist)} 公尺，起點約 ${Math.round(data[0].h)} 公尺，終點約 ${Math.round(data.at(-1).h)} 公尺。`;
      }
    }

    // 在剖面圖上移動，地圖同步標出位置
    function hover(e) {
      const r = $("#prof").getBoundingClientRect();
      const x = (e.clientX - r.left - (r.width - r.height * W / H > 0 ? (r.width - r.height * W / H) / 2 : 0)) / Math.min(r.width / W, r.height / H);
      const i = Math.round((x - x0) / (x1 - x0) * 180);
      if (i < 0 || i > 180) return;
      const d = data[i];
      $("#cur").innerHTML = `<line x1="${px(d.m)}" x2="${px(d.m)}" y1="${y1}" y2="${y0}" stroke="#c4123c"/><circle cx="${px(d.m)}" cy="${py(d.h)}" r="5" fill="#c4123c"/><text x="${px(d.m) + (i > 130 ? -8 : 8)}" y="${y1 + 38}" text-anchor="${i > 130 ? "end" : "start"}" font-size="14" fill="#c4123c">${Math.round(d.m)} 公尺處：高程 ${d.h.toFixed(1)}</text>`;
      if (cursor) sec.remove(cursor);
      cursor = L.dot(d.p, "#c4123c", 12); sec.add(cursor);
    }
    $("#prof").onpointermove = $("#prof").onpointerdown = hover;

    // 拖曳剖面線端點
    let grab = null, waiting = false, down = null;
    view.on("pointer-down", e => { down = { x: e.x, y: e.y }; }); // 按下的位置；拖曳事件回報的起點可能已經移開
    view.on("drag", e => {
      if (e.action === "start") {
        const near = ends.map((p, i) => { const s = view.toScreen(L.dot(p, "#000", 1).geometry); return [Math.hypot(s.x - (down || e.origin).x, s.y - (down || e.origin).y), i]; }).sort((a, b) => a[0] - b[0])[0];
        grab = near[0] < 28 ? near[1] : null;
      }
      if (grab === null) return;
      e.stopPropagation();
      const m = view.toMap({ x: e.x, y: e.y });
      const p = [Math.max(121.389, Math.min(121.459, m.longitude)), Math.max(23.659, Math.min(23.703, m.latitude))];
      ends = ends.map((q, i) => i === grab ? p : q);
      if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; drawLine(); profile(); }); }
      if (e.action === "end") grab = null;
    });

    $("#reset").onclick = () => { ends = [PTS.甲, PTS.丁]; drawLine(); profile(); };
    $("#flood").onclick = () => {
      flood.visible = !flood.visible;
      $("#flood").textContent = flood.visible ? "隱藏淹水動線" : "顯示淹水動線";
      $("#flood").appearance = flood.visible ? "solid" : "outline";
    };
    L.baseSwitch("#bases2d", map, overlay);
    drawLine(); profile();
    // 依畫面大小算比例尺，讓甲到丁與受災位置完整入鏡（約寬 3.8 公里、高 3.4 公里）
    await view.when();
    requestAnimationFrame(() => {
      const res = Math.max(3800 / view.width, 3400 / view.height) / Math.cos(23.6745 * Math.PI / 180);
      view.goTo({ center: [121.433, 23.6745], scale: res * 3779.5 }, { animate: false });
    });
  })();
}
