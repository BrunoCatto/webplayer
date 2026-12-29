var DNS_DEFAULT = 'https://dns.brviper.com';
var mode = 'xtream', tab = 'live', cfg = {}, items = [], m3u = [], tsPlayer = null;

function setMode(m) {
  mode = m;
  document.getElementById('m-xtream').classList.toggle('active', m === 'xtream');
  document.getElementById('m-m3u').classList.toggle('active', m === 'm3u');
  document.getElementById('box-xtream').style.display = m === 'xtream' ? 'block' : 'none';
  document.getElementById('box-m3u').style.display = m === 'm3u' ? 'block' : 'none';
}

function msg(t, err) {
  var el = document.getElementById('status');
  el.textContent = t;
  el.className = err ? 'err' : '';
}

async function loginXtream() {
  var rawUrl = document.getElementById('x-url').value.trim().replace(/\/+$/, '');
  var user = document.getElementById('x-user').value.trim();
  var pass = document.getElementById('x-pass').value.trim();

  if (!user || !pass) return msg('Preencha usuário e senha.', true);

  var realDns = rawUrl || DNS_DEFAULT;
  if (realDns.indexOf('http://') !== 0 && realDns.indexOf('https://') !== 0) {
    realDns = 'https://' + realDns;
  }

  // Usa /api se for o DNS configurado no netlify.toml, ou tenta direto se for outro DNS
  var apiEndpoint = (realDns.indexOf('brviper.com') !== -1 || realDns === DNS_DEFAULT) ? '/api' : realDns;

  msg('Conectando...', false);
  try {
    var res = await fetch(apiEndpoint + '/player_api.php?username=' + encodeURIComponent(user) + '&password=' + encodeURIComponent(pass));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    var data = await res.json();
    if (!data.user_info || data.user_info.auth !== 1) return msg('Login inválido.', true);

    cfg = { api: apiEndpoint, direct: realDns, user: user, pass: pass };
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-screen').style.display = 'flex';
    loadTab('live');
  } catch (e) {
    msg('Erro: ' + e.message, true);
  }
}

async function changeTab(t, btn) {
  tab = t;
  document.querySelectorAll('.tab-btn').forEach(function(b) { b.classList.remove('active'); });
  btn.classList.add('active');
  document.getElementById('ep-list').style.display = 'none';
  if (mode === 'xtream') await loadTab(t);
  else showM3UTab(t);
}

async function loadTab(t) {
  var catsEl = document.getElementById('cats');
  catsEl.innerHTML = '<div class="cat">Carregando...</div>';
  var actCat = t === 'live' ? 'get_live_categories' : (t === 'vod' ? 'get_vod_categories' : 'get_series_categories');
  var actStr = t === 'live' ? 'get_live_streams' : (t === 'vod' ? 'get_vod_streams' : 'get_series');
  var base = cfg.api + '/player_api.php?username=' + encodeURIComponent(cfg.user) + '&password=' + encodeURIComponent(cfg.pass);
  try {
    var res = await Promise.all([
      fetch(base + '&action=' + actCat),
      fetch(base + '&action=' + actStr)
    ]);
    var cats = await res[0].json();
    items = await res[1].json();
    drawCats(cats);
    drawItems(items.slice(0, 100));
  } catch (e) {
    catsEl.innerHTML = '<div class="cat">Erro ao carregar</div>';
  }
}

async function loginM3U() {
  var url = document.getElementById('m3u-url').value.trim();
  if (!url) return msg('Cole o link M3U.', true);
  msg('Baixando lista...', false);
  try {
    var res = await fetch(url);
    var txt = await res.text();
    m3u = [];
    var cur = {};
    txt.split('\n').forEach(function(l) {
      l = l.trim();
      if (l.indexOf('#EXTINF:') === 0) {
        cur = {
          name: l.split(',').pop() || 'Canal',
          stream_icon: (l.split('tvg-logo="')[1] || '').split('"')[0],
          category_name: (l.split('group-title="')[1] || '').split('"')[0] || 'Geral'
        };
      } else if (l.indexOf('http') === 0) {
        cur.direct_url = l;
        cur.type = l.indexOf('/movie/') !== -1 ? 'vod' : (l.indexOf('/series/') !== -1 ? 'series' : 'live');
        m3u.push(cur);
      }
    });
    if (!m3u.length) return msg('Lista vazia ou inválida.', true);
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-screen').style.display = 'flex';
    showM3UTab('live');
  } catch (e) {
    msg('Erro M3U: ' + e.message, true);
  }
}

function showM3UTab(t) {
  items = m3u.filter(function(i) { return i.type === t; });
  var groups = Array.from(new Set(items.map(function(i) { return i.category_name; })));
  drawCats(groups.map(function(g) { return { category_id: g, category_name: g }; }));
  drawItems(items.slice(0, 100));
}

function drawCats(cats) {
  var el = document.getElementById('cats');
  el.innerHTML = '<div class="cat active" onclick="filterCat(\'all\', this)">Todos (' + items.length + ')</div>';
  cats.forEach(function(c) {
    var d = document.createElement('div');
    d.className = 'cat';
    d.textContent = c.category_name;
    d.onclick = function() { filterCat(c.category_id, d); };
    el.appendChild(d);
  });
}

