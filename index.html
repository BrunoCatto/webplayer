let hls = null, ts = null, plyr = null;

$('m-close').onclick = () => { stopVid(); $('modal').classList.add('hidden'); };
document.querySelectorAll('[data-ext]').forEach(b => b.onclick = () => extPlay(b.dataset.ext));

async function openItem(item) {
  $('m-title').textContent = item.name || 'Reproduzindo';
  $('eps').classList.add('hidden');
  $('stage').classList.remove('hidden');
  $('p-status').textContent = '';

  const sid = item.series_id || item.stream_id || item.id;
  if (app.tab === 'series' && app.mode === 'xt') {
    stopVid();
    $('stage').classList.add('hidden');
    $('eps').classList.remove('hidden');
    $('eps').innerHTML = '<p style="color:#94a3b8;grid-column:1/-1;">Buscando temporadas e episódios...</p>';
    $('modal').classList.remove('hidden');

    if (!sid) {
      $('eps').innerHTML = '<p style="color:#fca5a5;grid-column:1/-1;">ID da série não encontrado na lista.</p>';
      return;
    }

    try {
      const api = `${app.url}/player_api.php?username=${encodeURIComponent(app.user)}&password=${encodeURIComponent(app.pass)}&action=get_series_info&series_id=${sid}`;
      const res = await fetch(api);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      $('eps').innerHTML = '';

      const epGroups = data.episodes || {};
      const keys = Object.keys(epGroups);

      keys.forEach(s => {
        const list = Array.isArray(epGroups[s]) ? epGroups[s] : Object.values(epGroups[s] || {});
        list.forEach(ep => {
          const epId = ep.id || ep.stream_id;
          if (!epId) return;
          const ext = ep.container_extension || 'mp4';
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = `T${ep.season || s} E${ep.episode_num || ''} - ${ep.title || 'Episódio'}`;
          b.onclick = () => play(`${app.url}/series/${app.user}/${app.pass}/${epId}.${ext}`, `${item.name} - ${b.textContent}`);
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
    u = app.tab === 'live'
      ? `${app.url}/live/${app.user}/${app.pass}/${id}.m3u8`
      : `${app.url}/movie/${app.user}/${app.pass}/${id}.${item.container_extension || 'mp4'}`;
  }
  play(u, item.name);
}

function play(u, title, triedTs = false) {
  app.stream = u;
  app.title = title;
  const eng = $('engine').value;
  if (eng !== 'internal') return extPlay(eng);

  $('m-title').textContent = title;
  $('eps').classList.add('hidden');
  $('stage').classList.remove('hidden');
  $('modal').classList.remove('hidden');
  $('p-status').textContent = 'Iniciando transmissão...';
  stopVid();

  $('stage').innerHTML = '<video id="vid" controls autoplay playsinline></video>';
  const v = $('vid');
  if (window.Plyr) plyr = new Plyr(v, { autoplay: true });

  if (u.includes('.m3u8')) {
    if (window.Hls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(u);
      hls.attachMedia(v);
      hls.on(Hls.Events.MANIFEST_PARSED, () => { $('p-status').textContent = 'Ao Vivo (HLS)'; v.play().catch(() => {}); });
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) {
          if (!triedTs && u.endsWith('.m3u8')) play(u.replace(/\.m3u8$/, '.ts'), title, true);
          else $('p-status').textContent = 'Stream bloqueado pelo navegador. Clique em VLC, MX Player ou Copiar Link abaixo.';
        }
      });
    } else if (v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = u; v.play().catch(() => {});
    } else {
      $('p-status').textContent = 'Biblioteca HLS não carregou. Use os botões externos abaixo.';
    }
  } else if (u.includes('.ts')) {
    if (window.mpegts && mpegts.getFeatureList().mseLivePlayback) {
      ts = mpegts.createPlayer({ type: 'mpegts', isLive: true, url: u });
      ts.attachMediaElement(v);
      ts.load();
      ts.play().then(() => { $('p-status').textContent = 'Ao Vivo (MPEG-TS)'; }).catch(() => {
        $('p-status').textContent = 'Canal em formato TS não suportado no navegador. Use VLC ou MX Player abaixo.';
      });
    } else {
      $('p-status').textContent = 'Canal em formato TS. Abra no VLC ou MX Player abaixo.';
    }
  } else {
    v.src = u;
    v.onloadeddata = () => { $('p-status').textContent = 'Reproduzindo'; };
    v.onerror = () => { $('p-status').textContent = 'Erro ao abrir vídeo no navegador. Use VLC ou Copiar Link abaixo.'; };
    v.play().catch(() => {});
  }
}

function extPlay(t) {
  const u = app.stream;
  if (!u) return;
  if (t === 'copy') { navigator.clipboard.writeText(u).then(() => alert('Link copiado:\n' + u)); return; }

  if (!/Android|iPhone|iPad/i.test(navigator.userAgent)) {
    const blob = new Blob([`#EXTM3U\n#EXTINF:-1,${app.title || 'StreamX'}\n${u}\n`], { type: 'audio/x-mpegurl' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(app.title || 'canal').replace(/[^a-z0-9]/gi, '_')}.m3u`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    return;
  }

  const a = document.createElement('a');
  if (t === 'vlc') a.href = `vlc://${u}`;
  else if (t === 'mx') a.href = `intent://${u.replace(/^https?:\/\//i, '')}#Intent;scheme=${u.startsWith('https') ? 'https' : 'http'};package=com.mxtech.videoplayer.ad;end`;
  else if (t === 'wvc') a.href = `wvc-x-callback://open?url=${encodeURIComponent(u)}`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

function stopVid() {
  if (hls) { hls.destroy(); hls = null; }
  if (ts) { ts.destroy(); ts = null; }
  if (plyr) { plyr.destroy(); plyr = null; }
  const v = $('vid');
  if (v) { v.pause(); v.removeAttribute('src'); }
}
