let hls = null, ts = null, plyr = null;

$('m-close').onclick = () => { stopVid(); $('modal').classList.add('hidden'); };
document.querySelectorAll('[data-ext]').forEach(b => b.onclick = () => extPlay(b.dataset.ext));

async function openItem(item) {
  $('m-title').textContent = item.name;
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
      const res = await fetch(`${app.url}/player_api.php?username=${encodeURIComponent(app.user)}&password=${encodeURIComponent(app.pass)}&action=get_series_info&series_id=${sid}`);
      const data = await res.json();
      $('eps').innerHTML = '';
      const epGroups = data.episodes || {};
      const seasons = Array.isArray(epGroups) ? epGroups.map((_, i) => i) : Object.keys(epGroups);

      seasons.forEach(s => {
        if (!Array.isArray(epGroups[s])) return;
        epGroups[s].forEach(ep => {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = `T${ep.season || s} E${ep.episode_num || ''} - ${ep.title || 'Episódio'}`;
          b.onclick = () => play(`${app.url}/series/${app.user}/${app.pass}/${ep.id || ep.stream_id}.${ep.container_extension || 'mp4'}`, `${item.name} - ${b.textContent}`);
          $('eps').appendChild(b);
        });
      });

      if (!$('eps').children.length) $('eps').innerHTML = '<p style="color:#94a3b8;grid-column:1/-1;">Nenhum episódio disponível.</p>';
    } catch (err) {
      $('eps').innerHTML = `<p style="color:#fca5a5;grid-column:1/-1;">Erro: ${err.message}</p>`;
    }
    return;
  }

  let u = item.direct_url;
  if (!u && app.mode === 'xt') {
    const id = item.stream_id || item.id;
    u = app.tab === 'live' ? `${app.url}/live/${app.user}/${app.pass}/${id}.m3u8` : `${app.url}/movie/${app.user}/${app.pass}/${id}.${item.container_extension || 'mp4'}`;
  }
  play(u, item.name);
}

function play(u, title, isFallback = false) {
  app.stream = u;
  app.title = title;
  const eng = $('engine').value;
  if (eng !== 'internal') return extPlay(eng);

  $('m-title').textContent = title;
  $('eps').classList.add('hidden');
  $('stage').classList.remove('hidden');
  $('modal').classList.remove('hidden');
  $('p-status').textContent = 'Conectando ao stream...';
  stopVid();

  $('stage').innerHTML = '<video id="vid" controls autoplay playsinline></video>';
  const v = $('vid');
  if (window.Plyr) plyr = new Plyr(v, { autoplay: true });

  if (u.includes('.m3u8') && window.Hls && Hls.isSupported()) {
    hls = new Hls({ enableWorker: true, lowLatencyMode: true });
    hls.loadSource(u);
    hls.attachMedia(v);
    hls.on(Hls.Events.MANIFEST_PARSED, () => { $('p-status').textContent = 'Reproduzindo (HLS)'; v.play().catch(() => {}); });
    hls.on(Hls.Events.ERROR, (_, data) => {
      if (data.fatal) {
        if (!isFallback && u.endsWith('.m3u8')) play(u.replace(/\.m3u8$/, '.ts'), title, true);
        else $('p-status').textContent = 'Bloqueado pelo navegador (CORS/Codec). Use VLC, MX Player ou Copiar Link abaixo.';
      }
    });
  } else if (u.includes('.ts') && window.mpegts && mpegts.getFeatureList().mseLivePlayback) {
    ts = mpegts.createPlayer({ type: 'mpegts', isLive: true, url: u });
    ts.attachMediaElement(v);
    ts.load();
    ts.play().then(() => { $('p-status').textContent = 'Reproduzindo (MPEG-TS)'; }).catch(() => { $('p-status').textContent = 'Formato TS bloqueado no navegador. Use VLC ou MX Player.'; });
  } else {
    v.src = u;
    v.onloadeddata = () => { $('p-status').textContent = 'Reproduzindo'; };
    v.onerror = () => { $('p-status').textContent = 'Não foi possível reproduzir no navegador. Use VLC, MX Player ou copie o link.'; };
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
