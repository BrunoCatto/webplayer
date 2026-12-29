const app = { mode: 'xt', url: '', user: '', pass: '', tab: 'live', cat: 'all', cats: {}, items: {}, stream: '' };
let hls = null, ts = null;

const $ = id => document.getElementById(id);

$('t-xt').onclick = () => {
  $('t-xt').classList.add('active');
  $('t-m3u').classList.remove('active');
  $('f-xt').classList.remove('hidden');
  $('f-m3u').classList.add('hidden');
  $('err').classList.add('hidden');
};

$('t-m3u').onclick = () => {
  $('t-m3u').classList.add('active');
  $('t-xt').classList.remove('active');
  $('f-m3u').classList.remove('hidden');
  $('f-xt').classList.add('hidden');
  $('err').classList.add('hidden');
};

function explainNetworkError(targetUrl, err) {
  if (location.protocol === 'https:' && targetUrl.startsWith('http://')) {
    return 'Bloqueio de Segurança: Este site usa HTTPS, mas o servidor IPTV informado usa HTTP comum. Use o endereço HTTPS do servidor.';
  }
  if (err.name === 'TypeError') {
    return 'O servidor IPTV recusou a conexão direta pelo navegador (política CORS ou servidor offline).';
  }
  return err.message;
}

$('f-xt').onsubmit = async e => {
  e.preventDefault();
  $('err').classList.add('hidden');
  $('btn-xt').disabled = true;
  $('btn-xt').textContent = 'Conectando...';

  let dns = $('xt-url').value.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(dns)) {
    dns = (location.protocol === 'https:' ? 'https://' : 'http://') + dns;
  }

  app.url = dns;
  app.user = $('xt-user').value.trim();
  app.pass = $('xt-pass').value.trim();
  app.mode = 'xt';

  try {
    const api = `${app.url}/player_api.php?username=${encodeURIComponent(app.user)}&password=${encodeURIComponent(app.pass)}`;
    const res = await fetch(api);
    if (!res.ok) throw new Error(`O servidor retornou status HTTP ${res.status}.`);

    const data = await res.json();
    if (!data.user_info || Number(data.user_info.auth) !== 1) {
      throw new Error('Usuário ou senha inválidos no servidor.');
    }

    $('btn-xt').textContent = 'Carregando catálogo...';
    const [lc, vc, sc, ls, vs, ss] = await Promise.all([
      fetch(`${api}&action=get_live_categories`).then(r => r.json()).catch(() => []),
      fetch(`${api}&action=get_vod_categories`).then(r => r.json()).catch(() => []),
      fetch(`${api}&action=get_series_categories`).then(r => r.json()).catch(() => []),
      fetch(`${api}&action=get_live_streams`).then(r => r.json()).catch(() => []),
      fetch(`${api}&action=get_vod_streams`).then(r => r.json()).catch(() => []),
      fetch(`${api}&action=get_series`).then(r => r.json()).catch(() => [])
    ]);

    app.cats = { live: lc || [], movies: vc || [], series: sc || [] };
    app.items = { live: ls || [], movies: vs || [], series: ss || [] };
    startApp();
  } catch (err) {
    $('err').textContent = explainNetworkError(app.url, err);
    $('err').classList.remove('hidden');
  } finally {
    $('btn-xt').disabled = false;
    $('btn-xt').textContent = 'Conectar Diretamente';
  }
};

$('f-m3u').onsubmit = async e => {
  e.preventDefault();
  $('err').classList.add('hidden');
  $('btn-m3u').disabled = true;
  $('btn-m3u').textContent = 'Baixando lista...';
  app.mode = 'm3u';

  const m3uUrl = $('m3u-url').value.trim();
  try {
    const res = await fetch(m3uUrl);
    if (!res.ok) throw new Error(`Erro HTTP ${res.status} ao baixar a lista.`);
    const txt = await res.text();

    const sets = { live: new Set(), movies: new Set(), series: new Set() };
    app.items = { live: [], movies: [], series: [] };
    let cur = {};

    for (const raw of txt.split(/\r?\n/)) {
      const l = raw.trim();
      if (l.startsWith('#EXTINF:')) {
        cur = {
          name: l.split(',').pop().trim() || 'Sem título',
          stream_icon: (l.match(/tvg-logo="([^"]*)"/i) || [])[1] || '',
          category_id: (l.match(/group-title="([^"]*)"/i) || [])[1] || 'Geral'
        };
      } else if (/^https?:\/\//i.test(l)) {
        cur.direct_url = l;
        const t = /\/movie\/|\.(mp4|mkv)$/i.test(l) ? 'movies' : (/\/series\//i.test(l) ? 'series' : 'live');
        sets[t].add(cur.category_id);
        app.items[t].push({ ...cur });
      }
    }

    ['live', 'movies', 'series'].forEach(t => {
      app.cats[t] = [...sets[t]].map(c => ({ category_id: c, category_name: c }));
    });
    startApp();
  } catch (err) {
    $('err').textContent = explainNetworkError(m3uUrl, err);
    $('err').classList.remove('hidden');
  } finally {
    $('btn-m3u').disabled = false;
    $('btn-m3u').textContent = 'Carregar Lista M3U';
  }
};

function startApp() {
  $('login-screen').classList.add('hidden');
  $('app-screen').classList.remove('hidden');
  setTab('live');
}

document.querySelectorAll('.nav button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
$('search').oninput = renderGrid;
$('btn-out').onclick = () => {
  stopVid();
  $('app-screen').classList.add('hidden');
  $('login-screen').classList.remove('hidden');
};
$('m-close').onclick = () => {
  stopVid();
  $('modal').classList.add('hidden');
};
document.querySelectorAll('[data-ext]').forEach(b => b.onclick = () => extPlay(b.dataset.ext));

function setTab(t) {
  app.tab = t;
  app.cat = 'all';
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === t));

  const box = $('cats');
  box.innerHTML = '';
  const addLi = (id, name) => {
    const li = document.createElement('li');
    li.textContent = name;
    if (app.cat === id) li.classList.add('active');
    li.onclick = () => {
      app.cat = id;
      document.querySelectorAll('#cats li').forEach(el => el.classList.remove('active'));
      li.classList.add('active');
      renderGrid();
    };
    box.appendChild(li);
  };

  addLi('all', 'Todos');
  (app.cats[t] || []).forEach(c => addLi(String(c.category_id), c.category_name));
  renderGrid();
}

