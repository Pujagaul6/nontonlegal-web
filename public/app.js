/* ─── NontonLegal — Movie Discovery (TMDb API) ─── */

const API_KEY = 'eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiJkOGM5OTY5YjJkNTZlYzgzYjE5NzRlYjE4YjMzNjM2MiIsIm5iZiI6MTc1MDE5MDg3NS42ODcsInN1YiI6IjY4NTI0ZDFiZjRkNjExYzhkMzJhZDk1NSIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.0FAoSH6F7sj8lIiHO4FZjLp3aJH4G2P6W9G8Z8a3JmM';
const BASE = 'https://api.themoviedb.org/3';
const IMG_BASE = 'https://image.tmdb.org/t/p/';
const headers = { Authorization: `Bearer ${API_KEY}`, 'Content-Type': 'application/json' };

let currentSection = 'trending';
let currentPage = 1;
let currentGenre = null;
let genres = {};
let heroIndex = 0;
let heroMovies = [];

/* ─── FETCH HELPERS ─── */
async function tmdb(path) {
    const sep = path.includes('?') ? '&' : '?';
    const r = await fetch(`${BASE}${path}${sep}language=id-ID`, { headers });
    if (!r.ok) throw new Error(`TMDb ${r.status}`);
    return r.json();
}

/* ─── GENRES ─── */
async function loadGenres() {
    const data = await tmdb('/genre/movie/list');
    data.genres.forEach(g => genres[g.id] = g.name);
    renderGenreChips();
}

function renderGenreChips() {
    const el = document.getElementById('genreFilters');
    el.innerHTML = `<span class="genre-chip active" data-genre="">Semua</span>` +
        Object.entries(genres).map(([id, name]) =>
            `<span class="genre-chip" data-genre="${id}">${name}</span>`
        ).join('');
    el.querySelectorAll('.genre-chip').forEach(chip => {
        chip.onclick = () => {
            el.querySelectorAll('.genre-chip').forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            currentGenre = chip.dataset.genre || null;
            currentPage = 1;
            loadMovies(true);
        };
    });
}

/* ─── MOVIES ─── */
async function loadMovies(replace = false) {
    let url;
    if (currentSection === 'trending') {
        url = `/trending/movie/week?page=${currentPage}`;
    } else if (currentSection === 'popular') {
        url = `/movie/popular?page=${currentPage}`;
    } else {
        url = `/movie/top_rated?page=${currentPage}`;
    }
    if (currentGenre) {
        url = `/discover/movie?page=${currentPage}&with_genres=${currentGenre}&sort_by=popularity.desc`;
    }

    const data = await tmdb(url);
    renderGrid(data.results, replace);
    if (replace && data.results.length > 0) {
        heroMovies = data.results.slice(0, 5);
        heroIndex = 0;
        renderHero();
    }
}

function renderGrid(movies, replace) {
    const grid = document.getElementById('movieGrid');
    const html = movies.map((m, i) => `
        <div class="movie-card" data-id="${m.id}" style="animation-delay:${i * 30}ms">
            <div class="movie-poster">
                <img src="${m.poster_path ? IMG_BASE + 'w342' + m.poster_path : ''}" 
                     alt="${m.title}" data-loaded="false"
                     onload="this.dataset.loaded='true'" 
                     onerror="this.parentElement.innerHTML='<div style=&quot;display:grid;place-items:center;height:100%;font-size:48px&quot;>🎬</div>'">
                <div class="movie-rating">⭐ ${m.vote_average?.toFixed(1) || '-'}</div>
            </div>
            <div class="movie-info">
                <h3>${m.title}</h3>
                <div class="movie-meta">
                    <span class="year">${m.release_date?.split('-')[0] || '-'}</span>
                    <span>${m.original_language?.toUpperCase() || ''}</span>
                </div>
            </div>
        </div>
    `).join('');
    if (replace) grid.innerHTML = html;
    else grid.insertAdjacentHTML('beforeend', html);

    grid.querySelectorAll('.movie-card').forEach(card => {
        card.onclick = () => openDetail(card.dataset.id);
    });
}

/* ─── HERO ─── */
function renderHero() {
    const m = heroMovies[heroIndex];
    if (!m) return;
    document.getElementById('heroBg').style.backgroundImage = m.backdrop_path
        ? `url(${IMG_BASE}original${m.backdrop_path})` : 'none';
    document.getElementById('heroTitle').textContent = m.title;
    document.getElementById('heroDesc').textContent = m.overview || 'Tidak ada deskripsi.';
    document.getElementById('heroRating').textContent = `⭐ ${m.vote_average?.toFixed(1) || '-'}`;
    document.getElementById('heroYear').textContent = `📅 ${m.release_date?.split('-')[0] || '-'}`;
    document.getElementById('heroLang').textContent = `🌐 ${m.original_language?.toUpperCase() || '-'}`;
    document.getElementById('heroDetailBtn').onclick = () => openDetail(m.id);
    document.getElementById('heroNextBtn').onclick = () => {
        heroIndex = (heroIndex + 1) % heroMovies.length;
        renderHero();
    };
}

