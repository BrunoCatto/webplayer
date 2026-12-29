const app = { mode: 'xt', url: '', user: '', pass: '', tab: 'live', cat: 'all', cats: {}, items: {} };
const $ = id => document.getElementById(id);

$('t-xt').onclick = () => {
  $('t-xt').classList.add('active'); $('t-m3u').classList.remove('active');
  $('f-xt').classList.remove('hidden'); $('f-m3u').classList.add('hidden');
  $('err').classList.add('hidden');
};

$('t-m3u').onclick = () => {
  $('t-m3u').classList.add('active'); $('t-xt').classList.remove('active');
  $('f-m3u').classList.remove('hidden'); $('f-xt').classList.add('hidden');
  $('err').classList.add('hidden');
};

function netErr(target, err) {
  if (location.protocol === 'https:' && target.startsWith('http://')) {
    return 'Bloqueio HTTPS: Use o link https:// do servidor IPTV.';
  }
  return err.name === 'TypeError' ? 'O servidor recusou a conexão direta (CORS ou offline).' : err.message;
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
    $('login-screen').classList.add('hidden');
    $('app-screen').classList.remove('hidden');
    setTab('live');
  } catch (err) {
    $('err').textContent = netErr(app.url, err);
    $('err').classList.remove('hidden');
  } finally {
    $('btn-xt').disabled = false;
    $('btn-xt').textContent = 'Conectar Diretamente';
  }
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
    $('login-screen').classList.add('hidden');
    $('app-screen').classList.remove('hidden');
    setTab('live');
  } catch (err) {
    $('err').textContent = netErr(m3uUrl, err);
    $('err').classList.remove('hidden');
  } finally {
    $('btn-m3u').disabled = false;
    $('btn-m3u').textContent = 'Carregar Lista M3U';
  }
};

document.querySelectorAll('.nav button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
$('search').oninput = renderGrid;
$('btn-out').onclick = () => { $('app-screen').classList.add('hidden'); $('login-screen').classList.remove('hidden'); };
if ($('m-close')) $('m-close').onclick = () => $('modal').classList.add('hidden');

function setTab(t) {
  app.tab = t; app.cat = 'all';
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
  const box = $('cats'); box.innerHTML = '';
  const addLi = (id, name) => {
    const li = document.createElement('li'); li.textContent = name;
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
  const g = $('grid'); g.innerHTML = '';
  const q = $('search').value.toLowerCase();
  const list = (app.items[app.tab] || []).filter(i =>
    (app.cat === 'all' || String(i.category_id) === app.cat) &&
    (!q || (i.name || '').toLowerCase().includes(q))
  );
  const fb = "data:image/svg+xml,%3Csvg xmlns='http://w3.org' width='200' height='300' fill='%231e2436'%3E%3Crect width='100%25' height='100%25'/%3E%3Ctext x='50%25' y='50%25' fill='%2394a3b8' font-family='sans-serif' font-size='14' text-anchor='middle'%3ESem Capa%3C/text%3E%3C/svg%3E";
  list.slice(0, 200).forEach(item => {
    const d = document.createElement('div');
    d.className = 'card' + (app.tab === 'live' ? ' live' : '');
    const img = document.createElement('img');
    img.src = item.stream_icon || item.cover || fb;
    img.loading = 'lazy';
    img.onerror = () => { img.src = fb; };
    const t = document.createElement('div');
    t.textContent = item.name;
    d.append(img, t);
    d.onclick = () => openItem(item);
    g.appendChild(d);
  });
}

async function openItem(item) {
  const sid = item.series_id || item.stream_id || item.id;
  if (app.tab === 'series' && app.mode === 'xt' && sid) {
    $('m-title').textContent = item.name || 'Episódios';
    if ($('stage')) $('stage').classList.add('hidden');
    if ($('vid')) $('vid').classList.add('hidden');
    if ($('p-status')) $('p-status').textContent = '';
    $('eps').classList.remove('hidden');
    $('eps').innerHTML = '<p style="color:#94a3b8;grid-column:1/-1;">Buscando temporadas e episódios...</p>';
    $('modal').classList.remove('hidden');

    try {
      const api = `${app.url}/player_api.php?username=${encodeURIComponent(app.user)}&password=${encodeURIComponent(app.pass)}&action=get_series_info&series_id=${sid}`;
      const res = await fetch(api);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      $('eps').innerHTML = '';

      const epGroups = data.episodes || {};
      const allSeasons = Array.isArray(epGroups) ? epGroups : Object.values(epGroups);

      allSeasons.forEach((seasonList, idx) => {
        const list = Array.isArray(seasonList) ? seasonList : Object.values(seasonList || {});
        list.forEach(ep => {
          const epId = ep.id || ep.stream_id;
          if (!epId) return;
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = `T${ep.season || (idx + 1)} E${ep.episode_num || ''} - ${ep.title || 'Episódio'}`;
          b.onclick = () => launchPlayer(`${app.url}/series/${app.user}/${app.pass}/${epId}.${ep.container_extension || 'mp4'}`, `${item.name} - ${b.textContent}`);
          $('eps').appendChild(b);
        });
      });

      if (!$('eps').children.length) {
        $('eps').innerHTML = '<p style="color:#94a3b8;grid-column:1/-1;">Nenhum episódio retornado pelo servidor para esta série.</p>';
      }
    } catch (err) {
      $('eps').innerHTML = `<p style="color:#fca5a5;grid-column:1/-1;">Erro ao carregar episódios: ${err.message}</p>`;
    }
    return;
  }

  let u = item.direct_url;
  if (!u && app.mode === 'xt') {
    const id = item.stream_id || item.id;
    const eng = $('engine') ? $('engine').value : 'internal';

    if (app.tab === 'live') {
      const liveBase = (eng !== 'internal') ? app.url.replace(/^https:\/\//i, 'http://') : app.url;
      const ext = (eng === 'vlc' || eng === 'mx') ? 'ts' : 'm3u8';
      u = `${liveBase}/live/${app.user}/${app.pass}/${id}.${ext}`;
    } else {
      u = `${app.url}/movie/${app.user}/${app.pass}/${id}.${item.container_extension || 'mp4'}`;
    }
  }
  launchPlayer(u, item.name);
}

function launchPlayer(streamUrl, title) {
  const eng = $('engine') ? $('engine').value : 'internal';
  const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);

  if (eng === 'copy') {
    navigator.clipboard.writeText(streamUrl).then(() => alert('Link copiado:\n' + streamUrl));
    return;
  }

  if ((eng === 'vlc' || eng === 'mx') && !isMobile) {
    const m3u = `#EXTM3U\n#EXTINF:-1,${title}\n${streamUrl}\n`;
    const blob = new Blob([m3u], { type: 'audio/x-mpegurl' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${title.replace(/[^a-z0-9]/gi, '_')}.m3u`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }

  if (eng === 'vlc') {
    location.href = 'vlc://' + streamUrl;
    return;
  }

  if (eng === 'mx') {
    const clean = streamUrl.replace(/^https?:\/\//i, '');
    location.href = `intent://${clean}#Intent;scheme=${streamUrl.startsWith('https') ? 'https' : 'http'};package=com.mxtech.videoplayer.ad;end`;
    return;
  }

  window.open(`watch.html?url=${encodeURIComponent(streamUrl)}&title=${encodeURIComponent(title)}`, '_blank');
}
