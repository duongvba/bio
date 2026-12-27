#!/usr/bin/env node
/* =====================================================================
   Dựng Thư viện VBA – Dương VBA Library
   Đọc  : thu-vien/data/products/*.json   (mỗi sản phẩm một file)
   Ghi  : thu-vien/index.html             (trang danh sách)
          thu-vien/<slug>/index.html      (trang chi tiết, có SEO + ảnh chia sẻ)
          thu-vien/data/index.json        (dữ liệu công khai đã duyệt)
          thu-vien/sitemap.xml
   Cách chạy:
     node tools/build-thu-vien.mjs                 kiểm tra dữ liệu + dựng trang
     node tools/build-thu-vien.mjs --check-urls    thêm bước mở thử từng link tải
     node tools/build-thu-vien.mjs --stats         cập nhật lượt tải từ GitHub Releases
   Sản phẩm nào sai quy tắc → dừng, báo lỗi, KHÔNG dựng trang (GitHub Actions báo đỏ).
   Không cần cài thêm thư viện (Node 18+).
   ===================================================================== */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, rmSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LIB = join(ROOT, 'thu-vien');
const SITE = 'https://duongvba.github.io';
const BASE = '/bio';                                 // repo "bio" → duongvba.github.io/bio/
const LIB_URL = `${SITE}${BASE}/thu-vien/`;
const GITHUB_OWNER = 'duongvba';                     // chỉ chấp nhận file trên Releases của tài khoản này
const MAX_SIZE = 100 * 1024 * 1024;                  // 100 MB
const ALLOWED_EXT = ['xlam', 'xla', 'xlsm', 'xlsb', 'bas', 'cls', 'frm', 'zip', 'accdb'];
const CATEGORIES = {
  'excel-addin': { name: 'Excel Add-in', icon: 'xl' },
  'code-vba':    { name: 'Code VBA', icon: 'code' },
  'file-mau':    { name: 'File mẫu Excel', icon: 'sheet' },
  'access':      { name: 'Access Tools', icon: 'db' },
  'khac':        { name: 'Công cụ văn phòng khác', icon: 'box' },
};
const ZALO = 'https://zalo.me/0979992697';
const args = new Set(process.argv.slice(2));

/* ---------- tiện ích ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inline = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
const plain = s => String(s ?? '').replace(/[`*]/g, '');
const fmtSize = b => b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const fmtDate = d => { const [y, m, dd] = d.split('-'); return `${dd}/${m}/${y}`; };
const fmtPrice = p => p.priceType === 'free' ? 'Miễn phí' : Number(p.price).toLocaleString('vi-VN') + 'đ';
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
const imgOk = s => s === '' || (/^(\/|https:\/\/|[\w.-])[^\s"'<>]*\.(jpe?g|png|webp)$/i.test(s) && !s.startsWith('//'));
const imgSrc = (s, prefix) => /^https:\/\//.test(s) ? s : s.startsWith('/') ? s : prefix + s;
const imgAbs = s => /^https:\/\//.test(s) ? s : s.startsWith('/') ? SITE + s : LIB_URL + s;

const ICONS = {
  xl: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v18"/>',
  code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13 6l-2 12"/>',
  sheet: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h6M9 16h6"/>',
  db: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
  box: '<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>',
  dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  zalo: '<path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 17.5h-9l-4.5 3.5v-3.5H4A1.5 1.5 0 0 1 2.5 16V7A1.5 1.5 0 0 1 4 5.5z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  fb: '<path d="M14.5 21v-8h2.7l.4-3.2h-3.1V7.9c0-.9.3-1.6 1.6-1.6h1.7V3.5c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.2H8.5V13h2.7v8"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  play: '<path d="M7 4v16l13-8z" fill="currentColor"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
};
const ic = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;

/* ---------- đọc & kiểm tra dữ liệu ---------- */
const dir = join(LIB, 'data', 'products');
const files = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.json')).sort() : [];
const errors = [];
const products = [];
const seen = { id: new Set(), slug: new Set() };

