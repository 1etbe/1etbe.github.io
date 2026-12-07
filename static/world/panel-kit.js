// 作品介面共用的小工具（五件作品的 ui.js 都用）
//   import { shareButton } from '../../panel-kit.js?v=__BUILD__';
//
// （2026-12 曾經有手機用的下方半版文字面板：isSheet／sheetHeights／sheetGrip，
//  網站主人決定手機也統一用右側面板，已拿掉。）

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
