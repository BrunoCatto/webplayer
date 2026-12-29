var mode = 'xtream';
var currentTab = 'live';
var session = { dns: '', user: '', pass: '' };
var currentItems = [];
var m3uCache = [];
var tsPlayer = null;

window.onload = function() {
  var saved = localStorage.getItem('iptv_last_login');
  if (saved) {
    try {
      var obj = JSON.parse(saved);
      document.getElementById('x-dns').value = obj.dns || '';
      document.getElementById('x-user').value = obj.user || '';
      document.getElementById('x-pass').value = obj.pass || '';
    } catch (e) {}
  }
};

function setMode(m) {
  mode = m;
  document.getElementById('btn-xtream').classList.toggle('active', m === 'xtream');
  document.getElementById('btn-m3u').classList.toggle('active', m === 'm3u');
  document.getElementById('form-xtream').style.display = m === 'xtream' ? 'block' : 'none';
  document.getElementById('form-m3u').style.display = m === 'm3u' ? 'block' : 'none';
}

function setLoginStatus(text, isErr) {
  var el = document.getElementById('login-status');
  el.textContent = text;
  el.className = isErr ? 'status-err' : '';
}

async function fetchSmartJson(url) {
  var res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return await res.json();
}

async function loginXtream() {
  var dns = document.getElementById('x-dns').value.trim().replace(/\/+$/, '');
  var user = document.getElementById('x-user').value.trim();
  var pass = document.getElementById('x-pass').value.trim();

  if (!dns || !user || !pass) return setLoginStatus('Preencha DNS, usuário e senha.', true);
  if (dns.indexOf('http://') !== 0 && dns.indexOf('https://') !== 0) dns = 'https://' + dns;

  setLoginStatus('Conectando ao servidor...', false);
  try {
    var api = dns + '/player_api.php?username=' + encodeURIComponent(user) + '&password=' + encodeURIComponent(pass);
    var data = await fetchSmartJson(api);
    if (!data.user_info || data.user_info.auth !== 1) return setLoginStatus('Usuário ou senha inválidos.', true);

    session = { dns: dns, user: user, pass: pass };
    localStorage.setItem('iptv_last_login', JSON.stringify(session));

    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-screen').style.display = 'flex';
    loadXtreamTab('live');
  } catch (e) {
    setLoginStatus('Falha ao conectar: ' + e.message, true);
  }
}

async function switchTab(tab, btn) {
  currentTab = tab;
  document.querySelectorAll('.tab-btn').forEach(function(b) { b.classList.remove('active'); });
  btn.classList.add('active');
  document.getElementById('seasons-episodes').style.display = 'none';

  if (mode === 'xtream') await loadXtreamTab(tab);
  else renderM3UTab(tab);
}

async function loadXtreamTab(tab) {
  var catList = document.getElementById('cat-list');
  catList.innerHTML = '<div class="cat-item">Carregando...</div>';
  var actCat = tab === 'live' ? 'get_live_categories' : (tab === 'vod' ? 'get_vod_categories' : 'get_series_categories');
  var actStr = tab === 'live' ? 'get_live_streams' : (tab === 'vod' ? 'get_vod_streams' : 'get_series');
  var base = session.dns + '/player_api.php?username=' + encodeURIComponent(session.user) + '&password=' + encodeURIComponent(session.pass);

  try {
    var results = await Promise.all([
      fetchSmartJson(base + '&action=' + actCat),
      fetchSmartJson(base + '&action=' + actStr)
    ]);
    renderCategories(results[0]);
    currentItems = results[1];
    renderGrid(currentItems.slice(0, 120));
  } catch (e) {
    catList.innerHTML = '<div class="cat-item">Erro ao carregar lista</div>';
  }
}
async function loginM3U() {
  var url = document.getElementById('m3u-url').value.trim();
  if (!url) return setLoginStatus('Cole o link M3U.', true);
  setLoginStatus('Baixando lista M3U...', false);

  try {
    var res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    var text = await res.text();

    m3uCache = [];
    var cur = {};

    text.split('\n').forEach(function(line) {
      line = line.trim();
      if (line.indexOf('#EXTINF:') === 0) {
        cur = {
          name: line.split(',').pop() || 'Canal',
          stream_icon: (line.split('tvg-logo="')[1] || '').split('"')[0],
          category_name: (line.split('group-title="')[1] || '').split('"')[0] || 'Geral'
        };
      } else if (line.indexOf('http') === 0) {
        cur.direct_url = line;
        cur.type = line.indexOf('/movie/') !== -1 ? 'vod' : (line.indexOf('/series/') !== -1 ? 'series' : 'live');
        m3uCache.push(cur);
      }
    });

    if (!m3uCache.length) return setLoginStatus('Lista M3U vazia ou inválida.', true);
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-screen').style.display = 'flex';
    renderM3UTab('live');
  } catch (e) {
    setLoginStatus('Erro ao carregar M3U: ' + e.message, true);
  }
}

