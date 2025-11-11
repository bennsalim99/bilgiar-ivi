// YouTube Channel Info
const CHANNEL_HANDLE = 'bilgiarşivi-i4s'; // Channel handle without @
const CHANNEL_URL = 'https://www.youtube.com/@bilgiar%C5%9Fivi-i4s';
const CHANNEL_ID = ''; // Will be fetched automatically if using API
const YOUTUBE_API_KEY = ''; // YouTube Data API v3 key (optional - RSS feed will be used as fallback)

// Auto refresh interval (1 hour = 3600000 milliseconds)
const REFRESH_INTERVAL = 3600000; // 1 saat

// DOM Elements
const subscriberCountEl = document.getElementById('subscriber-count');
const latestVideosEl = document.getElementById('latest-videos');
const refreshNotification = document.getElementById('refresh-notification');

// Format number with Turkish locale
function formatNumber(num) {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
}

// Animate number counting up
function animateNumber(element, targetNumber) {
    const duration = 2000; // 2 seconds
    const startNumber = 0;
    const startTime = performance.now();
    
    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Easing function for smooth animation
        const easeOutQuart = 1 - Math.pow(1 - progress, 4);
        const currentNumber = Math.floor(startNumber + (targetNumber - startNumber) * easeOutQuart);
        
        element.textContent = formatNumber(currentNumber);
        
        if (progress < 1) {
            requestAnimationFrame(update);
        } else {
            element.textContent = formatNumber(targetNumber);
        }
    }
    
    requestAnimationFrame(update);
}

// Show refresh notification
function showRefreshNotification() {
    refreshNotification.classList.add('show');
    setTimeout(() => {
        refreshNotification.classList.remove('show');
    }, 3000);
}

// Fetch YouTube channel statistics
async function fetchChannelStats() {
    try {
        // Method 1: Using YouTube Data API v3 (requires API key)
        if (YOUTUBE_API_KEY && YOUTUBE_API_KEY.trim() !== '') {
            // First, get channel ID from handle if we don't have it
            let channelId = CHANNEL_ID;
            if (!channelId || channelId.trim() === '') {
                const channelResponse = await fetch(
                    `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(CHANNEL_HANDLE)}&type=channel&key=${YOUTUBE_API_KEY}&maxResults=1`
                );
                if (channelResponse.ok) {
                    const channelData = await channelResponse.json();
                    if (channelData.items && channelData.items.length > 0) {
                        channelId = channelData.items[0].snippet.channelId;
                    }
                }
            }
            
            if (channelId) {
                const response = await fetch(
                    `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${channelId}&key=${YOUTUBE_API_KEY}`
                );
                
                if (response.ok) {
                    const data = await response.json();
                    if (data.items && data.items.length > 0) {
                        const stats = data.items[0].statistics;
                        animateNumber(subscriberCountEl, parseInt(stats.subscriberCount));
                        return;
                    }
                }
            }
        }
        
        // Method 2: Try to fetch from RSS feed (limited info, no API key needed)
        try {
            const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_HANDLE}`;
            // Note: RSS feed doesn't provide subscriber count directly
            // We'll show a message to visit the channel
            subscriberCountEl.innerHTML = '<a href="' + CHANNEL_URL + '" target="_blank" style="color: inherit; text-decoration: none; font-size: 1.2rem;">Kanalı Ziyaret Et</a>';
        } catch (rssError) {
            // Method 3: Fallback - Show channel link
            subscriberCountEl.innerHTML = '<a href="' + CHANNEL_URL + '" target="_blank" style="color: inherit; text-decoration: none; font-size: 1.2rem;">Kanalı Ziyaret Et</a>';
        }
        
    } catch (error) {
        console.error('Error fetching channel stats:', error);
        subscriberCountEl.innerHTML = '<a href="' + CHANNEL_URL + '" target="_blank" style="color: inherit; text-decoration: none; font-size: 1.2rem;">Kanalı Ziyaret Et</a>';
    }
}

// Fetch latest videos
async function fetchLatestVideos() {
    try {
        // Method 1: Using YouTube Data API v3
        if (YOUTUBE_API_KEY && YOUTUBE_API_KEY.trim() !== '') {
            // Get channel ID first if we don't have it
            let channelId = CHANNEL_ID;
            if (!channelId || channelId.trim() === '') {
                const channelResponse = await fetch(
                    `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(CHANNEL_HANDLE)}&type=channel&key=${YOUTUBE_API_KEY}&maxResults=1`
                );
                if (channelResponse.ok) {
                    const channelData = await channelResponse.json();
                    if (channelData.items && channelData.items.length > 0) {
                        channelId = channelData.items[0].snippet.channelId;
                    }
                }
            }
            
            if (channelId) {
                const response = await fetch(
                    `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channelId}&maxResults=6&order=date&type=video&key=${YOUTUBE_API_KEY}`
                );
                
                if (response.ok) {
                    const data = await response.json();
                    if (data.items && data.items.length > 0) {
                        displayVideos(data.items);
                        return;
                    }
                }
            }
        }
        
        // Method 2: Try RSS feed (no API key needed)
        try {
            // Try with channel handle first
            const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_HANDLE}`;
            const response = await fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`);
            
            if (response.ok) {
                const data = await response.json();
                if (data.items && data.items.length > 0) {
                    displayVideosFromRSS(data.items);
                    return;
                }
            }
            
            // Try alternative RSS format with user handle
            const altRssUrl = `https://www.youtube.com/@${CHANNEL_HANDLE}/videos`;
            // Note: Direct RSS might not work, so we'll use placeholder
        } catch (rssError) {
            console.log('RSS feed not available, using placeholders');
        }
        
        // Fallback: Show placeholder videos
        displayPlaceholderVideos();
        
    } catch (error) {
        console.error('Error fetching videos:', error);
        displayPlaceholderVideos();
    }
}

