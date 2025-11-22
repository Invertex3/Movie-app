// Combined JavaScript File - All functionality in one file

// Utility functions
const utils = {
    // Debounce function to limit API calls
    debounce: (func, wait) => {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },

    // Format date
    formatDate: (date) => {
        return new Date(date).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }
};

// Movie Search Functionality
const movieSearch = {
    apiKey: '6324db31', // Free OMDB API key for demo
    baseUrl: 'https://www.omdbapi.com/',
    
    init() {
        this.bindEvents();
    },
    
    bindEvents() {
        const searchBtn = document.getElementById('searchBtn');
        const searchInput = document.getElementById('searchInput');
        const suggestionsEl = document.getElementById('suggestions');
        
        searchBtn.addEventListener('click', () => this.searchMovies());
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.searchMovies();
            }
        });
        
        // Debounced actions: suggestions on input, search on enter or button
        searchInput.addEventListener('input', utils.debounce(() => {
            const q = searchInput.value.trim();
            if (q.length > 0) {
                this.fetchSuggestions(q);
            } else {
                this.hideSuggestions();
            }
        }, 250));

        // Show random suggestions when the input gains focus (and is empty)
        searchInput.addEventListener('focus', () => {
            const q = searchInput.value.trim();
            if (!q) this.fetchRandomSuggestions();
            else this.fetchSuggestions(q);
        });
        
        // Close modal when clicking outside
        const modal = document.getElementById('movieModal');
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.closeModal();
            }
        });

        // Hide suggestions when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.composedPath().some(el => el === searchInput || el === suggestionsEl)) {
                this.hideSuggestions();
            }
        });
    },

    // Fetch a few random movie suggestions (used when input is focused and empty)
    async fetchRandomSuggestions(count = 6) {
        const suggestionsEl = document.getElementById('suggestions');
        suggestionsEl.setAttribute('aria-hidden', 'false');
        suggestionsEl.innerHTML = '<div class="no-suggestion">Loading suggestions...</div>';

        const seeds = ['star', 'love', 'dark', 'space', 'hero', 'night', 'city', 'dream', 'lost', 'adventure'];
        const moviesMap = new Map();
        let attempts = 0;

        while (moviesMap.size < count && attempts < 10) {
            attempts++;
            const term = seeds[Math.floor(Math.random() * seeds.length)];
            try {
                const resp = await fetch(`${this.baseUrl}?apikey=${this.apiKey}&s=${encodeURIComponent(term)}&type=movie&page=1`);
                const data = await resp.json();
                if (data && data.Response === 'True' && Array.isArray(data.Search)) {
                    data.Search.forEach(m => {
                        if (!moviesMap.has(m.imdbID)) moviesMap.set(m.imdbID, m);
                    });
                }
            } catch (err) {
                console.warn('Random suggestions fetch failed for', term, err);
            }
        }

        const arr = Array.from(moviesMap.values()).slice(0, count);
        if (arr.length === 0) {
            suggestionsEl.innerHTML = '<div class="no-suggestion">No suggestions</div>';
            return;
        }

        this.renderSuggestions(arr);
    },

    async fetchSuggestions(query) {
        const suggestionsEl = document.getElementById('suggestions');
        suggestionsEl.setAttribute('aria-hidden', 'false');
        suggestionsEl.innerHTML = '<div class="no-suggestion">Searching...</div>';

        try {
            const response = await fetch(`${this.baseUrl}?apikey=${this.apiKey}&s=${encodeURIComponent(query)}&type=movie&page=1`);
            const data = await response.json();

            if (data && data.Response === 'True' && Array.isArray(data.Search)) {
                this.renderSuggestions(data.Search.slice(0, 8));
            } else {
                suggestionsEl.innerHTML = `<div class="no-suggestion">No suggestions</div>`;
            }
        } catch (err) {
            suggestionsEl.innerHTML = `<div class="no-suggestion">Error loading</div>`;
            console.error('Suggestions error:', err);
        }
    },

    renderSuggestions(list) {
        const suggestionsEl = document.getElementById('suggestions');
        suggestionsEl.innerHTML = '';

        list.forEach(item => {
            const img = item.Poster && item.Poster !== 'N/A' ? item.Poster : 'https://via.placeholder.com/60x90/cccccc/666666?text=No';
            const el = document.createElement('div');
            el.className = 'suggestion-item';
            el.innerHTML = `
                <img src="${img}" alt="${item.Title}">
                <div>
                    <div class="s-title">${item.Title}</div>
                    <div class="s-meta">${item.Year}</div>
                </div>
            `;

            el.addEventListener('click', () => {
                const input = document.getElementById('searchInput');
                input.value = item.Title;
                this.hideSuggestions();
                this.searchMovies();
            });

            suggestionsEl.appendChild(el);
        });
    },

    hideSuggestions() {
        const suggestionsEl = document.getElementById('suggestions');
        if (suggestionsEl) {
            suggestionsEl.setAttribute('aria-hidden', 'true');
            suggestionsEl.innerHTML = '';
        }
    },
    
    async searchMovies() {
        const searchInput = document.getElementById('searchInput');
        const query = searchInput.value.trim();
        
        if (!query) {
            this.showError('Please enter a movie title');
            return;
        }
        
        this.showLoading();
        
        try {
                const response = await fetch(`${this.baseUrl}?apikey=${this.apiKey}&s=${encodeURIComponent(query)}&type=movie`);
            const data = await response.json();
            
            if (data.Response === 'True') {
                this.displayMovies(data.Search);
                document.getElementById('sectionTitle').textContent = `Search Results for "${query}"`;
            } else {
                this.showError(data.Error || 'No movies found');
            }
        } catch (error) {
            this.showError('Failed to fetch movies. Please try again.');
            console.error('Search error:', error);
        }
    },
    
    async loadTrendingMovies(count = 12) {
        // Approximate 'trending' by searching a curated list of popular terms
        const seeds = [
            'avengers', 'batman', 'star wars', 'harry potter', 'lord of the rings',
            'joker', 'inception', 'matrix', 'toy story', 'mission impossible',
            'spider-man', 'iron man', 'black panther', 'interstellar'
        ];

        const moviesMap = new Map();
        let attempts = 0;

        // Try multiple seeds/pages until we have enough unique titles or reach attempt limit
        while (moviesMap.size < count && attempts < 12) {
            attempts++;
            const term = seeds[attempts % seeds.length];
            const page = Math.floor(Math.random() * 3) + 1; // try pages 1..3

            try {
                const response = await fetch(`${this.baseUrl}?apikey=${this.apiKey}&s=${encodeURIComponent(term)}&type=movie&page=${page}`);
                const data = await response.json();

                if (data && data.Response === 'True' && Array.isArray(data.Search)) {
                    data.Search.forEach(m => {
                        if (!moviesMap.has(m.imdbID)) moviesMap.set(m.imdbID, m);
                    });
                }
            } catch (err) {
                console.warn('Trending fetch failed for', term, err);
            }
        }

        const movies = Array.from(moviesMap.values()).slice(0, count);
        if (movies.length === 0) {
            this.showError('No trending movies found');
            return;
        }

        this.displayMovies(movies);
    },
    
    displayMovies(movies) {
        const moviesGrid = document.getElementById('moviesGrid');
        
        if (!movies || movies.length === 0) {
            moviesGrid.innerHTML = '<p class="no-results">No movies found.</p>';
            return;
        }
        
        const moviesHTML = movies.map(movie => `
            <div class="movie-card" data-id="${movie.imdbID}">
                <img src="${movie.Poster !== 'N/A' ? movie.Poster : 'https://via.placeholder.com/300x450/cccccc/666666?text=No+Poster'}" 
                     alt="${movie.Title}" 
                     class="movie-poster">
                <div class="movie-info">
                    <div class="movie-title">${movie.Title}</div>
                    <div class="movie-year">${movie.Year}</div>
                </div>
            </div>
        `).join('');
        
        moviesGrid.innerHTML = moviesHTML;
        
        // Add click event to movie cards
        moviesGrid.querySelectorAll('.movie-card').forEach(card => {
            card.addEventListener('click', () => {
                const movieId = card.getAttribute('data-id');
                this.showMovieDetails(movieId);
            });
        });
    },
    
    async showMovieDetails(movieId) {
        try {
            const response = await fetch(`${this.baseUrl}?apikey=${this.apiKey}&i=${movieId}&plot=full`);
            const movie = await response.json();
            
            if (movie.Response === 'True') {
                this.displayMovieDetails(movie);
            } else {
                this.showError('Failed to load movie details');
            }
        } catch (error) {
            this.showError('Failed to fetch movie details');
            console.error('Movie details error:', error);
        }
    },
    
    displayMovieDetails(movie) {
        const movieDetails = document.getElementById('movieDetails');
        
        movieDetails.innerHTML = `
            <div class="movie-detail">
                <div class="movie-detail-poster">
                    <img src="${movie.Poster !== 'N/A' ? movie.Poster : 'https://via.placeholder.com/300x450/cccccc/666666?text=No+Poster'}" 
                         alt="${movie.Title}">
                </div>
                <div class="movie-detail-info">
                    <h2 class="movie-detail-title">${movie.Title} (${movie.Year})</h2>
                    <div class="movie-detail-meta">
                        <p><strong>Rated:</strong> ${movie.Rated}</p>
                        <p><strong>Runtime:</strong> ${movie.Runtime}</p>
                        <p><strong>Genre:</strong> ${movie.Genre}</p>
                        <p><strong>Director:</strong> ${movie.Director}</p>
                        <p><strong>Actors:</strong> ${movie.Actors}</p>
                        <p><strong>IMDb Rating:</strong> ${movie.imdbRating}/10</p>
                    </div>
                    <p class="movie-detail-plot">${movie.Plot}</p>
                    <div class="movie-actions">
                        <button class="submit-btn" onclick="movieSearch.closeModal()">Close</button>
                    </div>
                </div>
            </div>
        `;
        
        this.openModal();
    },
    
    openModal() {
        document.getElementById('movieModal').style.display = 'block';
        document.body.style.overflow = 'hidden';
    },
    
    closeModal() {
        document.getElementById('movieModal').style.display = 'none';
        document.body.style.overflow = 'auto';
    },
    
    showLoading() {
        const moviesGrid = document.getElementById('moviesGrid');
        moviesGrid.innerHTML = '<div class="loading"></div>';
    },
    
    showError(message) {
        const moviesGrid = document.getElementById('moviesGrid');
        moviesGrid.innerHTML = `<p class="error-message">${message}</p>`;
    }
};

// Main application initialization
document.addEventListener('DOMContentLoaded', function() {
    // Initialize all components
    movieSearch.init();
    movieSearch.loadTrendingMovies();
    
    // Smooth scrolling for navigation links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
    
    // Close modal with escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            movieSearch.closeModal();
        }
    });
    
    // Close modal when clicking close button
    document.querySelector('.close').addEventListener('click', () => {
        movieSearch.closeModal();
    });
});