function renderM3UTab(tab) {
  currentItems = m3uCache.filter(function(i) { return i.type === tab; });
  var groups = Array.from(new Set(currentItems.map(function(i) { return i.category_name; })));
  renderCategories(groups.map(function(g) { return { category_id: g, category_name: g }; }));
  renderGrid(currentItems.slice(0, 120));
}

function renderCategories(cats) {
  var el = document.getElementById('cat-list');
  el.innerHTML = '<div class="cat-item active" onclick="selectCat(\'all\', this)">Todos (' + currentItems.length + ')</div>';
  (cats || []).forEach(function(c) {
    var div = document.createElement('div');
    div.className = 'cat-item';
    div.textContent = c.category_name;
    div.onclick = function() { selectCat(c.category_id, div); };
    el.appendChild(div);
  });
}

function selectCat(id, el) {
  document.querySelectorAll('.cat-item').forEach(function(c) { c.classList.remove('active'); });
  el.classList.add('active');
  if (id === 'all') renderGrid(currentItems.slice(0, 150));
  else renderGrid(currentItems.filter(function(i) { return mode === 'xtream' ? i.category_id == id : i.category_name === id; }));
}

function filterGrid() {
  var q = document.getElementById('search-box').value.toLowerCase();
  renderGrid(currentItems.filter(function(i) { return (i.name || '').toLowerCase().indexOf(q) !== -1; }).slice(0, 100));
}

function renderGrid(list) {
  var grid = document.getElementById('media-grid');
  grid.innerHTML = '';
  list.forEach(function(item) {
    var card = document.createElement('div');
    card.className = 'media-card';
    card.innerHTML = '<img src="' + (item.stream_icon || item.cover || '') + '" onerror="this.style.display=\'none\'"><div>' + item.name + '</div>';
    card.onclick = function() { openMedia(item); };
    grid.appendChild(card);
  });
}

async function openMedia(item) {
  document.getElementById('now-title').textContent = item.name;
  var epBox = document.getElementById('seasons-episodes');
  epBox.style.display = 'none';
  epBox.innerHTML = '';

  if (mode === 'm3u') return playStream(item.direct_url, item.type === 'live');
  if (currentTab === 'live') return playStream(session.dns + '/live/' + session.user + '/' + session.pass + '/' + item.stream_id + '.ts', true);
  if (currentTab === 'vod') return playStream(session.dns + '/movie/' + session.user + '/' + session.pass + '/' + item.stream_id + '.' + (item.container_extension || 'mp4'), false);

  if (currentTab === 'series') {
    document.getElementById('now-status').textContent = 'Buscando episódios...';
    try {
      var epUrl = session.dns + '/player_api.php?username=' + encodeURIComponent(session.user) + '&password=' + encodeURIComponent(session.pass) + '&action=get_series_info&series_id=' + item.series_id;
      var data = await fetchSmartJson(epUrl);
      var rawEps = data.episodes || {};
      var list = [];

      if (Array.isArray(rawEps)) {
        rawEps.forEach(function(x) { if (Array.isArray(x)) list = list.concat(x); else if (x && x.id) list.push(x); });
      } else {
        Object.keys(rawEps).forEach(function(s) {
          var arr = Array.isArray(rawEps[s]) ? rawEps[s] : Object.values(rawEps[s] || {});
          arr.forEach(function(ep) { ep._s = s; list.push(ep); });
        });
      }

      epBox.style.display = 'block';
      var count = 0;
      list.forEach(function(ep) {
        if (!ep || !ep.id) return;
        count++;
        var btn = document.createElement('button');
        btn.className = 'ep-btn';
        btn.textContent = 'T' + (ep._s || '1') + ' E' + (ep.episode_num || count) + ' - ' + (ep.title || 'Episódio');
        btn.onclick = function() {
          var ext = ep.container_extension || 'mp4';
          playStream(session.dns + '/series/' + session.user + '/' + session.pass + '/' + ep.id + '.' + ext, false);
        };
        epBox.appendChild(btn);
      });
      document.getElementById('now-status').textContent = count > 0 ? 'Episódios disponíveis: ' + count : 'Nenhum episódio cadastrado.';
    } catch (e) {
      document.getElementById('now-status').textContent = 'Erro ao carregar episódios: ' + e.message;
    }
  }
}

