const app = { mode: 'xt', url: '', user: '', pass: '', tab: 'live', cat: 'all', cats: {}, items: {}, stream: '', title: '' };
const $ = id => document.getElementById(id);

$('t-xt').onclick = () => { $('t-xt').classList.add('active'); $('t-m3u').classList.remove('active'); $('f-xt').classList.remove('hidden'); $('f-m3u').classList.add('hidden'); $('err').classList.add('hidden'); };
$('t-m3u').onclick = () => { $('t-m3u').classList.add('active'); $('t-xt').classList.remove('active'); $('f-m3u').classList.remove('hidden'); $('f-xt').classList.add('hidden'); $('err').classList.add('hidden'); };

function netErr(target, err) {
  if (location.protocol === 'https:' && target.startsWith('http://')) return 'Bloqueio HTTPS: Este site usa HTTPS, mas o servidor IPTV usa HTTP. Use o link https:// do servidor.';
  return err.name === 'TypeError' ? 'O servidor recusou a conexão direta pelo navegador (CORS ou offline).' : err.message;
}

$('f-xt').onsubmit = async e => {
  e.preventDefault();
  $('err').classList.add('hidden'); $('btn-xt').disabled = true; $('btn-xt').textContent = 'Conectando...';
  let dns = $('xt-url').value.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(dns)) dns = (location.protocol === 'https:' ? 'https://' : 'http://') + dns;
  app.url = dns; app.user = $('xt-user').value.trim(); app.pass = $('xt-pass').value.trim(); app.mode = 'xt';
  try {
    const api = `${app.url}/player_api.php?username=${encodeURIComponent(app.user)}&password=${encodeURIComponent(app.pass)}`;
    const res = await fetch(api);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.user_info || Number(data.user_info.auth) !== 1) throw new Error('Usuário ou senha inválidos.');
    $('btn-xt').textContent = 'Carregando listas...';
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
  } catch (err) { $('err').textContent = netErr(app.url, err); $('err').classList.remove('hidden'); }
  finally { $('btn-xt').disabled = false; $('btn-xt').textContent = 'Conectar Diretamente'; }
};

