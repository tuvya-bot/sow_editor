import { jest } from '@jest/globals';
import TemplateCache from '../TemplateCache.js';

describe('TemplateCache - Performance Tests', () => {
  let cache;

  beforeEach(() => {
    cache = new TemplateCache({
      ttl: 300000, // 5 minutes
      maxSize: 100,
      cleanupInterval: 10000 // 10 seconds for testing
    });
  });

  afterEach(() => {
    cache.destroy();
  });

  describe('Cache Performance Metrics', () => {
    it('should track hit and miss rates accurately', () => {
      const testData = { name: 'Test Template', content: 'Sample content' };
      
      // Initial state
      expect(cache.getStats().hitRate).toBe(0);
      
      // Cache miss
      expect(cache.get('template1')).toBeNull();
      expect(cache.getStats().missCount).toBe(1);
      
      // Cache set and hit
      cache.set('template1', testData);
      expect(cache.get('template1')).toEqual(testData);
      
      const stats = cache.getStats();
      expect(stats.hitCount).toBe(1);
      expect(stats.missCount).toBe(1);
      expect(stats.hitRate).toBe(50); // 1 hit out of 2 total requests
    });

    it('should handle high-frequency cache operations efficiently', () => {
      const startTime = Date.now();
      const iterations = 1000;
      const testData = { name: 'Performance Test', data: 'x'.repeat(1000) };
      
      // Perform many cache operations
      for (let i = 0; i < iterations; i++) {
        cache.set(`key${i}`, { ...testData, id: i });
      }
      
      for (let i = 0; i < iterations; i++) {
        cache.get(`key${i}`);
      }
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // Should complete within reasonable time (adjust threshold as needed)
      expect(duration).toBeLessThan(1000); // Less than 1 second
      
      const stats = cache.getStats();
      expect(stats.size).toBe(Math.min(iterations, cache.maxSize));
      expect(stats.hitCount).toBeGreaterThan(0);
    });

    it('should efficiently handle memory usage tracking', () => {
      const largeData = {
        name: 'Large Template',
        content: 'x'.repeat(10000), // 10KB of data
        metadata: {
          sections: Array.from({ length: 100 }, (_, i) => `Section ${i}`),
          fields: Array.from({ length: 50 }, (_, i) => ({ name: `Field ${i}`, type: 'text' }))
        }
      };
      
      // Add multiple large entries
      for (let i = 0; i < 10; i++) {
        cache.set(`large${i}`, { ...largeData, id: i });
      }
      
      const stats = cache.getStats();
      expect(stats.memoryUsage.bytes).toBeGreaterThan(0);
      expect(stats.memoryUsage.kb).toBeGreaterThan(0);
      expect(stats.memoryUsage.mb).toBeGreaterThan(0);
      
      // Memory usage should be reasonable
      expect(stats.memoryUsage.mb).toBeLessThan(50); // Less than 50MB
    });
  });

  describe('Cache Efficiency Tests', () => {
    it('should maintain good hit rates under normal usage patterns', () => {
      const templates = Array.from({ length: 20 }, (_, i) => ({
        id: `template${i}`,
        name: `Template ${i}`,
        content: `Content for template ${i}`
      }));
      
      // Simulate normal usage: set templates
      templates.forEach(template => {
        cache.set(template.id, template);
      });
      
      // Simulate repeated access with some templates accessed more frequently
      const accessPattern = [
        ...Array(10).fill('template0'), // Frequently accessed
        ...Array(5).fill('template1'),
        ...Array(5).fill('template2'),
        ...Array(2).fill('template3'),
        'template4', 'template5', 'template6'
      ];
      
      accessPattern.forEach(templateId => {
        cache.get(templateId);
      });
      
      const stats = cache.getStats();
      expect(stats.hitRate).toBeGreaterThan(80); // Should have high hit rate
    });

    it('should handle cache eviction efficiently', () => {
      const smallCache = new TemplateCache({ maxSize: 5, ttl: 300000 });
      
      try {
        // Fill cache beyond capacity
        for (let i = 0; i < 10; i++) {
          smallCache.set(`key${i}`, { data: `value${i}`, timestamp: Date.now() });
        }
        
        const stats = smallCache.getStats();
        expect(stats.size).toBe(5); // Should not exceed max size
        expect(stats.evictionCount).toBeGreaterThan(0); // Should have evicted items
        
        // Most recently added items should still be in cache
        expect(smallCache.get('key9')).toBeTruthy();
        expect(smallCache.get('key8')).toBeTruthy();
        
        // Oldest items should have been evicted
        expect(smallCache.get('key0')).toBeNull();
        expect(smallCache.get('key1')).toBeNull();
      } finally {
        smallCache.destroy();
      }
    });

    it('should cleanup expired entries efficiently', async () => {
      const shortTTLCache = new TemplateCache({ 
        ttl: 100, // 100ms TTL
        cleanupInterval: 50 // Cleanup every 50ms
      });
      
      try {
        // Add items that will expire quickly
        for (let i = 0; i < 5; i++) {
          shortTTLCache.set(`expiring${i}`, { data: `value${i}` });
        }
        
        expect(shortTTLCache.getStats().size).toBe(5);
        
        // Wait for expiration and cleanup
        await new Promise(resolve => setTimeout(resolve, 200));
        
        // Items should be cleaned up
        const stats = shortTTLCache.getStats();
        expect(stats.size).toBe(0);
        
        // Verify items are actually gone
        for (let i = 0; i < 5; i++) {
          expect(shortTTLCache.get(`expiring${i}`)).toBeNull();
        }
      } finally {
        shortTTLCache.destroy();
      }
    });
  });

  describe('Stress Tests', () => {
    it('should handle concurrent access patterns', async () => {
      const concurrentOperations = [];
      const operationCount = 100;
      
      // Simulate concurrent reads and writes
      for (let i = 0; i < operationCount; i++) {
        concurrentOperations.push(
          new Promise(resolve => {
            setTimeout(() => {
              if (i % 3 === 0) {
                cache.set(`concurrent${i}`, { data: `value${i}` });
              } else {
                cache.get(`concurrent${i % 10}`);
              }
              resolve();
            }, Math.random() * 10);
          })
        );
      }
      
      await Promise.all(concurrentOperations);
      
      const stats = cache.getStats();
      expect(stats.totalRequests).toBeGreaterThan(0);
      // Cache should still be functional after concurrent operations
      expect(stats.size).toBeGreaterThan(0);
    });

    it('should maintain performance with large datasets', () => {
      const startTime = Date.now();
      const largeDataset = Array.from({ length: 1000 }, (_, i) => ({
        id: i,
        name: `Template ${i}`,
        content: 'x'.repeat(1000), // 1KB per template
        metadata: {
          created: new Date().toISOString(),
          tags: [`tag${i}`, `category${i % 10}`],
          fields: Array.from({ length: 10 }, (_, j) => ({ name: `field${j}`, value: `value${j}` }))
        }
      }));
      
      // Add all templates
      largeDataset.forEach(template => {
        cache.set(`template${template.id}`, template);
      });
      
      // Access random templates
      for (let i = 0; i < 500; i++) {
        const randomId = Math.floor(Math.random() * 1000);
        cache.get(`template${randomId}`);
      }
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // Should handle large dataset efficiently
      expect(duration).toBeLessThan(2000); // Less than 2 seconds
      
      const stats = cache.getStats();
      expect(stats.hitRate).toBeGreaterThan(0);
      expect(stats.memoryUsage.mb).toBeLessThan(100); // Reasonable memory usage
    });
  });

  describe('Cache Invalidation Performance', () => {
    it('should efficiently invalidate patterns', () => {
      // Add templates with different patterns
      for (let i = 0; i < 100; i++) {
        cache.set(`template_user1_${i}`, { data: `user1_${i}` });
        cache.set(`template_user2_${i}`, { data: `user2_${i}` });
        cache.set(`other_${i}`, { data: `other_${i}` });
      }
      
      expect(cache.getStats().size).toBe(300);
      
      const startTime = Date.now();
      
      // Invalidate all user1 templates
      const deletedCount = cache.deletePattern(/^template_user1_/);
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      expect(deletedCount).toBe(100);
      expect(cache.getStats().size).toBe(200);
      expect(duration).toBeLessThan(100); // Should be very fast
      
      // Verify correct items were deleted
      expect(cache.get('template_user1_0')).toBeNull();
      expect(cache.get('template_user2_0')).toBeTruthy();
      expect(cache.get('other_0')).toBeTruthy();
    });
  });

  describe('Memory Leak Prevention', () => {
    it('should not leak memory with frequent cache operations', () => {
      const initialStats = cache.getStats();
      
      // Perform many operations that could potentially leak memory
      for (let cycle = 0; cycle < 10; cycle++) {
        // Fill cache
        for (let i = 0; i < 50; i++) {
          cache.set(`cycle${cycle}_item${i}`, { 
            data: 'x'.repeat(100),
            cycle,
            item: i 
          });
        }
        
        // Clear cache
        cache.clear();
      }
      
      const finalStats = cache.getStats();
      
      // Cache should be empty and stats reset
      expect(finalStats.size).toBe(0);
      expect(finalStats.memoryUsage.bytes).toBe(0);
    });

    it('should properly cleanup resources on destroy', () => {
      const testCache = new TemplateCache({ cleanupInterval: 100 });
      
      // Add some data
      testCache.set('test', { data: 'test' });
      expect(testCache.getStats().size).toBe(1);
      
      // Destroy should cleanup everything
      testCache.destroy();
      
      // Cache should be empty after destroy
      expect(testCache.getStats().size).toBe(0);
      
      // Should not crash when accessing destroyed cache
      expect(() => testCache.get('test')).not.toThrow();
      expect(testCache.get('test')).toBeNull();
    });
  });
});