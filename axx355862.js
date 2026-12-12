Park.register({
  key: 'axx355862',
  name: '国产区(axx)',
  version: '0.0.1',
  minAppVersion: '0.9.2',
  type: 'video',
  category: 'adult',
  homepage: 'https://axx.355862.xyz/',
  domains: ['axx.355862.xyz', '355862.xyz'],
  description: '国产视频聚合站（测试插件）',
  defaultFeed: 'guochan',
  feeds: [
    { key: 'guochan', label: '国产精品', url: '/list.php?id=200015&page={page}' },
    { key: 'chuanmei', label: '国产传媒', url: '/list.php?id=120015&page={page}' },
    { key: 'tanhua', label: '外围探花', url: '/list.php?id=130015&page={page}' },
    { key: 'dashen', label: '大神作品', url: '/list.php?id=140015&page={page}' },
    { key: 'wanghuang', label: '网黄女神', url: '/list.php?id=180015&page={page}' },
    { key: 'liangjia', label: '良家人妻', url: '/list.php?id=190015&page={page}' },
  ],

  async feed(key, { page = 1 }) {
    const feed = this.feeds.find(f => f.key === key) || this.feeds[0];
    const url = `https://axx.355862.xyz${feed.url.replace('{page}', page)}`;
    const html = await this.http.text(url);
    const doc = Park.html.parse(html);

    const items = [];
    // 详情链接格式：/video.php?id=数字
    const links = doc.querySelectorAll('a[href*="video.php?id="]');
    const seen = new Set();

    for (const a of links) {
      const href = a.getAttribute('href') || '';
      const m = href.match(/video\.php\?id=(\d+)/);
      if (!m) continue;
      const id = m[1];
      if (seen.has(id)) continue;
      seen.add(id);

      let title = (a.textContent || '').trim();
      // 站点标题经常是空的或者被混淆，尽量从父元素拿
      if (!title || title.length < 4) {
        title = a.closest('div, li, .item')?.textContent?.trim()?.slice(0, 80) || `视频 ${id}`;
      }

      items.push({
        id,
        title: title.replace(/\s+/g, ' ').slice(0, 100),
        cover: null, // 封面需要再解析，这里先留空
      });
    }

    return {
      items,
      hasNext: items.length > 0 && page < 50, // 粗略判断
    };
  },

  async detail(id) {
    const url = `https://axx.355862.xyz/video.php?id=${id}`;
    const html = await this.http.text(url);
    const doc = Park.html.parse(html);

    // 标题
    let title = doc.querySelector('title')?.textContent?.trim() || `视频 ${id}`;
    // 尝试从正文拿更准确的标题
    const h = doc.querySelector('h1, .title, .video-title');
    if (h) title = h.textContent.trim();

    return {
      id,
      title,
      // 封面可以后续补充
      cover: null,
      // 描述
      description: '',
    };
  },

  async media(id) {
    // 详情页会注入全局变量 j，里面有 cdn 列表
    const url = `https://axx.355862.xyz/video.php?id=${id}`;
    const html = await this.http.text(url);

    // 从页面里提取 j.cdn
    const m = html.match(/j\s*=\s*(\{[\s\S]*?\});/);
    if (!m) {
      throw new Error('无法解析播放信息');
    }

    let j;
    try {
      // 简单处理，实际可能需要更稳健的解析
      j = JSON.parse(m[1].replace(/(\w+):/g, '"$1":').replace(/'/g, '"'));
    } catch (e) {
      // 如果正则提取失败，尝试另一种方式
      const cdnMatch = html.match(/"cdn"\s*:\s*(\[[\s\S]*?\])/);
      if (!cdnMatch) throw new Error('找不到 CDN 信息');
      j = { cdn: JSON.parse(cdnMatch[1]) };
    }

    if (!j.cdn || !j.cdn.length) {
      throw new Error('没有可用播放源');
    }

    // 取第一个 CDN 的 api 地址
    const apiUrl = j.cdn[0].url;
    const apiRes = await this.http.text(apiUrl);
    // api 返回的内容通常直接是 m3u8 地址或者包含 m3u8 的 json
    let playUrl = apiRes.trim();

    // 有些返回的是 json
    try {
      const json = JSON.parse(apiRes);
      playUrl = json.url || json.play || json.m3u8 || playUrl;
    } catch (_) {}

    if (!playUrl.includes('m3u8') && !playUrl.startsWith('http')) {
      throw new Error('解析播放地址失败');
    }

    return {
      url: playUrl,
      type: 'hls', // m3u8
    };
  },
});