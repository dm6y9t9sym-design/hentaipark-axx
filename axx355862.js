Park.register({
  key: 'axx355862',
  name: '国产区(axx)',
  version: '0.0.4',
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
    { key: 'liangjia', label: '良家人妻', url: '/list.php?id=190015&page={page}' }
  ],

  async feed(key, context) {
    var page = (context && context.page) ? context.page : 1;
    var feed = null;
    for (var i = 0; i < this.feeds.length; i++) {
      if (this.feeds[i].key === key) {
        feed = this.feeds[i];
        break;
      }
    }
    if (!feed) feed = this.feeds[0];

    var url = 'https://axx.355862.xyz' + feed.url.replace('{page}', page);
    var html = await this.http.text(url);
    var doc = Park.html.parse(html);

    var items = [];
    var links = doc.querySelectorAll('a[href*="video.php?id="]');
    var seen = {};

    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      var href = a.getAttribute('href') || '';
      var m = href.match(/video\.php\?id=(\d+)/);
      if (!m) continue;
      var id = m[1];
      if (seen[id]) continue;
      seen[id] = true;

      var title = (a.textContent || '').trim();
      if (!title || title.length < 4) {
        var parent = a.parentElement;
        title = (parent && parent.textContent) ? parent.textContent.trim().slice(0, 80) : ('视频 ' + id);
      }

      items.push({
        id: id,
        title: title.replace(/\s+/g, ' ').slice(0, 100),
        cover: null
      });
    }

    return {
      items: items,
      hasNext: items.length > 0 && page < 50
    };
  },

  async detail(id) {
    var url = 'https://axx.355862.xyz/video.php?id=' + id;
    var html = await this.http.text(url);
    var doc = Park.html.parse(html);

    var title = '视频 ' + id;
    var titleEl = doc.querySelector('title');
    if (titleEl && titleEl.textContent) {
      title = titleEl.textContent.trim();
    }
    var h = doc.querySelector('h1, .title, .video-title');
    if (h && h.textContent) {
      title = h.textContent.trim();
    }

    return {
      id: id,
      title: title,
      cover: null,
      description: ''
    };
  },

  async media(id) {
    var url = 'https://axx.355862.xyz/video.php?id=' + id;
    var html = await this.http.text(url);

    var m = html.match(/j\s*=\s*(\{[\s\S]*?\});/);
    if (!m) {
      throw new Error('无法解析播放信息');
    }

    var j;
    try {
      var jsonStr = m[1].replace(/(\w+):/g, '"$1":').replace(/'/g, '"');
      j = JSON.parse(jsonStr);
    } catch (e) {
      var cdnMatch = html.match(/"cdn"\s*:\s*(\[[\s\S]*?\])/);
      if (!cdnMatch) throw new Error('找不到 CDN 信息');
      j = { cdn: JSON.parse(cdnMatch[1]) };
    }

    if (!j.cdn || !j.cdn.length) {
      throw new Error('没有可用播放源');
    }

    var apiUrl = j.cdn[0].url;
    var apiRes = await this.http.text(apiUrl);
    var playUrl = apiRes.trim();

    try {
      var json = JSON.parse(apiRes);
      playUrl = json.url || json.play || json.m3u8 || playUrl;
    } catch (e) {}

    if (playUrl.indexOf('m3u8') === -1 && playUrl.indexOf('http') !== 0) {
      throw new Error('解析播放地址失败');
    }

    return {
      url: playUrl,
      type: 'hls'
    };
  }
});