/* ─── DETAIL MODAL ─── */
async function openDetail(id) {
    const modal = document.getElementById('detailModal');
    const body = document.getElementById('modalBody');
    modal.classList.add('open');
    body.innerHTML = '<div class="modal-spinner">Loading...</div>';

    try {
        const [movie, credits, providers] = await Promise.all([
            tmdb(`/movie/${id}`),
            tmdb(`/movie/${id}/credits`),
            tmdb(`/movie/${id}/watch/providers`)
        ]);

        const cast = credits.cast?.slice(0, 10) || [];
        const idProviders = providers.results?.ID || null;

        let streamingHTML = '';
        if (idProviders) {
            const all = [
                ...(idProviders.flatrate || []),
                ...(idProviders.rent || []),
                ...(idProviders.buy || [])
            ];
            // Dedupe
            const seen = new Set();
            const unique = all.filter(p => { if (seen.has(p.provider_id)) return false; seen.add(p.provider_id); return true; });

            if (unique.length > 0) {
                streamingHTML = `
                <div class="streaming-section">
                    <h3>📺 Tonton Legal di Indonesia</h3>
                    <div class="streaming-links">
                        ${unique.map(p => `
                            <a href="${idProviders.link || '#'}" target="_blank" class="stream-btn">
                                <img src="${IMG_BASE}w45${p.logo_path}" width="20" height="20" style="border-radius:4px" onerror="this.style.display='none'">
                                ${p.provider_name}
                            </a>
                        `).join('')}
                    </div>
                    <p style="font-size:12px;color:var(--muted);margin-top:10px">Ketersediaan bisa berbeda. Cek langsung di platform.</p>
                </div>`;
            }
        }

        if (!streamingHTML) {
            streamingHTML = `
            <div class="streaming-section">
                <h3>📺 Streaming Legal</h3>
                <p style="color:var(--muted);font-size:14px">Belum ada info streaming untuk Indonesia. Cek langsung di 
                <a href="https://www.justwatch.com/id/movie/${movie.title?.toLowerCase().replace(/\s+/g,'-')}" target="_blank">JustWatch</a>.</p>
            </div>`;
        }

        body.innerHTML = `
            <div class="detail-hero">
                <div class="detail-poster">
                    <img src="${movie.poster_path ? IMG_BASE + 'w342' + movie.poster_path : ''}" alt="${movie.title}">
                </div>
                <div class="detail-info">
                    <h1>${movie.title}</h1>
                    <div class="detail-meta">
                        <span class="rating">⭐ ${movie.vote_average?.toFixed(1) || '-'}</span>
                        <span>📅 ${movie.release_date || '-'}</span>
                        <span>⏱️ ${movie.runtime || '-'} menit</span>
                        <span>🌐 ${movie.original_language?.toUpperCase() || '-'}</span>
                    </div>
                    <div class="detail-genres">
                        ${(movie.genres || []).map(g => `<span>${g.name}</span>`).join('')}
                    </div>
                    <p class="detail-overview">${movie.overview || 'Tidak ada deskripsi.'}</p>
                </div>
            </div>
            ${streamingHTML}
            ${cast.length > 0 ? `
            <div class="cast-section">
                <h3>🎭 Pemeran</h3>
                <div class="cast-grid">
                    ${cast.map(c => `
                        <div class="cast-card">
                            <img src="${c.profile_path ? IMG_BASE + 'w185' + c.profile_path : ''}" alt="${c.name}" 
                                 onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 80 80%22><rect fill=%22%231a1a2e%22 width=%2280%22 height=%2280%22/><text x=%2240%22 y=%2245%22 text-anchor=%22middle%22 font-size=%2228%22>👤</text></svg>'">
                            <p class="name">${c.name}</p>
                            <p>${c.character || ''}</p>
                        </div>
                    `).join('')}
                </div>
            </div>` : ''}
        `;
    } catch (e) {
        body.innerHTML = `<div class="modal-spinner">❌ Gagal memuat: ${e.message}</div>`;
    }
}

/* ─── SEARCH ─── */
async function searchMovies(query) {
    const data = await tmdb(`/search/movie?query=${encodeURIComponent(query)}&page=1`);
    document.getElementById('sectionTitle').textContent = `🔍 Hasil: "${query}"`;
    renderGrid(data.results, true);
}

/* ─── EVENTS ─── */
document.getElementById('searchBtn').onclick = () => {
    const q = document.getElementById('searchInput').value.trim();
    if (q) { currentPage = 1; searchMovies(q); }
};
document.getElementById('searchInput').onkeydown = (e) => {
    if (e.key === 'Enter') {
        const q = e.target.value.trim();
        if (q) { currentPage = 1; searchMovies(q); }
    }
};
document.getElementById('loadMoreBtn').onclick = () => {
    currentPage++;
    loadMovies(false);
};
document.getElementById('modalClose').onclick = () => {
    document.getElementById('detailModal').classList.remove('open');
};
document.getElementById('detailModal').onclick = (e) => {
    if (e.target === document.getElementById('detailModal')) {
        document.getElementById('detailModal').classList.remove('open');
    }
};
document.querySelectorAll('.nav-links a').forEach(a => {
    a.onclick = (e) => {
        e.preventDefault();
        document.querySelectorAll('.nav-links a').forEach(x => x.classList.remove('active'));
        a.classList.add('active');
        currentSection = a.dataset.section;
        currentGenre = null;
        currentPage = 1;
        document.querySelectorAll('.genre-chip').forEach(c => c.classList.remove('active'));
        const first = document.querySelector('.genre-chip');
        if (first) first.classList.add('active');
        const titles = { trending: '🔥 Film Trending', popular: '⭐ Film Populer', top_rated: '🏆 Top Rated' };
        document.getElementById('sectionTitle').textContent = titles[currentSection] || '🎬 Film';
        loadMovies(true);
    };
});

/* ─── INIT ─── */
(async function init() {
    try {
        await loadGenres();
        await loadMovies(true);
    } catch (e) {
        document.getElementById('movieGrid').innerHTML = `<div class="modal-spinner">❌ Gagal memuat data TMDb: ${e.message}</div>`;
    }
})();
