/**
 * Enhanced Template Caching System
 * Provides in-memory caching with TTL, invalidation strategies, and fallback mechanisms
 */
class TemplateCache {
  constructor(options = {}) {
    this.cache = new Map();
    this.ttl = options.ttl || 300000; // 5 minutes default
    this.maxSize = options.maxSize || 1000; // Maximum cache entries
    this.hitCount = 0;
    this.missCount = 0;
    this.evictionCount = 0;
    
    // Start cleanup interval
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, options.cleanupInterval || 60000); // Cleanup every minute
  }

  /**
   * Get item from cache
   * @param {string} key - Cache key
   * @returns {any|null} Cached value or null if not found/expired
   */
  get(key) {
    const item = this.cache.get(key);
    
    if (!item) {
      this.missCount++;
      return null;
    }

    // Check if expired
    if (Date.now() > item.expiresAt) {
      this.cache.delete(key);
      this.missCount++;
      return null;
    }

    // Update access time for LRU
    item.lastAccessed = Date.now();
    this.hitCount++;
    return item.data;
  }

  /**
   * Set item in cache
   * @param {string} key - Cache key
   * @param {any} data - Data to cache
   * @param {number} customTTL - Optional custom TTL in milliseconds
   */
  set(key, data, customTTL = null) {
    const ttl = customTTL || this.ttl;
    const now = Date.now();
    
    // Check if we need to evict items
    if (this.cache.size >= this.maxSize) {
      this.evictLRU();
    }

    this.cache.set(key, {
      data,
      createdAt: now,
      lastAccessed: now,
      expiresAt: now + ttl,
      ttl
    });
  }

  /**
   * Check if key exists and is not expired
   * @param {string} key - Cache key
   * @returns {boolean}
   */
  has(key) {
    const item = this.cache.get(key);
    if (!item) return false;
    
    if (Date.now() > item.expiresAt) {
      this.cache.delete(key);
      return false;
    }
    
    return true;
  }

  /**
   * Delete specific key from cache
   * @param {string} key - Cache key
   */
  delete(key) {
    return this.cache.delete(key);
  }

  /**
   * Delete all keys matching a pattern
   * @param {string|RegExp} pattern - Pattern to match keys
   */
  deletePattern(pattern) {
    const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern;
    const keysToDelete = [];
    
    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        keysToDelete.push(key);
      }
    }
    
    keysToDelete.forEach(key => this.cache.delete(key));
    return keysToDelete.length;
  }

  /**
   * Clear all cache entries
   */
  clear() {
    this.cache.clear();
    this.hitCount = 0;
    this.missCount = 0;
    this.evictionCount = 0;
  }

  /**
   * Get cache statistics
   * @returns {Object} Cache statistics
   */
  getStats() {
    const totalRequests = this.hitCount + this.missCount;
    const hitRate = totalRequests > 0 ? (this.hitCount / totalRequests) * 100 : 0;
    
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      hitCount: this.hitCount,
      missCount: this.missCount,
      evictionCount: this.evictionCount,
      hitRate: Math.round(hitRate * 100) / 100,
      totalRequests,
      memoryUsage: this.estimateMemoryUsage()
    };
  }

  /**
   * Cleanup expired entries
   * @private
   */
  cleanup() {
    const now = Date.now();
    const keysToDelete = [];
    
    for (const [key, item] of this.cache.entries()) {
      if (now > item.expiresAt) {
        keysToDelete.push(key);
      }
    }
    
    keysToDelete.forEach(key => this.cache.delete(key));
    return keysToDelete.length;
  }

  /**
   * Evict least recently used item
   * @private
   */
  evictLRU() {
    let oldestKey = null;
    let oldestTime = Date.now();
    
    for (const [key, item] of this.cache.entries()) {
      if (item.lastAccessed < oldestTime) {
        oldestTime = item.lastAccessed;
        oldestKey = key;
      }
    }
    
    if (oldestKey) {
      this.cache.delete(oldestKey);
      this.evictionCount++;
    }
  }

  /**
   * Estimate memory usage of cache
   * @private
   */
  estimateMemoryUsage() {
    let totalSize = 0;
    
    for (const [key, item] of this.cache.entries()) {
      // Rough estimation: key size + JSON string size + metadata
      totalSize += key.length * 2; // UTF-16 characters
      totalSize += JSON.stringify(item.data).length * 2;
      totalSize += 64; // Metadata overhead estimate
    }
    
    return {
      bytes: totalSize,
      kb: Math.round(totalSize / 1024 * 100) / 100,
      mb: Math.round(totalSize / (1024 * 1024) * 100) / 100
    };
  }

  /**
   * Get cache entries for debugging
   * @returns {Array} Array of cache entries with metadata
   */
  getEntries() {
    const entries = [];
    const now = Date.now();
    
    for (const [key, item] of this.cache.entries()) {
      entries.push({
        key,
        createdAt: new Date(item.createdAt).toISOString(),
        lastAccessed: new Date(item.lastAccessed).toISOString(),
        expiresAt: new Date(item.expiresAt).toISOString(),
        ttl: item.ttl,
        isExpired: now > item.expiresAt,
        dataSize: JSON.stringify(item.data).length
      });
    }
    
    return entries.sort((a, b) => b.lastAccessed - a.lastAccessed);
  }

  /**
   * Refresh TTL for existing cache entry
   * @param {string} key - Cache key
   * @param {number} customTTL - Optional custom TTL
   * @returns {boolean} True if key was found and refreshed
   */
  refresh(key, customTTL = null) {
    const item = this.cache.get(key);
    if (!item) return false;
    
    const ttl = customTTL || this.ttl;
    item.expiresAt = Date.now() + ttl;
    item.ttl = ttl;
    return true;
  }

  /**
   * Destroy cache and cleanup resources
   */
  destroy() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.clear();
  }
}

export default TemplateCache;