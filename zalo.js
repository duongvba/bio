/* Nút Zalo trên điện thoại.
   Trình duyệt trong app (TikTok, Facebook, Messenger, Zalo…) thường chặn zalo.me mở app Zalo
   → trang trắng "Không thể hoàn tất hành động". Trên điện thoại, bấm nút Zalo sẽ hiện bảng chọn:
   Mở Zalo · Sao chép số · Gọi điện. Máy tính vẫn mở zalo.me như cũ. */
(() => {
  const NUM = '0979992697', SHOW = '0979 992 697';
  if (!/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) return;

  const css = `.zl-bg{position:fixed;inset:0;z-index:100;background:rgba(10,20,16,.45);display:flex;align-items:flex-end;justify-content:center;padding:12px}
.zl-bg[hidden]{display:none}
.zl-card{position:relative;width:100%;max-width:420px;background:#fff;color:#17231E;border-radius:20px;padding:22px 18px 16px;font:15px/1.5 "Be Vietnam Pro",system-ui,sans-serif;box-shadow:0 20px 50px -10px rgba(0,0,0,.35);animation:zlUp .22s ease-out}
@keyframes zlUp{from{transform:translateY(24px);opacity:0}}
.zl-card b{display:block;font-size:17px;font-weight:700;margin-bottom:2px}
.zl-card p{margin:0 0 14px;color:#64736B}
.zl-card p strong{color:#17231E;font-size:18px;letter-spacing:.02em}
.zl-card a,.zl-card button{display:flex;align-items:center;justify-content:center;width:100%;min-height:48px;margin-top:8px;border-radius:999px;border:1px solid #e3ebe7;background:#fff;color:#17231E;font:600 15.5px "Be Vietnam Pro",system-ui,sans-serif;text-decoration:none;cursor:pointer}
.zl-card .zl-main{background:#15966C;border-color:#15966C;color:#fff}
.zl-card .zl-x{position:absolute;right:10px;top:10px;width:36px;min-height:36px;margin:0;border:0;font-size:24px;color:#64736B;background:transparent}
.zl-card small{display:block;margin-top:10px;color:#64736B;font-size:12.5px;text-align:center}
@media (prefers-color-scheme:dark){.zl-card{background:#151f1c;color:#e8efec}.zl-card p strong{color:#e8efec}.zl-card a,.zl-card button{background:#151f1c;color:#e8efec;border-color:#24312c}.zl-card .zl-main{background:#15966C;color:#fff}}`;

  let bg;
  const open = () => {
    if (!bg) {
      const st = document.createElement('style'); st.textContent = css; document.head.append(st);
      bg = document.createElement('div'); bg.className = 'zl-bg';
      bg.innerHTML = `<div class="zl-card" role="dialog" aria-modal="true" aria-label="Liên hệ Zalo">
        <button type="button" class="zl-x" aria-label="Đóng">×</button>
        <b>Liên hệ qua Zalo</b><p>Số Zalo: <strong>${SHOW}</strong></p>
        <a class="zl-main" href="https://zalo.me/${NUM}" data-zl-go>Mở Zalo</a>
        <button type="button" data-zl-copy>Sao chép số</button>
        <a href="tel:${NUM}">Gọi điện</a>
        <small>Nếu "Mở Zalo" không chạy, hãy sao chép số rồi tìm trong Zalo, hoặc mở trang này bằng Safari/Chrome.</small>
      </div>`;
      document.body.append(bg);
      bg.addEventListener('click', async e => {
        if (e.target === bg || e.target.closest('.zl-x')) bg.hidden = true;
        const c = e.target.closest('[data-zl-copy]');
        if (c) {
          try { await navigator.clipboard.writeText(NUM); c.textContent = 'Đã sao chép ✓'; }
          catch (_) { prompt('Số Zalo:', NUM); }
        }
      });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') bg.hidden = true; });
    }
    bg.querySelector('[data-zl-copy]').textContent = 'Sao chép số';
    bg.hidden = false;
  };

  document.addEventListener('click', e => {
    const a = e.target.closest('a[href*="zalo.me/"]');
    if (!a || a.hasAttribute('data-zl-go')) return;
    e.preventDefault();
    open();
  }, true);
})();