// Display videos from RSS feed
function displayVideosFromRSS(items) {
    latestVideosEl.innerHTML = items.slice(0, 6).map(item => {
        // Extract video ID from link
        const videoId = item.link.split('v=')[1]?.split('&')[0] || '';
        const thumbnail = item.thumbnail || 'https://via.placeholder.com/640x360';
        
        return `
            <div class="video-card" onclick="window.open('${item.link}', '_blank')">
                <div class="video-thumbnail">
                    <img src="${thumbnail}" alt="${item.title}">
                </div>
                <div class="video-info">
                    <h3>${item.title}</h3>
                    <p>${new Date(item.pubDate).toLocaleDateString('tr-TR')}</p>
                </div>
            </div>
        `;
    }).join('');
}

// Display videos
function displayVideos(videos) {
    if (!videos || videos.length === 0) {
        displayPlaceholderVideos();
        return;
    }
    
    latestVideosEl.innerHTML = videos.map(video => `
        <div class="video-card" onclick="window.open('https://www.youtube.com/watch?v=${video.id.videoId}', '_blank')">
            <div class="video-thumbnail">
                <img src="${video.snippet.thumbnails.high.url}" alt="${video.snippet.title}">
            </div>
            <div class="video-info">
                <h3>${video.snippet.title}</h3>
                <p>${new Date(video.snippet.publishedAt).toLocaleDateString('tr-TR')}</p>
            </div>
        </div>
    `).join('');
}

// Display placeholder videos
function displayPlaceholderVideos() {
    latestVideosEl.innerHTML = `
        <div class="video-card" onclick="window.open('${CHANNEL_URL}', '_blank')">
            <div class="video-thumbnail">
                <div style="display: flex; align-items: center; justify-content: center; height: 100%; background: var(--gradient-1);">
                    <i class="fab fa-youtube" style="font-size: 4rem; color: white;"></i>
                </div>
            </div>
            <div class="video-info">
                <h3>Kanalımızı Ziyaret Edin</h3>
                <p>En güncel videolar için YouTube kanalımıza göz atın</p>
            </div>
        </div>
        <div class="video-card" onclick="window.open('${CHANNEL_URL}', '_blank')">
            <div class="video-thumbnail">
                <div style="display: flex; align-items: center; justify-content: center; height: 100%; background: var(--gradient-2);">
                    <i class="fas fa-brain" style="font-size: 4rem; color: white;"></i>
                </div>
            </div>
            <div class="video-info">
                <h3>Yapay Zeka İçerikleri</h3>
                <p>En güncel yapay zeka araçları ve hileler</p>
            </div>
        </div>
        <div class="video-card" onclick="window.open('${CHANNEL_URL}', '_blank')">
            <div class="video-thumbnail">
                <div style="display: flex; align-items: center; justify-content: center; height: 100%; background: var(--gradient-3);">
                    <i class="fas fa-code" style="font-size: 4rem; color: white;"></i>
                </div>
            </div>
            <div class="video-info">
                <h3>Hileler & İpuçları</h3>
                <p>Pratik çözümler ve ipuçları</p>
            </div>
        </div>
    `;
}

// Smooth scroll for anchor links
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

// Scroll animations
const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'translateY(0)';
        }
    });
}, observerOptions);

// Observe all feature cards and video cards
document.addEventListener('DOMContentLoaded', () => {
    const animatedElements = document.querySelectorAll('.feature-card, .video-card, .contact-card');
    animatedElements.forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(30px)';
        el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(el);
    });
});


// Performance optimization: Throttle scroll events
function throttle(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Optimize scroll handlers
const optimizedScrollHandler = throttle(() => {
    const currentScroll = window.pageYOffset;
    const navbar = document.querySelector('.navbar');
    
    if (currentScroll > 100) {
        navbar.style.background = 'rgba(10, 10, 15, 0.95)';
        navbar.style.boxShadow = '0 5px 20px rgba(0, 0, 0, 0.3)';
    } else {
        navbar.style.background = 'rgba(10, 10, 15, 0.8)';
        navbar.style.boxShadow = 'none';
    }
    
    // Parallax effect for hero section
    const hero = document.querySelector('.hero');
    if (hero && currentScroll < 500) {
        hero.style.transform = `translateY(${currentScroll * 0.5}px)`;
        hero.style.opacity = 1 - (currentScroll / 500);
    }
}, 10);

window.addEventListener('scroll', optimizedScrollHandler);

// Auto refresh function
function autoRefresh() {
    showRefreshNotification();
    fetchChannelStats();
    fetchLatestVideos();
}

// Initialize
async function init() {
    // Fetch initial data
    await fetchChannelStats();
    await fetchLatestVideos();
    
    // Set up auto refresh every hour
    setInterval(autoRefresh, REFRESH_INTERVAL);
    
    // Show notification when page loads
    setTimeout(() => {
        console.log('Sayfa yüklendi. Her 1 saatte otomatik yenilenecek.');
    }, 1000);
}

// Run on page load
document.addEventListener('DOMContentLoaded', init);

// Also refresh when page becomes visible (if user comes back to tab)
document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
        // Check if it's been more than 1 hour since last refresh
        const lastRefresh = localStorage.getItem('lastRefresh');
        const now = Date.now();
        if (!lastRefresh || (now - parseInt(lastRefresh)) >= REFRESH_INTERVAL) {
            autoRefresh();
            localStorage.setItem('lastRefresh', now.toString());
        }
    }
});

// Store last refresh time
localStorage.setItem('lastRefresh', Date.now().toString());