function stopPlayers() {
  var v = document.getElementById('video-el');
  if (tsPlayer) { tsPlayer.destroy(); tsPlayer = null; }
  v.pause();
  v.removeAttribute('src');
  v.load();
}

var currentStreamUrl = '';
var currentStreamTitle = 'Canal IPTV';

function playStream(streamUrl, isLive) {
  currentStreamUrl = streamUrl;
  currentStreamTitle = document.getElementById('now-title').textContent || 'Canal IPTV';
  var v = document.getElementById('video-el');
  var extBox = document.getElementById('external-actions');

  extBox.style.display = 'flex';

  stopPlayers();
  document.getElementById('now-status').textContent = 'Conectando ao vídeo...';

  var canMpegts = isLive && streamUrl.indexOf('.ts') !== -1 && typeof mpegts !== 'undefined' && mpegts.getFeatureList().mseLivePlayback;

  if (canMpegts) {
    tsPlayer = mpegts.createPlayer({ type: 'mpegts', isLive: true, url: streamUrl });
    tsPlayer.attachMediaElement(v);
    tsPlayer.load();
    tsPlayer.play();
    document.getElementById('now-status').textContent = 'Reproduzindo ao vivo (TS)';
    tsPlayer.on(mpegts.Events.ERROR, function() {
      document.getElementById('now-status').textContent = 'Bloqueado no navegador. Clique em "Abrir no VLC / Player" abaixo:';
    });
  } else {
    v.src = streamUrl;
    v.play().then(function() {
      document.getElementById('now-status').textContent = 'Reproduzindo';
    }).catch(function() {
      document.getElementById('now-status').textContent = 'Clique no play ou use o botão laranja abaixo:';
    });
  }
}

function openInExternalPlayer() {
  if (!currentStreamUrl) return;
  var m3uContent = '#EXTM3U\n#EXTINF:-1,' + currentStreamTitle + '\n' + currentStreamUrl;
  var blob = new Blob([m3uContent], { type: 'audio/x-mpegurl' });
  var blobUrl = URL.createObjectURL(blob);

  var a = document.createElement('a');
  a.href = blobUrl;
  a.download = 'assistir.m3u';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function() { URL.revokeObjectURL(blobUrl); }, 2000);
}

function copyStreamUrl() {
  if (!currentStreamUrl) return;
  navigator.clipboard.writeText(currentStreamUrl).then(function() {
    var btn = document.getElementById('btn-copy');
    btn.textContent = 'Copiado!';
    setTimeout(function() { btn.textContent = 'Copiar Link'; }, 2000);
  });
}

function logout() {
  stopPlayers();
  currentStreamUrl = '';
  document.getElementById('external-actions').style.display = 'none';
  document.getElementById('app-screen').style.display = 'none';
  document.getElementById('login-screen').style.display = 'flex';
}
