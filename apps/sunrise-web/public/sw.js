// Service Worker for Sunrise / Sunset PWA Push Notifications
// One app serves both brands; the brand is derived from the host this worker
// was registered on (sunset-2025.com registers on the Sunset host).
const IS_SUNSET_SCOPE = (() => {
  try {
    return new URL(self.registration.scope).hostname.includes('sunset');
  } catch (e) {
    return false;
  }
})();
const BRAND_NAME = IS_SUNSET_SCOPE ? 'Sunset' : 'Sunrise';
const BRAND_ICON = IS_SUNSET_SCOPE ? '/favicon-sunset.svg' : '/favicon.svg';

self.addEventListener('push', function(event) {
  console.log('Push event received:', event);

  if (event.data) {
    const data = event.data.json();
    console.log('Push data:', data);

    const options = {
      body: data.message || '',
      icon: data.icon || BRAND_ICON,
      badge: data.badge || BRAND_ICON,
      vibrate: [200, 100, 200],
      // Keep top-level type/url available to notificationclick handlers.
      data: {
        ...(data.data || {}),
        type: (data.data && data.data.type) || data.type,
        url: (data.data && data.data.url) || data.url,
        priority: data.priority,
      },
      actions: data.actions || [],
      requireInteraction: data.priority === 'high' || data.priority === 'urgent',
      tag: data.tag || (IS_SUNSET_SCOPE ? 'sunset-notification' : 'sunrise-notification'),
      renotify: true
    };

    // Special handling for SOS alerts
    if (data.type === 'sos_alert') {
      // Enhanced emergency notification options
      options.body = `🚨 URGENT SOS ALERT: ${data.user_name} needs IMMEDIATE assistance!`;
      options.vibrate = [1000, 500, 1000, 500, 1000, 500, 1000, 500, 1000, 500, 1000]; // Extended urgent vibration pattern
      options.requireInteraction = true;
      options.tag = `sos-alert-${Date.now()}`;
      options.silent = false; // Force sound for SOS
      options.renotify = true; // Allow renotifying
      options.actions = [
        {
          action: 'view',
          title: '🚨 VIEW EMERGENCY'
        },
        {
          action: 'acknowledge',
          title: '✓ I\'M RESPONDING'
        },
        {
          action: 'call',
          title: '📞 CALL NOW'
        }
      ];
      
      // Play emergency sounds for SOS alerts
      try {
        // Import and use emergency sound generator
        importScripts('/emergency-sound.js');
        
        // Create emergency sound generator instance
        const soundGenerator = new EmergencySoundGenerator();
        
        // Play SOS pattern immediately
        soundGenerator.generateSOSPattern();
        
        // Play escalating pattern after 5 seconds
        setTimeout(() => {
          soundGenerator.generateEscalatingPattern();
        }, 5000);
        
        // Play critical pattern after 15 seconds
        setTimeout(() => {
          soundGenerator.generateCriticalPattern();
        }, 15000);
        
      } catch (e) {
        console.log('Emergency sound generation failed:', e);
        
        // Fallback to basic audio
        try {
          const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIG2m98OScTgwOUarm7blmGgU7k9n1unEiBC13yO+eizEIHWq+8+OWT');
          audio.volume = 1.0;
          audio.play().catch(e => console.log('Fallback audio play failed:', e));
        } catch (fallbackError) {
          console.log('Fallback audio creation failed:', fallbackError);
        }
      }
      
      // Show multiple SOS notifications with escalating urgency
      event.waitUntil(
        Promise.all([
          // Immediate notification
          self.registration.showNotification(data.title || '🚨 URGENT SOS ALERT', options),
          
          // First reminder after 10 seconds
          new Promise(resolve => setTimeout(resolve, 10000)).then(() => {
            return self.registration.showNotification(
              '🚨 SOS ALERT - 10s Reminder',
              {
                ...options,
                body: `🚨 ${data.user_name} still needs assistance! Please respond immediately!`,
                tag: `sos-reminder-10s-${Date.now()}`,
                vibrate: [2000, 1000, 2000, 1000, 2000] // More intense vibration
              }
            );
          }),
          
          // Second reminder after 30 seconds
          new Promise(resolve => setTimeout(resolve, 30000)).then(() => {
            return self.registration.showNotification(
              '🚨 SOS ALERT - 30s URGENT',
              {
                ...options,
                body: `🚨 CRITICAL: ${data.user_name} needs IMMEDIATE help! This is your final alert!`,
                tag: `sos-reminder-30s-${Date.now()}`,
                vibrate: [3000, 500, 3000, 500, 3000, 500, 3000] // Most intense vibration
              }
            );
          }),
          
          // Final escalation after 60 seconds
          new Promise(resolve => setTimeout(resolve, 60000)).then(() => {
            return self.registration.showNotification(
              '🚨 SOS ALERT - FINAL ESCALATION',
              {
                ...options,
                body: `🚨 EMERGENCY: ${data.user_name} has been waiting for 1 minute! IMMEDIATE ACTION REQUIRED!`,
                tag: `sos-escalation-60s-${Date.now()}`,
                vibrate: [5000, 1000, 5000, 1000, 5000, 1000, 5000, 1000, 5000] // Maximum intensity
              }
            );
          })
        ])
      );
    } else {
      // Regular notifications
      event.waitUntil(
        self.registration.showNotification(data.title || `${BRAND_NAME} Notification`, options)
      );
    }
  }
});

