const state = {
  folder: localStorage.getItem('tv.libraryFolder') || '',
  items: [],
  filter: 'all',
  query: '',
  sort: 'recent'
};

const els = {
  mediaGrid: document.getElementById('mediaGrid'),
  emptyState: document.getElementById('emptyState'),
  folderName: document.getElementById('folderName'),
  searchInput: document.getElementById('searchInput'),
  sortSelect: document.getElementById('sortSelect'),
  resultCount: document.getElementById('resultCount'),
  sectionTitle: document.getElementById('sectionTitle'),
  sectionEyebrow: document.getElementById('sectionEyebrow'),
  statAll: document.getElementById('statAll'),
  statMovies: document.getElementById('statMovies'),
  statShows: document.getElementById('statShows'),
  statBooks: document.getElementById('statBooks'),
  toast: document.getElementById('toast'),
  heroBrowseBtn: document.getElementById('heroBrowseBtn'),
  librarySection: document.getElementById('librarySection')
};

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(i > 2 ? 1 : 0)} ${units[i]}`;
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.remove('show'), 2200);
}

function getVisibleItems() {
  let items = [...state.items];
  if (state.filter !== 'all') items = items.filter(item => item.type === state.filter);
  if (state.query) {
    const q = state.query.toLowerCase();
    items = items.filter(item => `${item.title} ${item.fileName} ${item.extension}`.toLowerCase().includes(q));
  }

  items.sort((a, b) => {
    if (state.sort === 'az') return a.title.localeCompare(b.title);
    if (state.sort === 'za') return b.title.localeCompare(a.title);
    if (state.sort === 'size') return b.size - a.size;
    return b.modifiedAt - a.modifiedAt;
  });
  return items;
}

function titleForFilter() {
  if (state.filter === 'movie') return ['MOVIES', 'Your movies'];
  if (state.filter === 'show') return ['SHOWS', 'Your episodes'];
  if (state.filter === 'book') return ['BOOKS', 'Your books'];
  return ['LIBRARY', state.sort === 'recent' ? 'Recently added' : 'Your library'];
}

function renderStats() {
  els.statAll.textContent = state.items.length;
  els.statMovies.textContent = state.items.filter(i => i.type === 'movie').length;
  els.statShows.textContent = state.items.filter(i => i.type === 'show').length;
  els.statBooks.textContent = state.items.filter(i => i.type === 'book').length;
}

function render() {
  const visible = getVisibleItems();
  const [eyebrow, title] = titleForFilter();
  els.sectionEyebrow.textContent = eyebrow;
  els.sectionTitle.textContent = title;
  els.resultCount.textContent = `${visible.length} ${visible.length === 1 ? 'item' : 'items'}`;
  els.folderName.textContent = state.folder || 'Nothing connected';
  els.mediaGrid.innerHTML = '';
  els.emptyState.classList.toggle('show', visible.length === 0);

  for (const item of visible) {
    const card = document.createElement('article');
    card.className = 'media-card';
    const typeLabel = item.type === 'show' ? 'SERIES' : item.type.toUpperCase();
    const episodeMeta = item.type === 'show' && item.season ? ` • S${String(item.season).padStart(2,'0')}E${String(item.episode).padStart(2,'0')}` : '';
    const initial = (item.title.trim()[0] || '?').toUpperCase();

    card.innerHTML = `
      <div class="card-art ${item.type}">
        <div class="card-type">${typeLabel}</div>
        <div class="card-letter">${initial}</div>
        <div class="card-actions">
          <button data-action="open">${item.type === 'book' ? 'Read' : 'Play'}</button>
          <button data-action="reveal">Show file</button>
        </div>
      </div>
      <div class="card-title" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</div>
      <div class="card-meta">${item.extension}${episodeMeta} • ${formatBytes(item.size)}</div>
    `;

    card.querySelector('[data-action="open"]').addEventListener('click', () => window.tv.openFile(item.path));
    card.querySelector('[data-action="reveal"]').addEventListener('click', () => window.tv.revealFile(item.path));
    els.mediaGrid.appendChild(card);
  }

  renderStats();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

async function chooseFolder() {
  const result = await window.tv.chooseFolder();
  if (!result) return;
  state.folder = result.folder;
  state.items = result.items || [];
  localStorage.setItem('tv.libraryFolder', state.folder);
  render();
  showToast(`Added ${state.items.length} library items`);
}

async function rescan() {
  if (!state.folder) return chooseFolder();
  state.items = await window.tv.rescan(state.folder);
  render();
  showToast(`Library refreshed • ${state.items.length} items`);
}

['addFolderBtn', 'addTopBtn', 'heroAddBtn', 'emptyAddBtn'].forEach(id => {
  document.getElementById(id).addEventListener('click', chooseFolder);
});

document.getElementById('rescanBtn').addEventListener('click', rescan);

els.searchInput.addEventListener('input', event => {
  state.query = event.target.value.trim();
  render();
});

els.sortSelect.addEventListener('change', event => {
  state.sort = event.target.value;
  render();
});

document.querySelectorAll('.nav-item').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    state.filter = button.dataset.filter;
    render();
  });
});

els.heroBrowseBtn.addEventListener('click', () => {
  els.librarySection.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

(async function init() {
  render();
  if (state.folder) {
    state.items = await window.tv.rescan(state.folder);
    render();
  }
})();
