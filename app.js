let state = {
  mode: 'xtream',
  server: '',
  user: '',
  pass: '',
  activeTab: 'live',
  categories: { live: [], movies: [], series: [] },
  items: { live: [], movies: [], series: [] },
  currentCategory: 'all',
  currentStreamUrl: ''
};

let hlsInstance = null;
let mpegtsInstance = null;

document.addEventListener('DOMContentLoaded', () => {
  const xtreamForm = document.getElementById('xtream-form');
  const m3uForm = document.getElementById('m3u-form');

  if (xtreamForm) xtreamForm.addEventListener('submit', handleXtreamLogin);
  if (m3uForm) m3uForm.addEventListener('submit', handleM3ULogin);
});

function switchLoginType(type) {
  document.getElementById('tab-xtream').classList.toggle('active', type === 'xtream');
  document.getElementById('tab-m3u').classList.toggle('active', type === 'm3u');
  document.getElementById('xtream-form').classList.toggle('hidden', type !== 'xtream');
  document.getElementById('m3u-form').classList.toggle('hidden', type !== 'm3u');
  document.getElementById('login-error').classList.add('hidden');
}

// Usa a Netlify Function nativa para contornar bloqueio HTTPS/HTTP e CORS
function applyProxy(url) {
  return `/.netlify/functions/proxy?url=${encodeURIComponent(url)}`;
}

async function handleXtreamLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('btn-login-xtream');
  const errBox = document.getElementById('login-error');
  errBox.classList.add('hidden');
  btn.disabled = true;
  btn.textContent = 'Conectando...';

  let url = document.getElementById('xtream-url').value.trim().replace(/\/$/, '');
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'http://' + url;
  }

  state.server = url;
  state.user = document.getElementById('xtream-user').value.trim();
  state.pass = document.getElementById('xtream-pass').value.trim();
  state.mode = 'xtream';

  try {
    const authUrl = applyProxy(`${state.server}/player_api.php?username=${encodeURIComponent(state.user)}&password=${encodeURIComponent(state.pass)}`);
    const res = await fetch(authUrl);
    if (!res.ok) throw new Error(`Servidor retornou erro ${res.status}`);

    const data = await res.json();
    if (!data.user_info || Number(data.user_info.auth) !== 1) {
      throw new Error('Usuário ou senha inválidos.');
    }

    btn.textContent = 'Carregando categorias e canais...';
    await loadXtreamData();
    enterApp();
  } catch (err) {
    console.error('Erro Xtream:', err);
    errBox.textContent = `Erro ao conectar: ${err.message}`;
    errBox.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Conectar ao Servidor';
  }
}

async function loadXtreamData() {
  const base = `${state.server}/player_api.php?username=${encodeURIComponent(state.user)}&password=${encodeURIComponent(state.pass)}`;
  const [liveCat, vodCat, serCat, liveStr, vodStr, serStr] = await Promise.all([
    fetch(applyProxy(`${base}&action=get_live_categories`)).then(r => r.json()).catch(() => []),
    fetch(applyProxy(`${base}&action=get_vod_categories`)).then(r => r.json()).catch(() => []),
    fetch(applyProxy(`${base}&action=get_series_categories`)).then(r => r.json()).catch(() => []),
    fetch(applyProxy(`${base}&action=get_live_streams`)).then(r => r.json()).catch(() => []),
    fetch(applyProxy(`${base}&action=get_vod_streams`)).then(r => r.json()).catch(() => []),
    fetch(applyProxy(`${base}&action=get_series`)).then(r => r.json()).catch(() => [])
  ]);

  state.categories.live = liveCat || [];
  state.categories.movies = vodCat || [];
  state.categories.series = serCat || [];

  state.items.live = liveStr || [];
  state.items.movies = vodStr || [];
  state.items.series = serStr || [];
}

async function handleM3ULogin(e) {
  e.preventDefault();
  const btn = document.getElementById('btn-login-m3u');
  const errBox = document.getElementById('login-error');
  errBox.classList.add('hidden');
  btn.disabled = true;
  btn.textContent = 'Baixando lista...';

  const m3uUrl = document.getElementById('m3u-url').value.trim();
  state.mode = 'm3u';

  try {
    const res = await fetch(applyProxy(m3uUrl));
    if (!res.ok) throw new Error(`Erro ${res.status} ao baixar lista`);
    const text = await res.text();
    parseM3U(text);
    enterApp();
  } catch (err) {
    console.error('Erro M3U:', err);
    errBox.textContent = `Falha ao baixar lista M3U: ${err.message}`;
    errBox.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Carregar Lista M3U';
  }
}

