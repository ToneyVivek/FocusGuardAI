/**
 * Media Detection Content Script
 * Detects active media playback in the active tab to prevent false idle detection
 */

console.log('[MEDIA DETECTION] Content script loaded');

class MediaDetector {
  private mediaElements: Set<HTMLMediaElement> = new Set();
  private checkInterval: number | null = null;
  private lastReportedState: boolean = false;

  /**
   * Check if media element is actively playing
   */
  private isMediaPlaying(media: HTMLMediaElement): boolean {
    return !media.paused && 
           !media.ended && 
           media.readyState > 2 && 
           media.currentTime > 0;
  }

  /**
   * Check if any media is actually progressing (not just buffering)
   */
  private hasProgressingMedia(): boolean {
    for (const media of this.mediaElements) {
      if (this.isMediaPlaying(media)) {
        // Check if currentTime is actually progressing
        const currentTime = media.currentTime;
        const lastUpdateTime = (media as any).__lastUpdateTime || currentTime;
        
        // Update stored time
        (media as any).__lastUpdateTime = currentTime;
        
        // If time is progressing (at least 0.1 seconds difference in last check)
        if (Math.abs(currentTime - lastUpdateTime) > 0.1) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Report media state to background service worker
   */
  private reportMediaState(isPlaying: boolean): void {
    if (this.lastReportedState !== isPlaying) {
      this.lastReportedState = isPlaying;
      console.log('[MEDIA DETECTION] Reporting state:', isPlaying ? 'PLAYING' : 'STOPPED');
      
      chrome.runtime.sendMessage({
        type: 'MEDIA_ACTIVITY',
        isPlaying,
        timestamp: Date.now(),
      }).catch(error => {
        console.error('[MEDIA DETECTION] Failed to send message:', error);
      });
    }
  }

  /**
   * Handle check media state message from background
   */
  private handleCheckMediaState(): boolean {
    const isPlaying = this.hasProgressingMedia();
    console.log('[MEDIA DETECTION] Check media state:', isPlaying ? 'PLAYING' : 'STOPPED');
    return isPlaying;
  }

  /**
   * Periodic check for media progression
   */
  private startPeriodicCheck(): void {
    if (this.checkInterval !== null) {
      return;
    }

    this.checkInterval = window.setInterval(() => {
      const isPlaying = this.hasProgressingMedia();
      this.reportMediaState(isPlaying);
    }, 1000); // Check every second
  }

  /**
   * Stop periodic check
   */
  private stopPeriodicCheck(): void {
    if (this.checkInterval !== null) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }

  /**
   * Handle media event
   */
  private handleMediaEvent(event: Event): void {
    if (event.type === 'play' || event.type === 'playing') {
      console.log('[MEDIA DETECTION] Media started playing');
      this.reportMediaState(true);
    } else if (event.type === 'pause' || event.type === 'ended') {
      console.log('[MEDIA DETECTION] Media paused or ended');
      this.reportMediaState(false);
    } else if (event.type === 'waiting' || event.type === 'stalled') {
      console.log('[MEDIA DETECTION] Media buffering/stalled');
      // Don't report as playing if buffering
      this.reportMediaState(false);
    }
  }

  /**
   * Attach listeners to a media element
   */
  private attachMediaListeners(media: HTMLMediaElement): void {
    const events = ['play', 'playing', 'pause', 'ended', 'waiting', 'stalled'];
    
    events.forEach(eventType => {
      media.addEventListener(eventType, this.handleMediaEvent);
    });

    // Initialize stored time for progression check
    (media as any).__lastUpdateTime = media.currentTime;
  }

  /**
   * Detach listeners from a media element
   */
  private detachMediaListeners(media: HTMLMediaElement): void {
    const events = ['play', 'playing', 'pause', 'ended', 'waiting', 'stalled'];
    
    events.forEach(eventType => {
      media.removeEventListener(eventType, this.handleMediaEvent);
    });

    delete (media as any).__lastUpdateTime;
  }

  /**
   * Scan document for media elements
   */
  private scanForMedia(): void {
    const mediaElements = document.querySelectorAll('video, audio');
    
    mediaElements.forEach(element => {
      // Type guard to ensure we only process HTMLMediaElement
      if (element instanceof HTMLMediaElement && !this.mediaElements.has(element)) {
        console.log('[MEDIA DETECTION] Found new media element');
        this.attachMediaListeners(element);
        this.mediaElements.add(element);
        
        // Check initial state
        if (this.isMediaPlaying(element)) {
          this.reportMediaState(true);
        }
      }
    });
  }

  /**
   * Observe DOM for new media elements
   */
  private observeDOM(): void {
    const observer = new MutationObserver(() => {
      this.scanForMedia();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  /**
   * Initialize media detection
   */
  public initialize(): void {
    console.log('[MEDIA DETECTION] Initializing');
    
    // Scan for existing media
    this.scanForMedia();
    
    // Observe for new media
    this.observeDOM();
    
    // Start periodic progression check
    this.startPeriodicCheck();
  }

  /**
   * Cleanup
   */
  public destroy(): void {
    console.log('[MEDIA DETECTION] Destroying');
    
    this.stopPeriodicCheck();
    
    this.mediaElements.forEach(media => {
      this.detachMediaListeners(media);
    });
    
    this.mediaElements.clear();
    
    // Report stopped state
    this.reportMediaState(false);
  }
}

// Initialize media detector
const mediaDetector = new MediaDetector();
mediaDetector.initialize();

// Handle messages from background service worker
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'CHECK_MEDIA_STATE') {
    const isPlaying = mediaDetector['handleCheckMediaState']();
    sendResponse({ isPlaying });
  }
  return true; // Async response
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  mediaDetector.destroy();
});
