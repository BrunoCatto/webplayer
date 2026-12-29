lucide.createIcons();

let state = {
  mode: 'xtream', // 'xtream' ou 'm3u'
  server: '',
  user: '',
  pass: '',
  proxy: '',
  activeTab: 'live', // 'live', 'movies', 'series'
  categories: { live: [], movies: [], series: [] },
  items: { live: [], movies: [], series: [] },
  currentCategory: 'all',
  currentStreamUrl: ''
};

let hlsInstance = null;
let mpegtsInstance = null;

// Alternar abas na tela de login
function switchLoginType(type) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');
  document.getElementById('xtream-form').classList.toggle('hidden', type !== 'xtream');
  document.getElementById('m3u-form').classList.toggle('hidden', type !== 'm3u');
}

// Helper para aplicar Proxy CORS se preenchido
function applyProxy(url) {
  if (!state.proxy) return url;
  return state.proxy + encodeURIComponent(url);
}

// LOGIN XTREAM CODES
async function handleXtreamLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('btn-login-xtream');
  const errBox = document.getElementById('login-error');
  errBox.classList.add('hidden');
  btn.textContent = 'Conectando...';

  let url = document.getElementById('xtream-url').value.trim().replace(/\/$/, '');
  state.server = url;
  state.user = document.getElementById('xtream-user').value.trim();
  state.pass = document.getElementById('xtream-pass').value.trim();
  state.proxy = document.getElementById('cors-proxy').value.trim();
  state.mode = 'xtream';

  try {
    const authUrl = applyProxy(`${state.server}/player_api.php?username=${state.user}&password=${state.pass}`);
    const res = await fetch(authUrl);
    const data = await res.json();

    if (!data.user_info || data.user_info.auth !== 1) {
      throw new Error('Usuário ou senha inválidos.');
    }

    await loadXtreamData();
    enterApp();
  } catch (err) {
    errBox.textContent = 'Erro ao conectar: Verifique os dados ou adicione um Proxy CORS (caso o servidor seja HTTP).';
    errBox.classList.remove('hidden');
  } finally {
    btn.textContent = 'Conectar ao Servidor';
  }
}

async function loadXtreamData() {
  const base = `${state.server}/player_api.php?username=${state.user}&password=${state.pass}`;
  const [liveCat, vodCat, serCat, liveStr, vodStr, serStr] = await Promise.all([
    fetch(applyProxy(`${base}&action=get_live_categories`)).then(r => r.json()),
    fetch(applyProxy(`${base}&action=get_vod_categories`)).then(r => r.json()),
    fetch(applyProxy(`${base}&action=get_series_categories`)).then(r => r.json()),
    fetch(applyProxy(`${base}&action=get_live_streams`)).then(r => r.json()),
    fetch(applyProxy(`${base}&action=get_vod_streams`)).then(r => r.json()),
    fetch(applyProxy(`${base}&action=get_series`)).then(r => r.json())
  ]);

  state.categories.live = liveCat || [];
  state.categories.movies = vodCat || [];
  state.categories.series = serCat || [];

  state.items.live = liveStr || [];
  state.items.movies = vodStr || [];
  state.items.series = serStr || [];
}

// LOGIN M3U
async function handleM3ULogin(e) {
  e.preventDefault();
  const btn = document.getElementById('btn-login-m3u');
  const errBox = document.getElementById('login-error');
  errBox.classList.add('hidden');
  btn.textContent = 'Baixando lista...';

  const m3uUrl = document.getElementById('m3u-url').value.trim();
  state.proxy = document.getElementById('m3u-proxy').value.trim();
  state.mode = 'm3u';

  try {
    const res = await fetch(applyProxy(m3uUrl));
    const text = await res.text();
    parseM3U(text);
    enterApp();
  } catch (err) {
    errBox.textContent = 'Falha ao baixar lista M3U. Tente preencher o campo Proxy CORS.';
    errBox.classList.remove('hidden');
  } finally {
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
  location.reload();
}

// NAVEGAÇÃO ENTRE CANAIS, FILMES E SÉRIES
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
  // Limita a 200 itens na tela inicial para performance instantânea
  const visibleList = list.slice(0, 200);

  grid.innerHTML = visibleList.map((item, idx) => {
    const img = item.stream_icon || item.cover || 'https://placehold.co';
    const isLive = state.activeTab === 'live';
    return `
      <div class="media-card ${isLive ? 'live-card' : ''}" onclick='openMedia(${JSON.stringify(item).replace(/'/g, "&#39;")})'>
        <img class="media-poster" src="${img}" loading="lazy" onerror="this.src='https://placehold.co'" />
        <div class="media-info" title="${item.name}">${item.name}</div>
      </div>
    `;
  }).join('');
}

// REPRODUÇÃO E PLAYERS EXTERNOS
async function openMedia(item) {
  const modal = document.getElementById('player-modal');
  const epContainer = document.getElementById('series-episodes');
  const videoWrapper = document.getElementById('video-wrapper');
  document.getElementById('modal-title').textContent = item.name;
  epContainer.classList.add('hidden');
  videoWrapper.classList.remove('hidden');

  // Se for Série no modo Xtream, busca os episódios primeiro
  if (state.activeTab === 'series' && state.mode === 'xtream' && item.series_id) {
    videoWrapper.classList.add('hidden');
    epContainer.classList.remove('hidden');
    epContainer.innerHTML = '<p>Carregando episódios...</p>';
    modal.classList.remove('hidden');

    const infoUrl = applyProxy(`${state.server}/player_api.php?username=${state.user}&password=${state.pass}&action=get_series_info&series_id=${item.series_id}`);
    const data = await fetch(infoUrl).then(r => r.json());
    const episodes = data.episodes || {};

    let html = '';
    Object.keys(episodes).forEach(season => {
      episodes[season].forEach(ep => {
        const streamUrl = `${state.server}/series/${state.user}/${state.pass}/${ep.id}.${ep.container_extension || 'mp4'}`;
        html += `<button class="ep-btn" onclick="playStream('${streamUrl}', '${item.name} - T${season}E${ep.episode_num}')">T${season} E${ep.episode_num} - ${ep.title || 'Episódio'}</button>`;
      });
    });
    epContainer.innerHTML = html || '<p>Nenhum episódio encontrado.</p>';
    return;
  }

  // Monta URL final do stream
  let streamUrl = item.direct_url;
  if (!streamUrl && state.mode === 'xtream') {
    if (state.activeTab === 'live') {
      streamUrl = `${state.server}/live/${state.user}/${state.pass}/${item.stream_id}.m3u8`;
    } else if (state.activeTab === 'movies') {
      streamUrl = `${state.server}/movie/${state.user}/${state.pass}/${item.stream_id}.${item.container_extension || 'mp4'}`;
    }
  }

  playStream(streamUrl, item.name);
}

function playStream(url, title) {
  state.currentStreamUrl = url;
  const engine = document.getElementById('player-engine').value;

  if (engine !== 'internal') {
    openExternal(engine);
    return;
  }