for (const f of files) {
  const err = m => errors.push(`${f}: ${m}`);
  let p;
  try { p = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) { err('JSON lỗi – ' + e.message); continue; }
  if (p.published !== true) continue;                 // bản nháp: không dựng trang, không công khai

  p.gallery ??= []; p.instructions ??= []; p.changelog ??= [];
  p.thumbnail ??= ''; p.videoUrl ??= ''; p.fileUrl ??= ''; p.price = Number(p.price ?? 0);

  for (const k of ['id', 'slug', 'name', 'category', 'description', 'fileType', 'version', 'compatibility', 'priceType', 'createdAt', 'updatedAt'])
    if (!String(p[k] ?? '').trim()) err(`thiếu trường "${k}"`);
  if (p.id && seen.id.has(p.id)) err(`trùng id "${p.id}"`); seen.id.add(p.id);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug ?? '')) err('slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang');
  if (seen.slug.has(p.slug)) err(`trùng slug "${p.slug}"`); seen.slug.add(p.slug);
  if (['assets', 'data', 'media'].includes(p.slug)) err('slug trùng thư mục hệ thống');
  if (!CATEGORIES[p.category]) err(`danh mục không hợp lệ: "${p.category}"`);
  if (!ALLOWED_EXT.includes(p.fileType)) err(`định dạng .${p.fileType} không được phép (chỉ: ${ALLOWED_EXT.join(', ')})`);
  if (!Number.isInteger(p.fileSize) || p.fileSize <= 0) err('fileSize phải là số byte (số nguyên > 0)');
  else if (p.fileSize > MAX_SIZE) err(`file quá lớn (${fmtSize(p.fileSize)} > ${fmtSize(MAX_SIZE)})`);
  if (!['free', 'paid'].includes(p.priceType)) err('priceType chỉ là "free" hoặc "paid"');
  if (p.priceType === 'paid' && !(p.price > 0)) err('sản phẩm trả phí cần giá > 0');
  if (p.priceType === 'paid' && p.fileUrl) err('sản phẩm trả phí KHÔNG được để link tải công khai – để trống fileUrl, khách mua qua Zalo');
  if (p.fileUrl) {
    const m = p.fileUrl.match(new RegExp(`^https://github\\.com/${GITHUB_OWNER}/[\\w.-]+/releases/download/[^/?#]+/([^/?#]+)$`));
    if (!m) err(`fileUrl phải là link GitHub Releases của ${GITHUB_OWNER} (https://github.com/${GITHUB_OWNER}/<repo>/releases/download/<tag>/<file>)`);
    else if (m[1].split('.').pop().toLowerCase() !== p.fileType) err(`đuôi file trong fileUrl (.${m[1].split('.').pop()}) khác fileType (.${p.fileType})`);
  }
  if (p.videoUrl && !/^https:\/\/(www\.)?(tiktok\.com\/@[\w.]+\/video\/\d+|youtube\.com\/watch\?v=[\w-]{11}|youtu\.be\/[\w-]{11})/.test(p.videoUrl)) err('videoUrl chỉ nhận link video TikTok hoặc YouTube');
  if (!imgOk(p.thumbnail)) err('thumbnail phải là ảnh .jpg/.png/.webp');
  if (!Array.isArray(p.gallery) || p.gallery.some(g => !g || !imgOk(g))) err('gallery phải là danh sách ảnh .jpg/.png/.webp');
  if (!Array.isArray(p.instructions) || p.instructions.some(s => typeof s !== 'string')) err('instructions phải là danh sách các bước (chuỗi)');
  if (!Array.isArray(p.changelog) || p.changelog.some(c => !c.version || !isDate(c.date ?? '') || !c.notes)) err('changelog: mỗi dòng cần version, date (YYYY-MM-DD), notes');
  for (const k of ['createdAt', 'updatedAt']) if (p[k] && !isDate(p[k])) err(`${k} phải có dạng YYYY-MM-DD`);
  for (const img of [p.thumbnail, ...p.gallery].filter(Boolean))
    if (!/^https:\/\//.test(img)) {                    // ảnh trong repo phải tồn tại thật
      const local = img.startsWith(BASE + '/') ? join(ROOT, img.slice(BASE.length + 1)) : img.startsWith('/') ? null : join(LIB, img);
      if (!local || !existsSync(local)) err(`không tìm thấy ảnh "${img}" trong repo`);
    }
  products.push(p);
}

