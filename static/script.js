class SmartHomeController {
    constructor() {
        this.devices = {};
        this.isSharedView = window.shareId !== undefined;
        this.shareId = window.shareId;
        
        this.init();
    }

    init() {
        this.initializeFeatherIcons();
        this.loadDeviceStates();
        this.setupEventListeners();
        this.startPeriodicUpdates();
    }

    initializeFeatherIcons() {
        // Initialize Feather icons
        if (typeof feather !== 'undefined') {
            feather.replace();
        }
    }

    async loadDeviceStates() {
        try {
            const endpoint = this.isSharedView 
                ? `/api/shared/${this.shareId}/devices`
                : '/api/devices';
                
            const response = await fetch(endpoint);
            if (response.ok) {
                this.devices = await response.json();
                this.updateUI();
            }
        } catch (error) {
            console.error('Failed to load device states:', error);
            this.showToast('Failed to load device states', 'error');
        }
    }

    setupEventListeners() {
        // Device control buttons
        document.querySelectorAll('.light-switch').forEach(button => {
            button.addEventListener('click', (e) => {
                e.preventDefault();
                const deviceId = button.dataset.device;
                this.toggleDevice(deviceId);
            });

            // Add touch feedback
            button.addEventListener('touchstart', () => {
                button.style.transform = 'scale(0.95)';
            });

            button.addEventListener('touchend', () => {
                button.style.transform = 'scale(1)';
            });
        });

        // Share functionality (only in main view)
        if (!this.isSharedView) {
            const shareBtn = document.getElementById('shareBtn');
            const shareModal = document.getElementById('shareModal');
            const closeModal = document.getElementById('closeModal');
            const copyBtn = document.getElementById('copyBtn');

            if (shareBtn) {
                shareBtn.addEventListener('click', () => this.openShareModal());
            }

            if (closeModal) {
                closeModal.addEventListener('click', () => this.closeShareModal());
            }

            if (copyBtn) {
                copyBtn.addEventListener('click', () => this.copyShareLink());
            }

            // Close modal on background click
            if (shareModal) {
                shareModal.addEventListener('click', (e) => {
                    if (e.target === shareModal) {
                        this.closeShareModal();
                    }
                });
            }
        }

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !this.isSharedView) {
                this.closeShareModal();
            }
        });
    }

    async toggleDevice(deviceId) {
        try {
            // Optimistic UI update
            const currentState = this.devices[deviceId] || false;
            this.devices[deviceId] = !currentState;
            this.updateDeviceUI(deviceId);

            // Add haptic feedback if available
            if ('vibrate' in navigator) {
                navigator.vibrate(50);
            }

            const endpoint = this.isSharedView 
                ? `/api/shared/${this.shareId}/devices/${deviceId}`
                : `/api/devices/${deviceId}`;

            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const result = await response.json();
                this.devices[deviceId] = result.state;
                this.updateDeviceUI(deviceId);
                
                const statusText = result.state ? 'ON' : 'OFF';
                this.showToast(`${this.formatDeviceName(deviceId)} turned ${statusText}`);
            } else {
                // Revert optimistic update on failure
                this.devices[deviceId] = currentState;
                this.updateDeviceUI(deviceId);
                throw new Error('Failed to toggle device');
            }
        } catch (error) {
            console.error('Error toggling device:', error);
            this.showToast('Failed to control device', 'error');
        }
    }

    updateUI() {
        Object.keys(this.devices).forEach(deviceId => {
            this.updateDeviceUI(deviceId);
        });
        this.updateActiveCount();
    }

    updateDeviceUI(deviceId) {
        const deviceCard = document.querySelector(`[data-device="${deviceId}"]`);
        if (!deviceCard) return;

        const isActive = this.devices[deviceId];
        const statusText = deviceCard.querySelector('.status-text');

        if (isActive) {
            deviceCard.classList.add('active');
            if (statusText) statusText.textContent = 'ON';
        } else {
            deviceCard.classList.remove('active');
            if (statusText) statusText.textContent = 'OFF';
        }

        // Add animation effect
        deviceCard.style.transform = 'scale(1.02)';
        setTimeout(() => {
            deviceCard.style.transform = '';
        }, 150);
    }

    updateActiveCount() {
        const activeCount = Object.values(this.devices).filter(state => state).length;
        const countElement = document.getElementById('activeCount');
        if (countElement) {
            countElement.textContent = activeCount;
        }
    }

    formatDeviceName(deviceId) {
        return deviceId.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    }

    async openShareModal() {
        try {
            const modal = document.getElementById('shareModal');
            const shareLink = document.getElementById('shareLink');
            
            if (!modal || !shareLink) return;

            modal.classList.add('active');
            shareLink.value = 'Generating link...';

            const response = await fetch('/api/share', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const result = await response.json();
                shareLink.value = result.share_url;
            } else {
                throw new Error('Failed to generate share link');
            }
        } catch (error) {
            console.error('Error creating share link:', error);
            this.showToast('Failed to create share link', 'error');
            this.closeShareModal();
        }
    }

    closeShareModal() {
        const modal = document.getElementById('shareModal');
        if (modal) {
            modal.classList.remove('active');
        }
    }

    async copyShareLink() {
        try {
            const shareLink = document.getElementById('shareLink');
            if (!shareLink || !shareLink.value || shareLink.value === 'Generating link...') return;

            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(shareLink.value);
            } else {
                // Fallback for non-secure contexts
                shareLink.select();
                document.execCommand('copy');
            }

            this.showToast('Link copied to clipboard!');
            
            // Add haptic feedback
            if ('vibrate' in navigator) {
                navigator.vibrate([50, 50, 50]);
            }
        } catch (error) {
            console.error('Error copying to clipboard:', error);
            this.showToast('Failed to copy link', 'error');
        }
    }

    showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        if (!toast) return;

        const span = toast.querySelector('span');
        if (span) span.textContent = message;

        // Update toast appearance based on type
        if (type === 'error') {
            toast.style.background = 'linear-gradient(135deg, var(--accent-red), #cc0033)';
        } else {
            toast.style.background = 'linear-gradient(135deg, var(--accent-green), #00cc66)';
        }

        toast.classList.add('show');
        
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    startPeriodicUpdates() {
        // Refresh device states every 30 seconds to stay in sync
        setInterval(() => {
            this.loadDeviceStates();
        }, 30000);
    }

    // Public methods for external access
    getDeviceState(deviceId) {
        return this.devices[deviceId] || false;
    }

    getAllDevices() {
        return { ...this.devices };
    }
}

