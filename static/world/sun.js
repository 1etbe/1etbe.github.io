// 太陽：高雄（北緯 22.6°）真實的太陽路徑——東升西落、正午在南邊、冬天低夏天高。
// 世界的座標：+x 東、+y 上、+z 南（-z 北）。時間用當地時鐘的小時（0–24）當成太陽時，日期用今天。
// 世界（world.js）和日晷（works/sundial/）共用，天上的太陽和日晷的影子才對得起來。
export const LAT = 22.6;
const R = Math.PI / 180;

// 赤緯（度）：今天的太陽偏北或偏南多少（夏至 +23.4、冬至 −23.4）
export function declination(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  const n = Math.floor((date - start) / 86400000);
  return -23.44 * Math.cos((2 * Math.PI * (n + 10)) / 365);
}

// 太陽方向（單位向量 [x, y, z]）
export function sunDir(hour, dec = declination()) {
  const H = (hour - 12) * 15 * R, d = dec * R, l = LAT * R;
  const east = -Math.cos(d) * Math.sin(H);
  const north = Math.cos(l) * Math.sin(d) - Math.sin(l) * Math.cos(d) * Math.cos(H);
  const up = Math.sin(l) * Math.sin(d) + Math.cos(l) * Math.cos(d) * Math.cos(H);
  return [east, up, -north];
}

// 日出時刻（小時）：太陽上緣碰到地平線（−0.83°）
export function sunriseHour(dec = declination()) {
  const d = dec * R, l = LAT * R;
  const c = (Math.sin(-0.83 * R) - Math.sin(l) * Math.sin(d)) / (Math.cos(l) * Math.cos(d));
  return 12 - Math.acos(Math.max(-1, Math.min(1, c))) / R / 15;
}
