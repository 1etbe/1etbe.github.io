// 作品介面共用的小工具（四件作品的 ui.js 都用）
//   import { SHEET_MAX, sheetGrip, shareButton } from '../../panel-kit.js?v=__BUILD__';

// 畫面寬度小於這個值時，文字面板改成從下面拉上來的半版（bottom sheet），可以邊看作品邊讀
export const SHEET_MAX = 760;
export const isSheet = () => innerWidth < SHEET_MAX;

// 半版面板的高度（px）：半開 half、拉滿 full。top＝左上標題卡的下緣，拉滿時停在它下面（上面那排分頁高 44）
export function sheetHeights(top = 84) {
  const H = innerHeight;
  const half = Math.round(Math.min(H * 0.42, H - 140));
  return { half, full: Math.max(half, Math.round(H - top - 44 - 10)) };
}

// 半版面板頂端的把手：往上滑＝拉滿、往下滑＝拉滿 → 半開 → 收起；點一下＝半開／拉滿切換
export function sheetGrip(grip, { isOpen, isFull, setFull, close }) {
  let y0 = 0, x0 = 0, moved = false;
  grip.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; moved = false; }, { passive: true });
  grip.addEventListener('touchmove', (e) => { if (Math.abs(e.touches[0].clientY - y0) > 8) moved = true; e.preventDefault(); }, { passive: false });
  grip.addEventListener('touchend', (e) => {
    if (!isOpen()) return;
    const t = e.changedTouches[0], dy = t.clientY - y0, dx = t.clientX - x0;
    if (!moved) return;                       // 點一下交給 click
    if (Math.abs(dy) < 36 || Math.abs(dy) < Math.abs(dx)) return;
    if (dy < 0) setFull(true);
    else if (isFull()) setFull(false);
    else close();
  }, { passive: true });
  grip.addEventListener('click', () => { if (isOpen() && !moved) setFull(!isFull()); moved = false; });
}

// 「分享」：手機跳出系統分享選單，電腦複製連結；連結直接進到這件作品（/world/#<id>/in）
export function shareButton(btn, { id, title }) {
  const url = location.origin + '/world/#' + id + '/in';
  const label = btn.textContent;
  let t = 0;
  const say = (s) => { clearTimeout(t); btn.textContent = s; t = setTimeout(() => (btn.textContent = label), 2000); };
  btn.onclick = async () => {
    const coarse = matchMedia('(pointer: coarse)').matches;
    if (coarse && navigator.share) {
      try { await navigator.share({ title: title + ' · 1etbe', url }); } catch (e) { /* 使用者取消 */ }
      return;
    }
    try { await navigator.clipboard.writeText(url); say('已複製連結'); }
    catch (e) { window.prompt('複製這個連結：', url); }
  };
}
