// 圖解：往日出方向看到的地平線與太陽路徑。網頁繪圖用。
import { sunPosition, refraction, interp, clock, label, DATE_UTC } from "./geo.js";

const AZ0 = 105, AZ1 = 135, EL0 = -3, EL1 = 30;

export function sunAt(point, ms) {
  const s = sunPosition(ms, point.lon, point.lat);
  const hz = interp(point.horizon, s.az);
  const apparent = s.alt + refraction(Math.max(s.alt, -0.6));
  return { az: s.az, el: apparent, lit: s.alt + 0.266 + refraction(hz) >= hz };
}

// 在 (x,y,w,h) 畫某一點的天際線；ms 有給就畫當下的太陽
export function drawSkyline(ctx, point, x, y, w, h, ms, scale = 1) {
  const X = az => x + (az - AZ0) / (AZ1 - AZ0) * w;
  const Y = el => y + h - (el - EL0) / (EL1 - EL0) * h;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = "#fde9c8"; ctx.fillRect(x, y, w, h);

  // 太陽路徑
  ctx.strokeStyle = "#e8890c"; ctx.lineWidth = 2.5 * scale; ctx.setLineDash([6 * scale, 5 * scale]);
  ctx.beginPath();
  for (let t = DATE_UTC; t < DATE_UTC + 3.5 * 3600000; t += 120000) {
    const s = sunAt(point, t);
    ctx.lineTo(X(s.az), Y(s.el));
  }
  ctx.stroke(); ctx.setLineDash([]);
  if (ms != null) {
    const s = sunAt(point, ms);
    ctx.fillStyle = "#f9a21b"; ctx.beginPath(); ctx.arc(X(s.az), Y(s.el), 11 * scale, 0, 7); ctx.fill();
  }

  // 地形（或海面）天際線
  const sea = point.horizon.every(v => v.elev <= 1 || v.angle < 0.3);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  for (const v of point.horizon) ctx.lineTo(X(v.az), Y(v.angle));
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fillStyle = sea ? "#3f7ea6" : "#4d6b45"; ctx.fill();

  // 曙光位置
  const f = point.light;
  ctx.strokeStyle = "#d7261e"; ctx.lineWidth = 3 * scale;
  ctx.beginPath(); ctx.arc(X(f.az), Y(f.horizon), 9 * scale, 0, 7); ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = "#8a7b62"; ctx.lineWidth = scale; ctx.strokeRect(x, y, w, h);
  label(ctx, `${point.id}　${clock(f.ms)} 見到曙光`, x + w / 2, y + 22 * scale, 22 * scale,
    point.id === "乙" ? "#d7261e" : "#222");
  for (const [az, name] of [[112.5, "東南東"], [135, "東南"]]) {
    const px = Math.min(X(az), x + w - 22 * scale);
    label(ctx, name, px, y + h - 12 * scale, 14 * scale, "#222");
  }
}
