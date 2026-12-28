let mode = 'xtream', tab = 'live', cfg = {}, items = [], m3u = [], hls = null, mpegtsPlayer = null;

function setMode(m) {
  mode = m;
  document.getElementById('m-xtream').classList.toggle('active', m === 'xtream');
  document.getElementById('m-m3u').classList.toggle('active', m === 'm3u');
  document.getElementById('box-xtream').style.display = m === 'xtream' ? 'block' : 'none';
  document.getElementById('box-m3u').style.display = m === 'm3u' ? 'block' : 'none';
}

function msg(t, err) {
  const el = document.getElementById('status');
  el.textContent = t;
  el.className = err ? 'err' : '';
}

async function loginXtream() {
  let url = document.getElementById('x-url').value.trim();
  if (url.endsWith('/')) url = url.slice(0, -1);
  const user = document.getElementById('x-user').value.trim();
  const pass = document.getElementById('x-pass').value.trim();
  if (!url || !user || !pass) return msg('Preencha todos os campos.', true);

  msg('Conectando ao servidor...', false);
  try {
    const res = await fetch(`${url}/player_api.php?username=${encodeURIComponent(user)}&password=${encodeURIComponent(pass)}`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!data.user_info || data.user_info.auth !== 1) return msg('Usuário ou senha incorretos.', true);

    cfg = { url, user, pass };
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-screen').style.display = 'flex';
    loadTab('live');
  } catch (e) {
    msg('Erro de conexão: ' + e.message, true);
  }
}

async function changeTab(t, btn) {
  tab = t;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('ep-list').style.display = 'none';
  if (mode === 'xtream') await loadTab(t);
  else showM3UTab(t);
}

async function loadTab(t) {
  const catsEl = document.getElementById('cats');
  catsEl.innerHTML = '<div class="cat">Carregando...</div>';
  const actCat = t === 'live' ? 'get_live_categories' : (t === 'vod' ? 'get_vod_categories' : 'get_series_categories');
  const actStr = t === 'live' ? 'get_live_streams' : (t === 'vod' ? 'get_vod_streams' : 'get_series');
  const base = `${cfg.url}/player_api.php?username=${encodeURIComponent(cfg.user)}&password=${encodeURIComponent(cfg.pass)}`;
  try {
    const [cRes, iRes] = await Promise.all([fetch(`${base}&action=${actCat}`), fetch(`${base}&action=${actStr}`)]);
    const cats = await cRes.json();
    items = await iRes.json();
    drawCats(cats);
    drawItems(items.slice(0, 100));
  } catch (e) {
    catsEl.innerHTML = '<div class="cat">Erro ao carregar</div>';
  }
}

async function loginM3U() {
  const url = document.getElementById('m3u-url').value.trim();
  if (!url) return msg('Cole o link M3U.', true);
  msg('Baixando lista...', false);
  try {
    const res = await fetch(url);
    const txt = await res.text();
    m3u = [];
    let cur = {};
    txt.split('\n').forEach(l => {
      l = l.trim();
      if (l.startsWith('#EXTINF:')) {
        cur = {
          name: l.split(',').pop() || 'Canal',
          stream_icon: (l.split('tvg-logo="')[1] || '').split('"')[0],
          category_name: (l.split('group-title="')[1] || '').split('"')[0] || 'Geral'
        };
      } else if (l.startsWith('http')) {
        cur.direct_url = l;
        cur.type = l.includes('/movie/') ? 'vod' : (l.includes('/series/') ? 'series' : 'live');
        m3u.push(cur);
      }
    });
    if (!m3u.length) return msg('Lista vazia ou inválida.', true);
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-screen').style.display = 'flex';
    showM3UTab('live');
  } catch (e) {
    msg('Erro ao ler M3U: ' + e.message, true);
  }
}

function showM3UTab(t) {
  items = m3u.filter(i => i.type === t);
  const groups = [...new Set(items.map(i => i.category_name))];
  drawCats(groups.map(g => ({ category_id: g, category_name: g })));
  drawItems(items.slice(0, 100));
}

function drawCats(cats) {
  const el = document.getElementById('cats');
  el.innerHTML = `<div class="cat active" onclick="filterCat('all', this)">Todos (${items.length})</div>`;
  cats.forEach(c => {
    const d = document.createElement('div');
    d.className = 'cat';
    d.textContent = c.category_name;
    d.onclick = () => filterCat(c.category_id, d);
    el.appendChild(d);
  });
}

function filterCat(id, el) {
  document.querySelectorAll('.cat').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  if (id === 'all') drawItems(items.slice(0, 120));
  else drawItems(items.filter(i => mode === 'xtream' ? i.category_id == id : i.category_name === id));
}

function doSearch() {
  const q = document.getElementById('search').value.toLowerCase();
  drawItems(items.filter(i => (i.name || '').toLowerCase().includes(q)).slice(0, 100));
}