// Initialize the app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.smartHome = new SmartHomeController();
});

// Handle page visibility changes to refresh when app becomes visible
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && window.smartHome) {
        window.smartHome.loadDeviceStates();
    }
});

// Handle online/offline events
window.addEventListener('online', () => {
    if (window.smartHome) {
        window.smartHome.loadDeviceStates();
        window.smartHome.showToast('Connection restored');
    }
});

window.addEventListener('offline', () => {
    if (window.smartHome) {
        window.smartHome.showToast('Connection lost - working offline', 'error');
    }
});

// Service Worker Registration for PWA functionality
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/static/sw.js')
            .then(registration => {
                console.log('SW registered: ', registration);
            })
            .catch(registrationError => {
                console.log('SW registration failed: ', registrationError);
            });
    });
}

// Handle install prompt for PWA
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
    deferredPrompt = e;
    // Could show an install button here
});

// Handle successful installation
window.addEventListener('appinstalled', () => {
    console.log('PWA was installed');
    deferredPrompt = null;
});

// Prevent context menu on long press (for better mobile experience)
document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
});

// Handle touch gestures for better mobile experience
let touchStartY = 0;
let touchStartX = 0;

document.addEventListener('touchstart', (e) => {
    touchStartY = e.touches[0].clientY;
    touchStartX = e.touches[0].clientX;
});

document.addEventListener('touchmove', (e) => {
    // Prevent pull-to-refresh on mobile
    if (e.touches[0].clientY > touchStartY && window.scrollY === 0) {
        e.preventDefault();
    }
});

// Optimize for mobile viewport
const setViewportHeight = () => {
    const vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty('--vh', `${vh}px`);
};

window.addEventListener('resize', setViewportHeight);
setViewportHeight();

// Handle device orientation changes
window.addEventListener('orientationchange', () => {
    setTimeout(setViewportHeight, 100);
});