function parseM3U(content) {
  const lines = content.split('\n');
  const catSet = { live: new Set(), movies: new Set(), series: new Set() };
  state.items = { live: [], movies: [], series: [] };

  let currentItem = {};
  for (let line of lines) {
    line = line.trim();
    if (line.startsWith('#EXTINF:')) {
      const nameMatch = line.split(',').pop();
      const logoMatch = line.match(/tvg-logo="([^"]*)"/);
      const groupMatch = line.match(/group-title="([^"]*)"/);
      currentItem = {
        name: nameMatch || 'Sem título',
        stream_icon: logoMatch ? logoMatch[1] : '',
        category_id: groupMatch ? groupMatch[1] : 'Geral'
      };
    } else if (line.startsWith('http')) {
      currentItem.direct_url = line;
      const lowerUrl = line.toLowerCase();
      let type = 'live';
      if (lowerUrl.includes('/movie/') || lowerUrl.endsWith('.mp4') || lowerUrl.endsWith('.mkv')) {
        type = 'movies';
      } else if (lowerUrl.includes('/series/')) {
        type = 'series';
      }
      catSet[type].add(currentItem.category_id);
      state.items[type].push({ ...currentItem });
      currentItem = {};
    }
  }

  ['live', 'movies', 'series'].forEach(type => {
    state.categories[type] = Array.from(catSet[type]).map(c => ({ category_id: c, category_name: c }));
  });
}

function enterApp() {
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.remove('hidden');
  switchCategoryTab('live');
}

function logout() {
  stopPlayback();
  document.getElementById('app-screen').classList.add('hidden');
  document.getElementById('login-screen').classList.remove('hidden');
}

function switchCategoryTab(tab) {
  state.activeTab = tab;
  state.currentCategory = 'all';

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  renderCategories();
  renderMediaGrid();
}

function renderCategories() {
  const list = document.getElementById('category-list');
  const cats = state.categories[state.activeTab] || [];

  list.innerHTML = `<li class="${state.currentCategory === 'all' ? 'active' : ''}" onclick="selectCategory('all', 'Todos')">Todos</li>`;
  cats.forEach(cat => {
    const li = document.createElement('li');
    li.textContent = cat.category_name;
    li.className = state.currentCategory === String(cat.category_id) ? 'active' : '';
    li.onclick = () => selectCategory(String(cat.category_id), cat.category_name);
    list.appendChild(li);
  });
}

function selectCategory(catId, catName) {
  state.currentCategory = catId;
  document.getElementById('current-category-title').textContent = catName;
  renderCategories();
  renderMediaGrid();
}

function filterContent() {
  renderMediaGrid();
}

function renderMediaGrid() {
  const grid = document.getElementById('media-grid');
  const search = document.getElementById('search-input').value.toLowerCase();
  let list = state.items[state.activeTab] || [];

  if (state.currentCategory !== 'all') {
    list = list.filter(item => String(item.category_id) === state.currentCategory);
  }
  if (search) {
    list = list.filter(item => (item.name || '').toLowerCase().includes(search));
  }

  document.getElementById('items-count').textContent = `${list.length} itens`;
  const visibleList = list.slice(0, 200);
  window._visibleMedia = visibleList;

  const fallbackSvg = "data:image/svg+xml,%3Csvg xmlns='http://w3.org' width='200' height='300' fill='%231e2436'%3E%3Crect width='100%25' height='100%25'/%3E%3Ctext x='50%25' y='50%25' fill='%2394a3b8' font-family='sans-serif' font-size='14' text-anchor='middle'%3ESem Capa%3C/text%3E%3C/svg%3E";

  grid.innerHTML = visibleList.map((item, idx) => {
    const img = item.stream_icon || item.cover || fallbackSvg;
    const isLive = state.activeTab === 'live';
    return `
      <div class="media-card ${isLive ? 'live-card' : ''}" onclick="openMediaByIndex(${idx})">
        <img class="media-poster" src="${img}" loading="lazy" onerror="this.src='${fallbackSvg}'" />
        <div class="media-info" title="${item.name}">${item.name}</div>
      </div>
    `;
  }).join('');
}

function openMediaByIndex(idx) {
  const item = window._visibleMedia[idx];
  if (item) openMedia(item);
}

async function openMedia(item) {
  const modal = document.getElementById('player-modal');
  const epContainer = document.getElementById('series-episodes');
  const videoWrapper = document.getElementById('video-wrapper');
  document.getElementById('modal-title').textContent = item.name;
  epContainer.classList.add('hidden');
  videoWrapper.classList.remove('hidden');

  if (state.activeTab === 'series' && state.mode === 'xtream' && item.series_id) {
    videoWrapper.classList.add('hidden');
    epContainer.classList.remove('hidden');
    epContainer.innerHTML = '<p>Carregando episódios...</p>';
    modal.classList.remove('hidden');

    const infoUrl = applyProxy(`${state.server}/player_api.php?username=${encodeURIComponent(state.user)}&password=${encodeURIComponent(state.pass)}&action=get_series_info&series_id=${item.series_id}`);
    const data = await fetch(infoUrl).then(r => r.json());
    const episodes = data.episodes || {};

    let html = '';
    Object.keys(episodes).forEach(season => {
      episodes[season].forEach(ep => {
        const streamUrl = `${state.server}/series/${state.user}/${state.pass}/${ep.id}.${ep.container_extension || 'mp4'}`;