function drawItems(list) {
  const g = document.getElementById('grid');
  g.innerHTML = '';
  const fb = "data:image/svg+xml,%3Csvg xmlns='http://w3.org' width='100' height='80' fill='%23334155'%3E%3Crect width='100' height='80'/%3E%3C/svg%3E";
  list.forEach(i => {
    const d = document.createElement('div');
    d.className = 'item';
    d.innerHTML = `<img src="${i.stream_icon || i.cover || fb}" onerror="this.src='${fb}'"><div>${i.name}</div>`;
    d.onclick = () => selectItem(i);
    g.appendChild(d);
  });
}

async function selectItem(i) {
  document.getElementById('p-title').textContent = i.name;
  const epBox = document.getElementById('ep-list');
  epBox.style.display = 'none';
  epBox.innerHTML = '';

  if (mode === 'm3u') return play(i.direct_url);

  if (tab === 'live') {
    return play(`${cfg.url}/live/${cfg.user}/${cfg.pass}/${i.stream_id}.m3u8`);
  }

  if (tab === 'vod') {
    const ext = i.container_extension || 'mp4';
    return play(`${cfg.url}/movie/${cfg.user}/${cfg.pass}/${i.stream_id}.${ext}`);
  }

  if (tab === 'series') {
    document.getElementById('p-desc').textContent = 'Buscando episódios...';
    try {
      const res = await fetch(`${cfg.url}/player_api.php?username=${encodeURIComponent(cfg.user)}&password=${encodeURIComponent(cfg.pass)}&action=get_series_info&series_id=${i.series_id}`);
      const data = await res.json();

      if (!data.episodes || Object.keys(data.episodes).length === 0) {
        document.getElementById('p-desc').textContent = 'Nenhum episódio cadastrado para esta série.';
        return;
      }

      epBox.style.display = 'block';
      let count = 0;

      // Suporta tanto formato Objeto { "1": [...] } quanto Array direto
      const seasons = Array.isArray(data.episodes) ? { '1': data.episodes } : data.episodes;

      Object.keys(seasons).forEach(s => {
        const epArray = seasons[s];
        if (Array.isArray(epArray)) {
          epArray.forEach(ep => {
            count++;
            const b = document.createElement('button');
            b.className = 'ep';
            const epNum = ep.episode_num || count;
            b.textContent = `T${s} E${epNum} - ${ep.title || 'Episódio ' + epNum}`;
            b.onclick = () => {
              const ext = ep.container_extension || 'mp4';
              document.getElementById('p-title').textContent = `${i.name} - T${s}E${epNum}`;
              play(`${cfg.url}/series/${cfg.user}/${cfg.pass}/${ep.id}.${ext}`);
            };
            epBox.appendChild(b);
          });
        }
      });

      document.getElementById('p-desc').textContent = count > 0 ? `Selecione um episódio (${count} disponíveis):` : 'Nenhum episódio encontrado.';
    } catch (e) {
      console.error(e);
      document.getElementById('p-desc').textContent = 'Erro ao carregar episódios: ' + e.message;
    }
  }
}

function stopPlayers() {
  const v = document.getElementById('vid');
  if (hls) { hls.destroy(); hls = null; }
  if (mpegtsPlayer) { mpegtsPlayer.destroy(); mpegtsPlayer = null; }
  v.pause();
  v.removeAttribute('src');
  v.load();
}

function play(url) {
  const v = document.getElementById('vid');
  stopPlayers();
  document.getElementById('p-desc').textContent = 'Carregando transmissão...';

  if (url.includes('.m3u8')) {
    if (typeof Hls !== 'undefined' && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true });
      hls.loadSource(url);
      hls.attachMedia(v);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        v.play().catch(() => {});
        document.getElementById('p-desc').textContent = 'Reproduzindo ao vivo (HLS)';
      });
      hls.on(Hls.Events.ERROR, (event, data) => {
        if (data.fatal) {
          // Tenta fallback para .ts caso o servidor bloqueie .m3u8 no proxy
          const tsUrl = url.replace('.m3u8', '.ts');
          playTsFallback(tsUrl);
        }
      });
    } else if (v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = url;
      v.play().catch(() => {});
    } else {
      document.getElementById('p-desc').textContent = 'Biblioteca HLS não carregada no index.html.';
    }
  } else {
    v.src = url;
    v.play().then(() => {
      document.getElementById('p-desc').textContent = 'Reproduzindo vídeo';
    }).catch(err => {
      document.getElementById('p-desc').textContent = 'Clique no play do player ou formato não suportado pelo navegador.';
    });
  }
}

function playTsFallback(tsUrl) {
  const v = document.getElementById('vid');
  if (typeof mpegts !== 'undefined' && mpegts.getFeatureList().mseLivePlayback) {
    stopPlayers();
    mpegtsPlayer = mpegts.createPlayer({ type: 'mpegts', isLive: true, url: tsUrl });
    mpegtsPlayer.attachMediaElement(v);
    mpegtsPlayer.load();
    mpegtsPlayer.play();
    document.getElementById('p-desc').textContent = 'Reproduzindo ao vivo (TS)';
  } else {
    document.getElementById('p-desc').textContent = 'Erro ao abrir canal (verifique redirecionamento no Console F12).';
  }
}

function exitApp() {
  stopPlayers();
