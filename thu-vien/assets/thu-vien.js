/* Thư viện VBA – tìm kiếm, lọc, sắp xếp ngay trên trình duyệt.
   Dữ liệu lấy từ thẻ #lib-data do tools/build-thu-vien.mjs ghi sẵn (chỉ sản phẩm đã duyệt). */
(() => {
  const data = JSON.parse(document.getElementById('lib-data').textContent);
  const grid = document.getElementById('grid'), count = document.getElementById('count');
  const q = document.getElementById('q'), price = document.getElementById('price'), sort = document.getElementById('sort');
  const cats = [...document.querySelectorAll('#cats button')];
  const cards = new Map([...grid.querySelectorAll('.card')].map(el => [el.dataset.slug, el]));
  const tpl = document.getElementById('empty-tpl').innerHTML;
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  data.forEach(p => p._t = norm(`${p.name} ${p.description} ${p.fileType}`));

  const p0 = new URLSearchParams(location.search);
  let cat = p0.get('cat') || '';
  q.value = p0.get('q') || ''; price.value = p0.get('gia') || ''; sort.value = p0.get('sx') || 'new';
  if (![...sort.options].some(o => o.value === sort.value)) sort.value = 'new';

  const render = () => {
    const words = norm(q.value.trim()).split(/\s+/).filter(Boolean);
    let list = data.filter(p => (!cat || p.category === cat) && (!price.value || p.priceType === price.value) && words.every(w => p._t.includes(w)));
    const by = { new: (a, b) => b.createdAt.localeCompare(a.createdAt), pop: (a, b) => b.downloads - a.downloads || b.createdAt.localeCompare(a.createdAt), az: (a, b) => a.name.localeCompare(b.name, 'vi') }[sort.value];
    list.sort(by);
    cats.forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === cat));
    grid.replaceChildren(...list.map(p => cards.get(p.slug)).filter(Boolean));
    if (!list.length) {
      const none = !data.length;
      grid.innerHTML = tpl.replace('__TITLE__', none ? 'Sắp có công cụ đầu tiên' : 'Không tìm thấy công cụ phù hợp')
        .replace('__TEXT__', none ? 'Các add-in và file mẫu đang được kiểm tra trước khi đưa lên thư viện.' : 'Thử từ khóa khác hoặc chọn "Tất cả" danh mục.');
    }
    count.textContent = data.length ? `${list.length} / ${data.length} công cụ` : '';
    const s = new URLSearchParams();
    if (q.value.trim()) s.set('q', q.value.trim()); if (cat) s.set('cat', cat); if (price.value) s.set('gia', price.value); if (sort.value !== 'new') s.set('sx', sort.value);
    try { history.replaceState(null, '', location.pathname + (s.toString() ? '?' + s : '')); } catch (e) {}
  };
  cats.forEach(b => b.addEventListener('click', () => { cat = b.dataset.cat; render(); }));
  q.addEventListener('input', render); price.addEventListener('change', render); sort.addEventListener('change', render);
  render();

  /* Lượt tải thật từ GitHub: hiện trên thẻ và dùng cho sắp xếp "Phổ biến" */
  const urls = data.map(p => p.fileUrl).filter(Boolean);
  if (urls.length && window.dvbaLuotTai) dvbaLuotTai(urls).then(m => {
    data.forEach(p => {
      if (!(p.fileUrl in m)) return;
      p.downloads = m[p.fileUrl];
      const el = cards.get(p.slug)?.querySelector('.dlc');
      if (el) el.textContent = ` · ${p.downloads.toLocaleString('vi-VN')} lượt tải`;
    });
    if (sort.value === 'pop') render();
  });
})();