/* Mở thử link tải: phải tải được và đúng dung lượng khai báo */
if (args.has('--check-urls')) {
  for (const p of products.filter(p => p.fileUrl)) {
    try {
      const r = await fetch(p.fileUrl, { method: 'HEAD', redirect: 'follow' });
      if (!r.ok) { errors.push(`${p.slug}: link tải trả về HTTP ${r.status}`); continue; }
      const len = Number(r.headers.get('content-length'));
      if (len && len !== p.fileSize) errors.push(`${p.slug}: dung lượng thực ${len} byte khác fileSize ${p.fileSize}`);
    } catch (e) { errors.push(`${p.slug}: không mở được link tải – ${e.message}`); }
  }
}

if (errors.length) {
  console.error('\n✗ Dữ liệu thư viện chưa đạt, KHÔNG dựng trang:\n  - ' + errors.join('\n  - ') + '\n');
  process.exit(1);
}

/* Lượt tải thật từ GitHub Releases (dùng cho sắp xếp "Phổ biến") */
const statsFile = join(LIB, 'data', 'stats.json');
let stats = existsSync(statsFile) ? JSON.parse(readFileSync(statsFile, 'utf8')) : { updated: null, downloads: {} };
if (args.has('--stats')) {
  const repos = [...new Set(products.filter(p => p.fileUrl).map(p => p.fileUrl.split('/').slice(3, 5).join('/')))];
  const counts = {};
  const headers = { 'User-Agent': 'duongvba-thu-vien', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  for (const repo of repos) {
    const r = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`, { headers });
    if (!r.ok) { console.warn(`! Không đọc được Releases của ${repo}: HTTP ${r.status}`); continue; }
    for (const rel of await r.json()) for (const a of rel.assets) counts[a.browser_download_url] = a.download_count;
  }
  stats = { updated: new Date().toISOString(), downloads: Object.fromEntries(products.filter(p => p.fileUrl in counts).map(p => [p.slug, counts[p.fileUrl]])) };
  writeFileSync(statsFile, JSON.stringify(stats, null, 2) + '\n');
}

/* ---------- khung trang dùng chung ---------- */
const head = ({ title, desc, url, image, root, extra = '' }) => `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<meta name="theme-color" content="#15966C">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Dương VBA">
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${root}logo.jpg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="${root}thu-vien/assets/thu-vien.css">
${extra}</head>
<body>
<header id="hdr">
  <div class="bar">
    <button id="burger" type="button" aria-label="Mở menu" aria-expanded="false" aria-controls="menu"><span></span><span></span><span></span></button>
    <a class="brand" href="${root}"><img src="${root}logo.jpg" alt="Logo Giúp việc văn phòng" width="42" height="42"><span><b>Dương <em>VBA</em></b><small>Giúp việc văn phòng</small></span></a>
    <nav class="menu" id="menu" aria-label="Mục chính">
      <a href="${root}">Trang chủ</a><a href="${root}#giai-phap">Giải pháp</a><a href="${root}#cong-cu">Công cụ</a><a class="on" href="${root}thu-vien/">Tải về</a><a href="${root}#dich-vu">Dịch vụ</a><a href="${root}#lien-he">Liên hệ</a>
    </nav>
    <a class="btn b-main" href="${ZALO}">${ic('zalo')}<span class="lg">Nhắn&nbsp;</span>Zalo</a>
  </div>
</header>
`;
const foot = root => `
<footer><div class="wrap"><span>© 2026 Dương VBA · Giúp việc văn phòng</span><span><a href="${root}thu-vien/">Thư viện VBA</a> · <a href="${ZALO}">Zalo 0979 992 697</a></span></div></footer>
<script src="${root}zalo.js" defer></script>
<script>
{const b=document.getElementById('burger'),m=document.getElementById('menu');
const set=o=>{m.classList.toggle('open',o);b.setAttribute('aria-expanded',o)};
b.addEventListener('click',e=>{e.stopPropagation();set(!m.classList.contains('open'))});
document.addEventListener('click',e=>{if(!m.contains(e.target))set(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')set(false)});}
</script>`;

const cover = (p, prefix, big = false) => {
  const c = CATEGORIES[p.category];
  const inner = p.thumbnail
    ? `<img src="${esc(imgSrc(p.thumbnail, prefix))}" alt="${esc(p.name)}" loading="lazy">`
    : `<span class="gen">${ic(c.icon)}<b>${esc(c.name)}</b></span>`;
  return `<span class="cover cat-${p.category}${p.thumbnail ? '' : ' no-img'}">${inner}<span class="ext">.${esc(p.fileType)}</span>${big ? '' : ''}</span>`;
};

/* ---------- dữ liệu công khai (chỉ trường cần cho trang) ---------- */
const pub = products
  .map(p => ({
    slug: p.slug, name: p.name, category: p.category, description: plain(p.description),
    thumbnail: p.thumbnail ? imgSrc(p.thumbnail, '') : '', fileType: p.fileType, fileSize: p.fileSize,
    version: p.version, priceType: p.priceType, price: p.price, createdAt: p.createdAt, updatedAt: p.updatedAt,
    downloads: stats.downloads[p.slug] ?? 0, fileUrl: p.fileUrl || '', ready: p.priceType === 'paid' || !!p.fileUrl,
  }))
  .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name, 'vi'));

writeFileSync(join(LIB, 'data', 'index.json'), JSON.stringify({ updated: new Date().toISOString().slice(0, 10), categories: Object.fromEntries(Object.entries(CATEGORIES).map(([k, v]) => [k, v.name])), products: pub }, null, 2) + '\n');

/* ---------- trang danh sách ---------- */
const card = p => `<a class="card" href="${p.slug}/" data-slug="${p.slug}">${cover(products.find(x => x.slug === p.slug), '')}<span class="body"><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p><span class="meta"><span>Phiên bản ${esc(p.version)}<span class="dlc"></span></span><span class="price${p.priceType === 'paid' ? ' paid' : ''}">${fmtPrice(p)}</span></span></span></a>`;
const listDesc = 'Thư viện VBA của Dương VBA: Excel Add-in, code VBA, file mẫu Excel và công cụ Access giúp tự động hóa công việc văn phòng. Tải miễn phí hoặc liên hệ mua qua Zalo.';
const catCounts = Object.fromEntries(Object.keys(CATEGORIES).map(k => [k, pub.filter(p => p.category === k).length]));
const listing = head({ title: 'Thư viện VBA · Dương VBA', desc: listDesc, url: LIB_URL, image: `${SITE}${BASE}/og.jpg`, root: '../' }) + `
<main>
  <section class="lib-top"><div class="wrap">
    <span class="eyebrow">Duong VBA Library</span>
    <h1>Thư viện <span>VBA</span></h1>
    <p class="lead">Add-in Excel, code VBA, file mẫu và công cụ Access do Dương VBA viết và đã kiểm tra. Mỗi công cụ có hướng dẫn cài đặt, lịch sử phiên bản và link tải từ kho chính chủ.</p>
  </div></section>
  <section class="wrap" aria-label="Danh sách công cụ">
    <div class="tools">
      <label class="search">${ic('search')}<input id="q" type="search" placeholder="Tìm công cụ, ví dụ: đọc số, PDF, hóa đơn…" aria-label="Tìm kiếm" autocomplete="off"></label>
      <select class="sel" id="price" aria-label="Lọc theo giá"><option value="">Tất cả giá</option><option value="free">Miễn phí</option><option value="paid">Trả phí</option></select>
      <select class="sel" id="sort" aria-label="Sắp xếp"><option value="new">Mới nhất</option><option value="pop">Phổ biến</option><option value="az">Tên A–Z</option></select>
    </div>
    <div class="cats" id="cats" role="group" aria-label="Danh mục">
      <button type="button" data-cat="" aria-pressed="true">Tất cả <i>${pub.length}</i></button>${Object.entries(CATEGORIES).map(([k, v]) => `<button type="button" data-cat="${k}" aria-pressed="false">${esc(v.name)} <i>${catCounts[k]}</i></button>`).join('')}
    </div>
    <p class="count" id="count" aria-live="polite">${pub.length} công cụ</p>
    <div class="grid" id="grid">${pub.length ? pub.map(card).join('') : ''}</div>
  </section>
</main>
<template id="empty-tpl"><div class="empty">${ic('box')}<b>__TITLE__</b>__TEXT__</div></template>
<script type="application/json" id="lib-data">${JSON.stringify(pub).replace(/</g, '\\u003c')}</script>
<script src="assets/luot-tai.js" defer></script>
<script src="assets/thu-vien.js" defer></script>
` + foot('../') + '\n</body>\n</html>\n';
writeFileSync(join(LIB, 'index.html'), listing);

/* ---------- trang chi tiết ---------- */
const videoBlock = url => {
  if (!url) return '';
  const tt = url.match(/tiktok\.com\/@[\w.]+\/video\/(\d+)/), yt = url.match(/(?:v=|youtu\.be\/)([\w-]{11})/);
  const embed = tt ? `https://www.tiktok.com/player/v1/${tt[1]}?music_info=0&description=0&rel=0` : `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  return `<section class="sec"><h2>Video hướng dẫn</h2>
    <div id="vbox"><a class="btn b-ghost" href="${esc(url)}" target="_blank" rel="noopener">${ic('play')}Xem video trên ${tt ? 'TikTok' : 'YouTube'}</a></div>
    <script>if(/github\\.io$/.test(location.hostname)){document.getElementById('vbox').innerHTML='<div class="video"><iframe src="${embed}" title="Video hướng dẫn" allow="autoplay; encrypted-media; fullscreen" allowfullscreen loading="lazy"></iframe></div>'}</script>
  </section>`;
};

const live = new Set();
for (const p of products) {
  const url = `${LIB_URL}${p.slug}/`;
  const cat = CATEGORIES[p.category];
  const desc = plain(p.description).slice(0, 300);
  const image = p.thumbnail ? imgAbs(p.thumbnail) : `${SITE}${BASE}/og.jpg`;
  const ready = !!p.fileUrl;
  const ld = {
    '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: p.name, description: desc, url,
    applicationCategory: 'BusinessApplication', operatingSystem: 'Windows', softwareVersion: p.version,
    datePublished: p.createdAt, dateModified: p.updatedAt, image,
    offers: { '@type': 'Offer', price: p.priceType === 'free' ? 0 : p.price, priceCurrency: 'VND' },
    author: { '@type': 'Person', name: 'Dương VBA', url: `${SITE}${BASE}/` },
  };
  const action = p.priceType === 'paid'
    ? `<a class="btn b-main" href="${ZALO}">${ic('zalo')}Liên hệ mua qua Zalo</a><p class="note">Sản phẩm trả phí không có link tải công khai. Nhắn Zalo 0979 992 697 để nhận file và hướng dẫn cài đặt.</p>`
    : ready
      ? `<a class="btn b-main" href="${esc(p.fileUrl)}" rel="noopener" data-dl>${ic('dl')}Tải về (.${esc(p.fileType)}, ${fmtSize(p.fileSize)})</a><p class="note">File tải từ kho GitHub chính chủ của Dương VBA. Sau khi tải, chuột phải vào file → Properties → tích <strong>Unblock</strong> để Excel cho chạy macro.</p>`
      : `<span class="btn" aria-disabled="true">${ic('clock')}Link tải đang được chuẩn bị</span><p class="note">File đang được kiểm tra trước khi công khai. Cần gấp? Nhắn <a href="${ZALO}">Zalo 0979 992 697</a>.</p>`;

  const html = head({
    title: `${p.name} · Thư viện VBA`, desc, url, image, root: '../../',
    extra: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n`,
  }) + `
<main class="wrap">
  <nav class="crumb" aria-label="Đường dẫn"><a href="../../">Trang chủ</a><span>/</span><a href="../">Tải về</a><span>/</span><a href="../?cat=${p.category}">${esc(cat.name)}</a></nav>
  <div class="detail">
    <div class="dhead">
      ${p.thumbnail ? cover(p, '../') : `<span class="eyebrow">${esc(cat.name)}</span>`}
      <h1>${esc(p.name)}</h1>
      <p class="desc">${inline(p.description)}</p>
    </div>
    <article class="dbody">
      ${p.instructions.length ? `<section class="sec"><h2>Hướng dẫn sử dụng</h2><ol class="steps">${p.instructions.map(s => `<li>${inline(s)}</li>`).join('')}</ol></section>` : ''}
      ${videoBlock(p.videoUrl)}
      ${p.gallery.length ? `<section class="sec"><h2>Hình ảnh</h2><div class="gallery">${p.gallery.map((g, i) => `<a href="${esc(imgSrc(g, '../'))}" target="_blank" rel="noopener"><img src="${esc(imgSrc(g, '../'))}" alt="${esc(p.name)} – ảnh ${i + 1}" loading="lazy"></a>`).join('')}</div></section>` : ''}
      ${p.changelog.length ? `<section class="sec"><h2>Lịch sử phiên bản</h2><ol class="log">${[...p.changelog].sort((a, b) => b.date.localeCompare(a.date)).map(c => `<li><b>v${esc(c.version)}</b><time datetime="${c.date}">${fmtDate(c.date)}</time><p>${inline(c.notes)}</p></li>`).join('')}</ol></section>` : ''}
    </article>
    <aside class="aside">
      <div class="box dl">
        <span class="price-big${p.priceType === 'paid' ? ' paid' : ''}">${fmtPrice(p)}</span>
        ${action}
      </div>
      <div class="box">
        <dl class="specs">
          <div><dt>Danh mục</dt><dd>${esc(cat.name)}</dd></div>
          <div><dt>Phiên bản</dt><dd>${esc(p.version)}</dd></div>
          <div><dt>Định dạng</dt><dd>.${esc(p.fileType)} · ${fmtSize(p.fileSize)}</dd></div>
          <div><dt>Tương thích</dt><dd>${inline(p.compatibility)}</dd></div>
          <div><dt>Cập nhật</dt><dd><time datetime="${p.updatedAt}">${fmtDate(p.updatedAt)}</time></dd></div>
          ${p.fileUrl ? `<div id="dl-row" hidden><dt>Lượt tải</dt><dd id="dl-count"></dd></div>` : ''}
        </dl>
      </div>
      <div class="box">
        <div class="share">
          <a class="btn b-ghost" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener">${ic('fb')}Facebook</a>
          <button class="btn b-ghost" type="button" id="copy" data-url="${esc(url)}">${ic('link')}Sao chép link</button>
          <button class="btn b-ghost" type="button" id="nshare" hidden>${ic('share')}Chia sẻ</button>
        </div>
      </div>
    </aside>
  </div>
</main>
<div class="toast" id="toast" role="status"></div>
<script src="../assets/luot-tai.js"></script>
<script>
{const t=document.getElementById('toast'),say=m=>{t.textContent=m;t.classList.add('show');clearTimeout(say.k);say.k=setTimeout(()=>t.classList.remove('show'),1800)};
const c=document.getElementById('copy'),u=c.dataset.url;
c.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(u);say('Đã sao chép link')}catch(e){prompt('Sao chép link:',u)}});
const dr=document.getElementById('dl-row'),dl=document.querySelector('[data-dl]');
if(dr&&dl&&window.dvbaLuotTai)dvbaLuotTai([dl.href]).then(m=>{if(dl.href in m){document.getElementById('dl-count').textContent=m[dl.href].toLocaleString('vi-VN');dr.hidden=false}});
const n=document.getElementById('nshare');if(navigator.share){n.hidden=false;n.addEventListener('click',()=>navigator.share({title:document.title,url:u}).catch(()=>{}))}}
</script>` + foot('../../') + '\n</body>\n</html>\n';
  const out = join(LIB, p.slug);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'index.html'), html);
  writeFileSync(join(out, '.generated'), 'Trang do tools/build-thu-vien.mjs tạo – đừng sửa tay.\n');
  live.add(p.slug);
}

/* Gỡ trang của sản phẩm đã ẩn (published: false) hoặc đã xóa */
for (const d of readdirSync(LIB)) {
  const full = join(LIB, d);
  if (statSync(full).isDirectory() && existsSync(join(full, '.generated')) && !live.has(d)) { rmSync(full, { recursive: true }); console.log(`- gỡ trang: ${d}`); }
}

writeFileSync(join(LIB, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${LIB_URL}</loc></url>\n${products.map(p => `  <url><loc>${LIB_URL}${p.slug}/</loc><lastmod>${p.updatedAt}</lastmod></url>`).join('\n')}\n</urlset>\n`);

console.log(`✓ Thư viện: ${products.length} sản phẩm công khai (${files.length} file dữ liệu).`);