function filterCat(id, el) {
  document.querySelectorAll('.cat').forEach(function(c) { c.classList.remove('active'); });
  el.classList.add('active');
  if (id === 'all') drawItems(items.slice(0, 120));
  else drawItems(items.filter(function(i) { return mode === 'xtream' ? i.category_id == id : i.category_name === id; }));
}

function doSearch() {
  var q = document.getElementById('search').value.toLowerCase();
  drawItems(items.filter(function(i) { return (i.name || '').toLowerCase().indexOf(q) !== -1; }).slice(0, 100));
}

function drawItems(list) {
  var g = document.getElementById('grid');
  g.innerHTML = '';
  list.forEach(function(i) {
    var d = document.createElement('div');
    d.className = 'item';
    d.innerHTML = '<img src="' + (i.stream_icon || i.cover || '') + '" onerror="this.style.display=\'none\'"><div>' + i.name + '</div>';
    d.onclick = function() { selectItem(i); };
    g.appendChild(d);
  });
}

async function selectItem(i) {
  document.getElementById('p-title').textContent = i.name;
  var epBox = document.getElementById('ep-list');
  epBox.style.display = 'none';
  epBox.innerHTML = '';

  if (mode === 'm3u') return play(i.direct_url, i.type === 'live');
  if (tab === 'live') return play(cfg.api + '/live/' + cfg.user + '/' + cfg.pass + '/' + i.stream_id + '.ts', true);
  if (tab === 'vod') return play(cfg.api + '/movie/' + cfg.user + '/' + cfg.pass + '/' + i.stream_id + '.' + (i.container_extension || 'mp4'), false);

  if (tab === 'series') {
    document.getElementById('p-desc').textContent = 'Buscando episódios...';
    try {
      var res = await fetch(cfg.api + '/player_api.php?username=' + encodeURIComponent(cfg.user) + '&password=' + encodeURIComponent(cfg.pass) + '&action=get_series_info&series_id=' + i.series_id);
      var data = await res.json();
      var rawEps = data.episodes;

      if (!rawEps) {
        document.getElementById('p-desc').textContent = 'Servidor não retornou episódios.';
        return;
      }

      epBox.style.display = 'block';
      var listToRender = [];

      if (Array.isArray(rawEps)) {
        rawEps.forEach(function(item) {
          if (Array.isArray(item)) listToRender = listToRender.concat(item);
          else if (item && item.id) listToRender.push(item);
        });
      } else if (typeof rawEps === 'object') {
        Object.keys(rawEps).forEach(function(seasonKey) {
          var seasonItems = rawEps[seasonKey];
          if (Array.isArray(seasonItems)) {
            seasonItems.forEach(function(ep) {
              ep._season = seasonKey;
              listToRender.push(ep);
            });
          } else if (seasonItems && typeof seasonItems === 'object') {
            Object.values(seasonItems).forEach(function(ep) {
              ep._season = seasonKey;
              listToRender.push(ep);
            });
          }
        });
      }

      var count = 0;
      listToRender.forEach(function(ep) {
        if (!ep || !ep.id) return;
        count++;
        var b = document.createElement('button');
        b.className = 'ep';
        var sNum = ep._season || ep.season || '1';
        var eNum = ep.episode_num || count;
        b.textContent = 'T' + sNum + ' E' + eNum + ' - ' + (ep.title || 'Episódio ' + eNum);
        b.onclick = function() {
          var ext = ep.container_extension || 'mp4';
          document.getElementById('p-title').textContent = i.name + ' - T' + sNum + 'E' + eNum;
          play(cfg.api + '/series/' + cfg.user + '/' + cfg.pass + '/' + ep.id + '.' + ext, false);
        };
        epBox.appendChild(b);
      });

      document.getElementById('p-desc').textContent = count > 0 ? 'Episódios (' + count + '):' : 'Nenhum episódio encontrado.';
    } catch (e) {
      document.getElementById('p-desc').textContent = 'Erro: ' + e.message;
    }
  }
}

function play(url, isTs) {
  var v = document.getElementById('vid');
  if (tsPlayer) { tsPlayer.destroy(); tsPlayer = null; }
  v.pause();
  v.removeAttribute('src');
  v.load();
  document.getElementById('p-desc').textContent = 'Carregando vídeo...';

  var fullUrl = url.indexOf('/') === 0 ? window.location.origin + url : url;

  if (isTs && typeof mpegts !== 'undefined' && mpegts.getFeatureList().mseLivePlayback) {
    tsPlayer = mpegts.createPlayer({ type: 'mpegts', isLive: true, url: fullUrl });
    tsPlayer.attachMediaElement(v);
    tsPlayer.load();
    tsPlayer.play();
    document.getElementById('p-desc').textContent = 'Reproduzindo ao vivo (TS)';
    tsPlayer.on(mpegts.Events.ERROR, function(t, d) {
      document.getElementById('p-desc').textContent = 'Erro TS: ' + t + ' - ' + d;
    });
  } else {
    v.src = fullUrl;
    v.play().then(function() { document.getElementById('p-desc').textContent = 'Reproduzindo'; })
      .catch(function() { document.getElementById('p-desc').textContent = 'Clique no play ou formato incompatível.'; });
  }
}

function exitApp() {
  if (tsPlayer) { tsPlayer.destroy(); tsPlayer = null; }
  document.getElementById('vid').pause();
  document.getElementById('app-screen').style.display = 'none';