self.addEventListener('message', function(event) {
  const data = event.data || {};
  if (data.type === 'schedule-check-in-reminder') {
    event.waitUntil(scheduleCheckInReminder(data));
  } else if (data.type === 'cancel-check-in-reminder') {
    event.waitUntil(cancelCheckInReminder());
  }
});

async function cancelCheckInReminder() {
  try {
    const existing = await self.registration.getNotifications({ tag: 'daily-check-in' });
    existing.forEach((n) => n.close());
  } catch (e) {
    console.log('cancel-check-in-reminder:', e);
  }
}

async function scheduleCheckInReminder(data) {
  await cancelCheckInReminder();
  const when = typeof data.when === 'number' ? data.when : Date.now() + 60_000;
  const title = data.title || `${BRAND_NAME} daily check-in`;
  const body =
    data.body || 'Your free tokens are waiting. Check in now to keep your streak.';
  const options = {
    body,
    icon: BRAND_ICON,
    badge: BRAND_ICON,
    tag: 'daily-check-in',
    renotify: true,
    data: { type: 'daily_check_in', url: '/dashboard/check-in' },
  };

  try {
    if (typeof TimestampTrigger !== 'undefined') {
      options.showTrigger = new TimestampTrigger(when);
    }
  } catch (e) {
    console.log('TimestampTrigger unavailable in SW:', e);
  }

  // If triggers unsupported, skip scheduling here — client handles open-tab fallback
  if (!options.showTrigger) {
    console.log('Check-in reminder: no TimestampTrigger; client fallback will handle timing');
    return;
  }

  try {
    await self.registration.showNotification(title, options);
  } catch (e) {
    console.error('Failed to schedule check-in reminder:', e);
  }
}

self.addEventListener('notificationclick', function(event) {
  console.log('Notification clicked:', event);
  
  event.notification.close();
  
  if (event.action === 'view' || !event.action) {
    // Open the app or specific page based on notification type
    const data = event.notification.data;
    
    if (data && data.type === 'sos_alert') {
      // For SOS alerts, open the SOS page directly
      event.waitUntil(
        clients.openWindow('/dashboard/sos')
      );
    } else if (data && (data.type === 'daily_check_in' || event.notification.tag === 'daily-check-in')) {
      event.waitUntil(
        clients.openWindow(data.url || '/dashboard/check-in')
      );
    } else {
      const targetUrl = (data && data.url) || '/dashboard/notifications'
      event.waitUntil(
        clients.openWindow(targetUrl)
      );
    }
  } else if (event.action === 'acknowledge') {
    // Handle acknowledge action for SOS alerts
    const data = event.notification.data;
    
    if (data && data.type === 'sos_alert') {
      // Send acknowledgment to the server
      event.waitUntil(
        fetch('/api/sos/acknowledge', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sos_alert_id: data.sos_alert_id,
            acknowledged_at: new Date().toISOString()
          })
        }).then(response => {
          if (response.ok) {
            console.log('SOS alert acknowledged successfully');
            // Show confirmation notification
            return self.registration.showNotification(
              '✓ SOS Alert Acknowledged',
              {
                body: `You have acknowledged the SOS alert from ${data.user_name}`,
                icon: BRAND_ICON,
                badge: BRAND_ICON,
                tag: 'sos-acknowledged',
                silent: true
              }
            );
          } else {
            console.error('Failed to acknowledge SOS alert');
          }
        }).catch(error => {
          console.error('Error acknowledging SOS alert:', error);
        })
      );
    }
  } else if (event.action === 'call') {
    // Handle call action for SOS alerts
    const data = event.notification.data;
    
    if (data && data.type === 'sos_alert' && data.user_phone) {
      // Open phone dialer with the emergency contact's number
      event.waitUntil(
        clients.openWindow(`tel:${data.user_phone}`)
      );
    }
  }
});

self.addEventListener('notificationclose', function(event) {
  console.log('Notification closed:', event);
});

// Handle background sync for offline functionality
self.addEventListener('sync', function(event) {
  console.log('Background sync:', event);
  
  if (event.tag === 'sos-sync') {
    event.waitUntil(handleSosSync());
  }
});

async function handleSosSync() {
  // Handle offline SOS alerts when connection is restored
  console.log('Handling SOS sync...');
}

// Install event - cache important resources
self.addEventListener('install', function(event) {
  console.log('Service Worker installing...');
  event.waitUntil(
    caches.open('sunrise-v1').then(function(cache) {
      // Only cache files that exist
      return cache.addAll([
        '/',
        '/dashboard',
        '/dashboard/sos',
        '/dashboard/notifications'
        // Removed icon files that don't exist
      ]).catch(function(error) {
        console.log('Cache addAll failed:', error);
        // Continue installation even if caching fails
        return Promise.resolve();
      });
    })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', function(event) {
  console.log('Service Worker activating...');
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.map(function(cacheName) {
          if (cacheName !== 'sunrise-v1') {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});