function renderGrid() {
  const g = $('grid');
  g.innerHTML = '';
  const q = $('search').value.toLowerCase();
  const list = (app.items[app.tab] || []).filter(i =>
    (app.cat === 'all' || String(i.category_id) === app.cat) &&
    (!q || (i.name || '').toLowerCase().includes(q))
  );

  const fallback = "data:image/svg+xml,%3Csvg xmlns='http://w3.org' width='200' height='300' fill='%231e2436'%3E%3Crect width='100%25' height='100%25'/%3E%3Ctext x='50%25' y='50%25' fill='%2394a3b8' font-family='sans-serif' font-size='14' text-anchor='middle'%3ESem Capa%3C/text%3E%3C/svg%3E";

  list.slice(0, 200).forEach(item => {
    const d = document.createElement('div');
    d.className = 'card' + (app.tab === 'live' ? ' live' : '');
    const img = document.createElement('img');
    img.src = item.stream_icon || item.cover || fallback;
    img.loading = 'lazy';
    img.onerror = () => { img.src = fallback; };
    const t = document.createElement('div');
    t.textContent = item.name;
    d.append(img, t);
    d.onclick = () => openItem(item);
    g.appendChild(d);
  });
}

async function openItem(item) {
  $('m-title').textContent = item.name;
  $('eps').classList.add('hidden');
  $('vid').classList.remove('hidden');

  if (app.tab === 'series' && app.mode === 'xt' && item.series_id) {
    stopVid();
    $('vid').classList.add('hidden');
    $('eps').classList.remove('hidden');
    $('eps').innerHTML = '<p style="color:#94a3b8;">Carregando episódios...</p>';
    $('modal').classList.remove('hidden');

    const data = await fetch(`${app.url}/player_api.php?username=${encodeURIComponent(app.user)}&password=${encodeURIComponent(app.pass)}&action=get_series_info&series_id=${item.series_id}`).then(r => r.json()).catch(() => ({}));
    $('eps').innerHTML = '';

    Object.keys(data.episodes || {}).forEach(s => {
      data.episodes[s].forEach(ep => {
        const b = document.createElement('button');
        b.textContent = `T${s} E${ep.episode_num} - ${ep.title || 'Episódio'}`;
        b.onclick = () => play(`${app.url}/series/${app.user}/${app.pass}/${ep.id}.${ep.container_extension || 'mp4'}`, b.textContent);
        $('eps').appendChild(b);
      });
    });

    if (!$('eps').children.length) {
      $('eps').innerHTML = '<p style="color:#94a3b8;">Nenhum episódio encontrado.</p>';
    }
    return;
  }

  let u = item.direct_url;
  if (!u && app.mode === 'xt') {
    u = app.tab === 'live'
      ? `${app.url}/live/${app.user}/${app.pass}/${item.stream_id}.m3u8`
      : `${app.url}/movie/${app.user}/${app.pass}/${item.stream_id}.${item.container_extension || 'mp4'}`;
  }
  play(u, item.name);
}

function play(u, title) {
  app.stream = u;
  const eng = $('engine').value;
  if (eng !== 'internal') {
    extPlay(eng);
    return;
  }

  $('m-title').textContent = title;
  $('vid').classList.remove('hidden');
  $('modal').classList.remove('hidden');
  stopVid();

  const v = $('vid');
  if (u.includes('.m3u8') && window.Hls && Hls.isSupported()) {
    hls = new Hls();
    hls.loadSource(u);
    hls.attachMedia(v);
    hls.on(Hls.Events.MANIFEST_PARSED, () => v.play().catch(() => {}));
  } else if (u.includes('.ts') && window.mpegts && mpegts.getFeatureList().mseLivePlayback) {
    ts = mpegts.createPlayer({ type: 'mpegts', isLive: true, url: u });
    ts.attachMediaElement(v);
    ts.load();
    ts.play().catch(() => {});
  } else {
    v.src = u;
    v.play().catch(() => {});
  }
}

function extPlay(t) {
  const u = app.stream;
  if (!u) return;

  if (t === 'copy') {
    navigator.clipboard.writeText(u).then(() => alert('Link copiado:\n' + u));
    return;
  }

  const a = document.createElement('a');
  if (t === 'vlc') {
    a.href = `vlc://${u}`;
  } else if (t === 'mx') {
    const clean = u.replace(/^https?:\/\//i, '');
    const scheme = u.startsWith('https') ? 'https' : 'http';
    a.href = `intent://${clean}#Intent;scheme=${scheme};package=com.mxtech.videoplayer.ad;end`;
  } else if (t === 'wvc') {
    a.href = `wvc-x-callback://open?url=${encodeURIComponent(u)}`;
  }
