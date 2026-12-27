// 作品介面共用的小工具（每件作品的 ui.js 都用）
//   import { titleBar } from '../../panel-kit.js?v=__BUILD__';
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

const ARROW = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M13 8H3.5M7.5 3.8L3.3 8l4.2 4.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CHEV = '<svg viewBox="0 0 10 10" width="8" height="8" aria-hidden="true"><path d="M1.5 3.2L5 6.8l3.5-3.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// 左上角的小標題列（樣式在 title.css）：← 返回｜標題 ⌄；點標題才展開編號、說明、分享
//   const statusEl = titleBar(root, { id, title, note, host, onExit });
//   note：編號與說明，用 \n 換行；statusEl.textContent = '…' 就在下面出現一行黃色小字，空字串就消失
//   host 'world'：返回是按鈕（onExit）；'page'（獨立頁）：返回是連到 ../../#<id> 的連結
export function titleBar(root, { id, title, note = '', host = 'world', onExit }) {
  const el = document.createElement('div'); el.className = 'wt';
  el.innerHTML = `<div class="wt-bar">${host === 'world' ? '<button class="wt-back" type="button"' : `<a class="wt-back" href="../../#${id}"`} aria-label="回到世界" title="回到世界">${ARROW}${host === 'world' ? '</button>' : '</a>'}<details><summary title="說明與分享"><h1></h1>${CHEV}</summary><div class="wt-more"><p class="full"></p><p class="note"></p><button class="wt-share" type="button">分享</button></div></details></div><div class="wt-status" role="status"></div>`;
  const q = (s) => el.querySelector(s), short = title.replace(/\s*[(（].*$/, '') || title;   // 括號裡的別名收進展開的說明
  q('h1').textContent = short; q('.note').textContent = note;
  if (short === title) q('.full').remove(); else q('.full').textContent = title;
  if (host === 'world') q('.wt-back').onclick = () => onExit && onExit();
  shareButton(q('.wt-share'), { id, title });
  closeOutside(q('details'));
  root.prepend(el);
  return q('.wt-status');
}

// 展開的說明：點別的地方就收起來
export function closeOutside(details) {
  const off = (e) => { if (!details.contains(e.target)) details.open = false; };
  details.addEventListener('toggle', () => (details.open ? addEventListener : removeEventListener)('pointerdown', off, true));
}