$('f-m3u').onsubmit = async e => {
  e.preventDefault();
  $('err').classList.add('hidden'); $('btn-m3u').disabled = true; $('btn-m3u').textContent = 'Baixando...';
  app.mode = 'm3u';
  const m3uUrl = $('m3u-url').value.trim();
  try {
    const res = await fetch(m3uUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const txt = await res.text();
    const sets = { live: new Set(), movies: new Set(), series: new Set() };
    app.items = { live: [], movies: [], series: [] };
    let cur = {};
    for (const raw of txt.split(/\r?\n/)) {
      const l = raw.trim();
      if (l.startsWith('#EXTINF:')) {
        cur = { name: l.split(',').pop().trim() || 'Sem título', stream_icon: (l.match(/tvg-logo="([^"]*)"/i) || [])[1] || '', category_id: (l.match(/group-title="([^"]*)"/i) || [])[1] || 'Geral' };
      } else if (/^https?:\/\//i.test(l)) {
        cur.direct_url = l;
        const t = /\/movie\/|\.(mp4|mkv)$/i.test(l) ? 'movies' : (/\/series\//i.test(l) ? 'series' : 'live');
        sets[t].add(cur.category_id); app.items[t].push({ ...cur });
      }
    }
    ['live', 'movies', 'series'].forEach(t => app.cats[t] = [...sets[t]].map(c => ({ category_id: c, category_name: c })));
    startApp();
  } catch (err) { $('err').textContent = netErr(m3uUrl, err); $('err').classList.remove('hidden'); }
  finally { $('btn-m3u').disabled = false; $('btn-m3u').textContent = 'Carregar Lista M3U'; }
};

function startApp() { $('login-screen').classList.add('hidden'); $('app-screen').classList.remove('hidden'); setTab('live'); }
document.querySelectorAll('.nav button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
$('search').oninput = renderGrid;
$('btn-out').onclick = () => { if (window.stopVid) stopVid(); $('app-screen').classList.add('hidden'); $('login-screen').classList.remove('hidden'); };

function setTab(t) {
  app.tab = t; app.cat = 'all';
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
  const box = $('cats'); box.innerHTML = '';
  const addLi = (id, name) => {
    const li = document.createElement('li'); li.textContent = name;
    if (app.cat === id) li.classList.add('active');
    li.onclick = () => { app.cat = id; document.querySelectorAll('#cats li').forEach(el => el.classList.remove('active')); li.classList.add('active'); renderGrid(); };
    box.appendChild(li);
  };
  addLi('all', 'Todos');
  (app.cats[t] || []).forEach(c => addLi(String(c.category_id), c.category_name));
  renderGrid();
}

function renderGrid() {
  const g = $('grid'); g.innerHTML = '';
  const q = $('search').value.toLowerCase();
  const list = (app.items[app.tab] || []).filter(i => (app.cat === 'all' || String(i.category_id) === app.cat) && (!q || (i.name || '').toLowerCase().includes(q)));
  const fb = "data:image/svg+xml,%3Csvg xmlns='http://w3.org' width='200' height='300' fill='%231e2436'%3E%3Crect width='100%25' height='100%25'/%3E%3Ctext x='50%25' y='50%25' fill='%2394a3b8' font-family='sans-serif' font-size='14' text-anchor='middle'%3ESem Capa%3C/text%3E%3C/svg%3E";
  list.slice(0, 200).forEach(item => {
    const d = document.createElement('div'); d.className = 'card' + (app.tab === 'live' ? ' live' : '');
    const img = document.createElement('img'); img.src = item.stream_icon || item.cover || fb; img.loading = 'lazy'; img.onerror = () => { img.src = fb; };
    const t = document.createElement('div'); t.textContent = item.name;
    d.append(img, t); d.onclick = () => window.openItem && window.openItem(item); g.appendChild(d);
  });
}
let hls = null, ts = null;

$('m-close').onclick = () => {
  stopVid();
  $('modal').classList.add('hidden');
};

document.querySelectorAll('[data-ext]').forEach(b => {
  b.onclick = () => extPlay(b.dataset.ext);
});

window.openItem = async function(item) {
  $('m-title').textContent = item.name || 'Player';
  $('eps').classList.add('hidden');
  $('stage').classList.remove('hidden');
  $('p-status').textContent = '';

  const sid = item.series_id || item.id;
  if (app.tab === 'series' && app.mode === 'xt' && sid) {
    stopVid();
    $('stage').classList.add('hidden');
    $('eps').classList.remove('hidden');
    $('eps').innerHTML = '<p style="color:#94a3b8;grid-column:1/-1;">Carregando episódios...</p>';
    $('modal').classList.remove('hidden');

    try {
      const api = `${app.url}/player_api.php?username=${encodeURIComponent(app.user)}&password=${encodeURIComponent(app.pass)}&action=get_series_info&series_id=${sid}`;
      const res = await fetch(api);
      const data = await res.json();
      $('eps').innerHTML = '';

      const epGroups = data.episodes || {};
      Object.keys(epGroups).forEach(s => {
        const list = Array.isArray(epGroups[s]) ? epGroups[s] : Object.values(epGroups[s] || {});
        list.forEach(ep => {
          const epId = ep.id || ep.stream_id;
          if (!epId) return;
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = `T${ep.season || s} E${ep.episode_num || ''} - ${ep.title || 'Episódio'}`;
          b.onclick = () => playStream(`${app.url}/series/${app.user}/${app.pass}/${epId}.${ep.container_extension || 'mp4'}`, `${item.name} - ${b.textContent}`);
          $('eps').appendChild(b);
        });
      });

      if (!$('eps').children.length) {
        $('eps').innerHTML = '<p style="color:#94a3b8;grid-column:1/-1;">Nenhum episódio encontrado.</p>';
      }
    } catch (err) {
      $('eps').innerHTML = `<p style="color:#fca5a5;grid-column:1/-1;">Erro: ${err.message}</p>`;
    }
    return;
  }

  let u = item.direct_url;
  if (!u && app.mode === 'xt') {
    const id = item.stream_id || item.id;
    u = app.tab === 'live'
      ? `${app.url}/live/${app.user}/${app.pass}/${id}.m3u8`
      : `${app.url}/movie/${app.user}/${app.pass}/${id}.${item.container_extension || 'mp4'}`;
  }
  playStream(u, item.name);
};

function playStream(u, title, triedTs = false) {
  app.stream = u;
  app.title = title;
  const eng = $('engine').value;
  if (eng !== 'internal') return extPlay(eng);

  $('m-title').textContent = title;
  $('eps').classList.add('hidden');
  $('stage').classList.remove('hidden');
  $('modal').classList.remove('hidden');
  $('p-status').textContent = 'Conectando ao vídeo...';
  stopVid();

  $('stage').innerHTML = '<video id="vid" controls autoplay playsinline style="width:100%;aspect-ratio:16/9;background:#000;"></video>';
  const v = $('vid');

  if (u.includes('.m3u8')) {
    if (window.Hls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(u);
      hls.attachMedia(v);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        $('p-status').textContent = 'Reproduzindo ao vivo (HLS)';
        v.play().catch(() => {});
      });
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) {
          if (!triedTs && u.endsWith('.m3u8')) {
            playStream(u.replace(/\.m3u8$/, '.ts'), title, true);
          } else {
            $('p-status').textContent = 'Navegador bloqueou o stream (CORS/Codec). Use VLC, MX Player ou Copiar Link abaixo.';
          }
        }
      });
    } else if (v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = u;
      v.play().catch(() => {});
    } else {
      $('p-status').textContent = 'Navegador sem suporte HLS. Use os botões externos abaixo.';
    }
  } else if (u.includes('.ts') && window.mpegts && mpegts.getFeatureList().mseLivePlayback) {
    ts = mpegts.createPlayer({ type: 'mpegts', isLive: true, url: u });
    ts.attachMediaElement(v);
    ts.load();
    ts.play().then(() => {
      $('p-status').textContent = 'Reproduzindo ao vivo (TS)';
    }).catch(() => {
      $('p-status').textContent = 'Canal TS bloqueado no navegador. Use VLC ou MX Player abaixo.';
    });
  } else {
    v.src = u;
    v.onloadeddata = () => { $('p-status').textContent = 'Reproduzindo'; };
    v.onerror = () => { $('p-status').textContent = 'Erro ao reproduzir no navegador. Use VLC ou Copiar Link abaixo.'; };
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

  if (!/Android|iPhone|iPad/i.test(navigator.userAgent)) {
    const blob = new Blob([`#EXTM3U\n#EXTINF:-1,${app.title || 'StreamX'}\n${u}\n`], { type: 'audio/x-mpegurl' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(app.title || 'canal').replace(/[^a-z0-9]/gi, '_')}.m3u`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }

  const a = document.createElement('a');
  if (t === 'vlc') a.href = `vlc://${u}`;
  else if (t === 'mx') a.href = `intent://${u.replace(/^https?:\/\//i, '')}#Intent;scheme=${u.startsWith('https') ? 'https' : 'http'};package=com.mxtech.videoplayer.ad;end`;
  else if (t === 'wvc') a.href = `wvc-x-callback://open?url=${encodeURIComponent(u)}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

window.stopVid = function() {
  if (hls) { hls.destroy(); hls = null; }
  if (ts) { ts.destroy(); ts = null; }
  const v = $('vid');
  if (v) { v.pause(); v.removeAttribute('src'); }
};
