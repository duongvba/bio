/* Lượt tải thật, đọc trực tiếp từ GitHub Releases (không cần máy chủ).
   dvbaLuotTai([fileUrl,...]) → Promise<{fileUrl: số lượt tải}>. Lưu tạm 10 phút trong tab để đỡ gọi GitHub. */
window.dvbaLuotTai = async urls => {
  const KEY = 'dvba-luot-tai', TTL = 10 * 60 * 1000;
  try { const c = JSON.parse(sessionStorage.getItem(KEY)); if (c && Date.now() - c.t < TTL && urls.every(u => u in c.m)) return c.m; } catch (e) {}
  const repos = [...new Set(urls.map(u => u.split('/').slice(3, 5).join('/')))];
  const m = {};
  await Promise.all(repos.map(async repo => {
    try {
      const r = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`, { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) return;
      for (const rel of await r.json()) for (const a of rel.assets) m[a.browser_download_url] = a.download_count;
    } catch (e) {}
  }));
  if (Object.keys(m).length) try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), m })); } catch (e) {}
  return m;
};
