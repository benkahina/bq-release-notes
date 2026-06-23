// State management
let state = {
    rawEntries: [],
    parsedItems: [],
    filteredItems: [],
    filters: {
        search: '',
        category: 'all',
        timeframe: 'all', // 'all', '7', '30', '90'
        sort: 'desc' // 'desc', 'asc'
    },
    lastRefreshed: null,
    isCached: false,
    cacheAge: null
};

// DOM elements
const elements = {
    themeToggle: document.getElementById('theme-toggle'),
    refreshBtn: document.getElementById('refresh-btn'),
    refreshIcon: document.getElementById('refresh-icon'),
    cacheBadge: document.getElementById('cache-badge'),
    lastRefreshedTime: document.getElementById('last-refreshed-time'),
    
    // Stats
    statTotal: document.getElementById('stat-total'),
    statFeatures: document.getElementById('stat-features'),
    statAnnouncements: document.getElementById('stat-announcements'),
    statIssues: document.getElementById('stat-issues'),
    statCards: document.querySelectorAll('.stat-card'),
    
    // Controls
    searchInput: document.getElementById('search-input'),
    clearSearch: document.getElementById('clear-search'),
    categoryTabs: document.getElementById('category-tabs'),
    categoryButtons: document.querySelectorAll('.category-tab'),
    timeframeSelect: document.getElementById('timeframe-select'),
    sortSelect: document.getElementById('sort-select'),
    activeFilters: document.getElementById('active-filters'),
    activeFiltersList: document.getElementById('active-filters-list'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    clearFiltersBtn: document.getElementById('clear-filters-btn'),
    exportCsvBtn: document.getElementById('export-csv-btn'),
    
    // States
    feedContainer: document.getElementById('feed-container'),
    skeletonLoader: document.getElementById('skeleton-loader'),
    feedContent: document.getElementById('feed-content'),
    emptyState: document.getElementById('empty-state'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    retryBtn: document.getElementById('retry-btn'),
    
    toastContainer: document.getElementById('toast-container')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    setupEventListeners();
    fetchData();
});

// --- Theme Management ---
function initTheme() {
    const savedTheme = localStorage.getItem('theme');
    const systemPrefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
    
    if (savedTheme === 'light' || (!savedTheme && systemPrefersLight)) {
        setTheme('light');
    } else {
        setTheme('dark');
    }
}

function setTheme(theme) {
    if (theme === 'light') {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        elements.themeToggle.querySelector('span').textContent = 'dark_mode';
        localStorage.setItem('theme', 'light');
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
        elements.themeToggle.querySelector('span').textContent = 'light_mode';
        localStorage.setItem('theme', 'dark');
    }
}

function setupEventListeners() {
    // Theme Toggle
    elements.themeToggle.addEventListener('click', () => {
        const isDark = document.body.classList.contains('dark-theme');
        setTheme(isDark ? 'light' : 'dark');
        showToast(`Switched to ${isDark ? 'Light' : 'Dark'} mode`, 'info');
    });

    // Refresh Data
    elements.refreshBtn.addEventListener('click', () => refreshData());
    elements.retryBtn.addEventListener('click', () => refreshData());

    // Search input
    elements.searchInput.addEventListener('input', (e) => {
        state.filters.search = e.target.value.trim();
        elements.clearSearch.style.display = state.filters.search ? 'flex' : 'none';
        applyFiltersAndRender();
    });

    elements.clearSearch.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.filters.search = '';
        elements.clearSearch.style.display = 'none';
        applyFiltersAndRender();
    });

    // Category Tabs Filter
    elements.categoryButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const category = btn.getAttribute('data-category');
            setCategoryFilter(category);
        });
    });

    // Stats Cards Filter Shortcuts
    elements.statCards.forEach(card => {
        card.addEventListener('click', () => {
            const category = card.getAttribute('data-category');
            setCategoryFilter(category);
            // Smooth scroll to controls section to show active filter
            elements.searchInput.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    });

    // Timeframe Filter
    elements.timeframeSelect.addEventListener('change', (e) => {
        state.filters.timeframe = e.target.value;
        applyFiltersAndRender();
    });

    // Sort Selection
    elements.sortSelect.addEventListener('change', (e) => {
        state.filters.sort = e.target.value;
        applyFiltersAndRender();
    });

    // Clear / Reset Filters
    elements.resetFiltersBtn.addEventListener('click', resetAllFilters);
    elements.clearFiltersBtn.addEventListener('click', resetAllFilters);

    // Export CSV
    elements.exportCsvBtn.addEventListener('click', exportToCSV);
}

// Set category filter helper
function setCategoryFilter(category) {
    state.filters.category = category;
    
    // Update active class on tabs
    elements.categoryButtons.forEach(btn => {
        const tabCategory = btn.getAttribute('data-category');
        if (tabCategory === category) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // Update active class on stat cards
    elements.statCards.forEach(card => {
        const cardCategory = card.getAttribute('data-category');
        if (cardCategory === category) {
            card.classList.add('active');
        } else {
            card.classList.remove('active');
        }
    });

    applyFiltersAndRender();
}

// Reset all filters
function resetAllFilters() {
    state.filters.search = '';
    state.filters.category = 'all';
    state.filters.timeframe = 'all';
    state.filters.sort = 'desc';

    elements.searchInput.value = '';
    elements.clearSearch.style.display = 'none';
    elements.timeframeSelect.value = 'all';
    elements.sortSelect.value = 'desc';

    // Reset tabs
    elements.categoryButtons.forEach(btn => {
        if (btn.getAttribute('data-category') === 'all') btn.classList.add('active');
        else btn.classList.remove('active');
    });

    // Reset stats cards active state
    elements.statCards.forEach(card => card.classList.remove('active'));

    applyFiltersAndRender();
    showToast('Filters cleared', 'info');
}

// --- Data Fetching and Parsing ---
async function fetchData(forceRefresh = false) {
    setLoadingState(true);
    
    const url = forceRefresh ? '/api/notes?refresh=true' : '/api/notes';
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        
        const data = await response.json();
        if (data.status === 'error') throw new Error(data.message);

        // Update state
        state.rawEntries = data.entries || [];
        state.isCached = data.cached || false;
        state.cacheAge = data.cache_age || null;
        state.lastRefreshed = data.last_refreshed;
        
        // Parse raw entries into structured list items
        parseEntries();
        
        // Update header badges
        updateStatusHeader();

        // Calculate and update metrics panel
        updateStats();

        // Apply filters & display
        applyFiltersAndRender();
        
        setLoadingState(false);

        if (forceRefresh) {
            showToast('Release notes successfully updated', 'success');
        } else if (state.isCached) {
            const ageMins = Math.floor(state.cacheAge / 60);
            const ageStr = ageMins > 0 ? `${ageMins}m ago` : 'just now';
            showToast(`Loaded from cache (${ageStr})`, 'info');
        }
    } catch (error) {
        console.error('Fetch error:', error);
        setLoadingState(false, error.message);
    }
}

async function refreshData() {
    elements.refreshIcon.classList.add('spinning');
    elements.refreshBtn.disabled = true;
    elements.refreshBtn.querySelector('.btn-text').textContent = 'Updating...';
    
    await fetchData(true);
    
    elements.refreshIcon.classList.remove('spinning');
    elements.refreshBtn.disabled = false;
    elements.refreshBtn.querySelector('.btn-text').textContent = 'Refresh Data';
}

function parseEntries() {
    state.parsedItems = [];
    const parser = new DOMParser();
    
    state.rawEntries.forEach(entry => {
        const contentHtml = entry.content || '';
        const doc = parser.parseFromString(contentHtml, 'text/html');
        const children = Array.from(doc.body.children);
        
        if (children.length === 0) {
            // No tag structures inside body, treat as General text
            const textContent = doc.body.textContent.trim();
            if (textContent) {
                state.parsedItems.push({
                    id: `${entry.id}-general`,
                    date: entry.title,
                    timestamp: entry.updated,
                    category: 'General',
                    normalizedCategory: 'General',
                    html: doc.body.innerHTML,
                    text: textContent,
                    link: entry.link
                });
            }
            return;
        }

        let currentCategory = 'General';
        let currentHTML = '';
        let currentText = '';
        let itemIndex = 0;
        
        children.forEach(child => {
            if (child.tagName === 'H3') {
                // If we accumulated html, store the previous group
                if (currentHTML.trim()) {
                    state.parsedItems.push(createParsedItem(entry, itemIndex++, currentCategory, currentHTML, currentText));
                }
                currentCategory = child.textContent.trim();
                currentHTML = '';
                currentText = '';
            } else {
                currentHTML += child.outerHTML;
                currentText += child.textContent + ' ';
            }
        });
        
        // Push final item block
        if (currentHTML.trim()) {
            state.parsedItems.push(createParsedItem(entry, itemIndex++, currentCategory, currentHTML, currentText));
        }
    });
}

function createParsedItem(entry, index, category, html, text) {
    // Normalize category tags for filter buttons and styles
    let norm = 'General';
    const lowerCat = category.toLowerCase();
    
    if (lowerCat.includes('feature')) norm = 'Feature';
    else if (lowerCat.includes('announcement')) norm = 'Announcement';
    else if (lowerCat.includes('issue') || lowerCat.includes('bug') || lowerCat.includes('fix')) norm = 'Issue';
    else if (lowerCat.includes('deprecation')) norm = 'Deprecation';

    return {
        id: `${entry.id}-${index}`,
        date: entry.title,
        timestamp: entry.updated,
        category: category, // Original display category (e.g. "Feature", "Critical Issue")
        normalizedCategory: norm, // Normalized category ("Feature", "Announcement", "Issue", "Deprecation")
        html: html,
        text: text.trim(),
        link: entry.link
    };
}

// --- UI Updates & Rendering ---
function setLoadingState(isLoading, errorMsg = null) {
    if (isLoading) {
        elements.skeletonLoader.style.display = 'block';
        elements.feedContent.style.display = 'none';
        elements.emptyState.style.display = 'none';
        elements.errorState.style.display = 'none';
    } else if (errorMsg) {
        elements.skeletonLoader.style.display = 'none';
        elements.feedContent.style.display = 'none';
        elements.emptyState.style.display = 'none';
        elements.errorState.style.display = 'flex';
        elements.errorMessage.textContent = errorMsg;
    } else {
        elements.skeletonLoader.style.display = 'none';
    }
}

function updateStatusHeader() {
    if (state.isCached) {
        elements.cacheBadge.className = 'badge cached';
        elements.cacheBadge.textContent = 'Cached';
    } else {
        elements.cacheBadge.className = 'badge synced';
        elements.cacheBadge.textContent = 'Live Feed';
    }
    
    if (state.lastRefreshed) {
        elements.lastRefreshedTime.textContent = `Synced: ${state.lastRefreshed}`;
    } else {
        elements.lastRefreshedTime.textContent = 'Never';
    }
}

function updateStats() {
    let counts = {
        all: state.parsedItems.length,
        Feature: 0,
        Announcement: 0,
        Issue: 0,
        Deprecation: 0
    };
    
    state.parsedItems.forEach(item => {
        const norm = item.normalizedCategory;
        if (counts.hasOwnProperty(norm)) {
            counts[norm]++;
        }
    });

    // Update frontend counts
    elements.statTotal.textContent = counts.all;
    elements.statFeatures.textContent = counts.Feature;
    elements.statAnnouncements.textContent = counts.Announcement;
    // Group Issues + Deprecations count for the summary grid
    elements.statIssues.textContent = counts.Issue + counts.Deprecation;
}

function applyFiltersAndRender() {
    const { search, category, timeframe, sort } = state.filters;
    
    // 1. Filter items
    state.filteredItems = state.parsedItems.filter(item => {
        // Search Filter
        if (search) {
            const query = search.toLowerCase();
            const matchesText = item.text.toLowerCase().includes(query);
            const matchesCategory = item.category.toLowerCase().includes(query);
            const matchesDate = item.date.toLowerCase().includes(query);
            if (!matchesText && !matchesCategory && !matchesDate) return false;
        }
        
        // Category Filter
        if (category !== 'all') {
            if (item.normalizedCategory !== category) return false;
        }
        
        // Timeframe Filter
        if (timeframe !== 'all') {
            const daysLimit = parseInt(timeframe);
            const itemDate = new Date(item.timestamp);
            const today = new Date();
            const diffTime = Math.abs(today - itemDate);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            if (diffDays > daysLimit) return false;
        }
        
        return true;
    });

    // 2. Sort items
    state.filteredItems.sort((a, b) => {
        const dateA = new Date(a.timestamp);
        const dateB = new Date(b.timestamp);
        
        if (sort === 'asc') {
            return dateA - dateB;
        } else {
            return dateB - dateA;
        }
    });

    // Render Filters display list
    renderActiveFilterBadges();
    
    // 3. Render feed list
    renderFeed();
}

function renderActiveFilterBadges() {
    const { search, category, timeframe } = state.filters;
    elements.activeFiltersList.innerHTML = '';
    
    let hasFilters = false;
    
    if (search) {
        createFilterPill('Search: ' + search, () => {
            elements.searchInput.value = '';
            state.filters.search = '';
            elements.clearSearch.style.display = 'none';
            applyFiltersAndRender();
        });
        hasFilters = true;
    }
    
    if (category !== 'all') {
        createFilterPill('Category: ' + category + 's', () => {
            setCategoryFilter('all');
        });
        hasFilters = true;
    }
    
    if (timeframe !== 'all') {
        const labelMap = { '7': 'Last 7 Days', '30': 'Last 30 Days', '90': 'Last 90 Days' };
        createFilterPill(labelMap[timeframe], () => {
            state.filters.timeframe = 'all';
            elements.timeframeSelect.value = 'all';
            applyFiltersAndRender();
        });
        hasFilters = true;
    }

    elements.activeFilters.style.display = hasFilters ? 'flex' : 'none';
}

function createFilterPill(text, onRemove) {
    const pill = document.createElement('div');
    pill.className = 'filter-pill';
    pill.innerHTML = `
        <span>${text}</span>
        <button type="button" aria-label="Remove filter">
            <span class="material-symbols-outlined" style="font-size: 14px;">close</span>
        </button>
    `;
    pill.querySelector('button').addEventListener('click', onRemove);
    elements.activeFiltersList.appendChild(pill);
}

function renderFeed() {
    elements.feedContent.innerHTML = '';
    
    if (state.filteredItems.length === 0) {
        elements.feedContent.style.display = 'none';
        elements.emptyState.style.display = 'flex';
        return;
    }
    
    elements.emptyState.style.display = 'none';
    elements.feedContent.style.display = 'block';
    
    // Group filtered items by date
    const grouped = {};
    state.filteredItems.forEach(item => {
        if (!grouped[item.date]) {
            grouped[item.date] = [];
        }
        grouped[item.date].push(item);
    });
    
    // Render groups in order of sorted items
    // First retrieve unique date list maintaining sorting order
    const orderedDates = [];
    state.filteredItems.forEach(item => {
        if (!orderedDates.includes(item.date)) {
            orderedDates.push(item.date);
        }
    });
    
    orderedDates.forEach(date => {
        const dateGroup = document.createElement('div');
        dateGroup.className = 'date-group';
        
        // Date Header
        const header = document.createElement('div');
        header.className = 'date-header';
        
        // Calculate relative date if possible
        const relativeTimeStr = getRelativeDateString(grouped[date][0].timestamp);
        header.innerHTML = `
            <h3>${date}</h3>
            <span>${relativeTimeStr}</span>
        `;
        
        const cardContainer = document.createElement('div');
        cardContainer.className = 'release-card-container';
        
        // Render items for this date
        grouped[date].forEach(item => {
            const card = document.createElement('article');
            const catClass = `category-${item.normalizedCategory.toLowerCase()}`;
            card.className = `release-card ${catClass}`;
            
            const badgeIcon = getBadgeIcon(item.normalizedCategory);
            
            card.innerHTML = `
                <div class="release-card-header">
                    <div class="card-badge ${item.normalizedCategory.toLowerCase()}">
                        <span class="material-symbols-outlined icon">${badgeIcon}</span>
                        <span>${item.category}</span>
                    </div>
                    <div class="card-actions">
                        <button class="btn-icon copy-text-btn" title="Copy text description" aria-label="Copy text description">
                            <span class="material-symbols-outlined" style="font-size: 18px;">content_copy</span>
                        </button>
                        <button class="btn-icon copy-link-btn" title="Copy link to this section" aria-label="Copy link to this section">
                            <span class="material-symbols-outlined" style="font-size: 18px;">link</span>
                        </button>
                        <a href="${item.link}" target="_blank" rel="noopener" class="btn-icon" title="View official release documentation" aria-label="View official release documentation">
                            <span class="material-symbols-outlined" style="font-size: 18px;">open_in_new</span>
                        </a>
                    </div>
                </div>
                <div class="release-card-body">
                    ${item.html}
                </div>
            `;
            
            // Clipboard button attachments
            card.querySelector('.copy-text-btn').addEventListener('click', () => {
                copyToClipboard(item.text, 'Release note text copied to clipboard!');
            });
            
            card.querySelector('.copy-link-btn').addEventListener('click', () => {
                copyToClipboard(item.link, 'Documentation link copied!');
            });
            
            cardContainer.appendChild(card);
        });
        
        dateGroup.appendChild(header);
        dateGroup.appendChild(cardContainer);
        elements.feedContent.appendChild(dateGroup);
    });
}

function getBadgeIcon(normalizedCategory) {
    switch (normalizedCategory) {
        case 'Feature': return 'check_circle';
        case 'Announcement': return 'campaign';
        case 'Issue': return 'warning';
        case 'Deprecation': return 'remove_shopping_cart';
        default: return 'info';
    }
}

function getRelativeDateString(timestampStr) {
    if (!timestampStr) return '';
    try {
        const itemDate = new Date(timestampStr);
        const today = new Date();
        
        // Reset hours for accurate day boundary differences
        const d1 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const d2 = new Date(itemDate.getFullYear(), itemDate.getMonth(), itemDate.getDate());
        
        const diffMs = d1 - d2;
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        
        if (diffDays === 0) return 'Today';
        if (diffDays === 1) return 'Yesterday';
        if (diffDays < 7) return `${diffDays} days ago`;
        if (diffDays < 30) {
            const weeks = Math.floor(diffDays / 7);
            return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
        }
        const months = Math.floor(diffDays / 30);
        return `${months} ${months === 1 ? 'month' : 'months'} ago`;
    } catch (e) {
        return '';
    }
}

// --- Copy and Alert Toasts ---
function copyToClipboard(text, successMessage) {
    navigator.clipboard.writeText(text).then(() => {
        showToast(successMessage, 'success');
    }).catch(err => {
        console.error('Clipboard copy failed: ', err);
        // Fallback for non-secure HTTP contexts or errors
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed'; // Prevent scrolling
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            showToast(successMessage, 'success');
        } catch (e) {
            showToast('Failed to copy to clipboard', 'error');
        }
        document.body.removeChild(textarea);
    });
}

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = 'info';
    if (type === 'success') icon = 'check_circle';
    else if (type === 'error') icon = 'error';
    else if (type === 'warning') icon = 'warning';
    
    toast.innerHTML = `
        <span class="material-symbols-outlined icon">${icon}</span>
        <span>${message}</span>
    `;
    
    elements.toastContainer.appendChild(toast);
    
    // Trigger transition
    setTimeout(() => toast.classList.add('show'), 10);
    
    // Auto-remove toast
    setTimeout(() => {
        toast.classList.remove('show');
        // Wait for slide transition to finish before removal
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Export CSV logic
function exportToCSV() {
    if (state.filteredItems.length === 0) {
        showToast('No items to export', 'warning');
        return;
    }
    
    const headers = ['Date', 'Category', 'Direct Link', 'Description'];
    
    const rows = state.filteredItems.map(item => {
        // Clean HTML tags to generate plain text description
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = item.html;
        
        // Clean up text double lines and extra spaces
        const rawText = tempDiv.textContent || tempDiv.innerText || '';
        const cleanText = rawText.replace(/\s+/g, ' ').trim();
        
        return [
            item.date,
            item.category,
            item.link,
            cleanText
        ];
    });
    
    // Format cells to comply with CSV specification (escaped quotes and commas)
    const csvContent = [headers, ...rows].map(row => 
        row.map(value => {
            const escaped = String(value).replace(/"/g, '""');
            if (escaped.includes(',') || escaped.includes('\n') || escaped.includes('"')) {
                return `"${escaped}"`;
            }
            return escaped;
        }).join(',')
    ).join('\n');
    
    // Trigger file download in browser
    try {
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `bigquery_release_notes_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast('CSV export successful!', 'success');
    } catch (err) {
        console.error('CSV download failed:', err);
        showToast('Export failed', 'error');
    }
}
