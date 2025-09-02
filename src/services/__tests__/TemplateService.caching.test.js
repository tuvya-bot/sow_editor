import { jest } from '@jest/globals';
import TemplateService from '../TemplateService.js';

// Mock AWS SDK
const mockS3Send = jest.fn();
const mockS3Client = {
  send: mockS3Send
};

jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn(() => mockS3Client),
  GetObjectCommand: jest.fn(),
  PutObjectCommand: jest.fn(),
  DeleteObjectCommand: jest.fn(),
  ListObjectVersionsCommand: jest.fn(),
  GetObjectVersionCommand: jest.fn(),
  HeadObjectCommand: jest.fn()
}));

// Mock AWS config
jest.mock('../../config/aws-config.js', () => ({
  default: {
    region: 'us-east-1',
    buckets: {
      templates: 'test-templates-bucket',
      auditLogs: 'test-audit-bucket'
    },
    cache: {
      templateTTL: 300000
    }
  }
}));

describe('TemplateService - Task 1.3 Enhanced Caching', () => {
  let templateService;
  const mockTemplateId = 'test-template-123';
  const mockUserId = 'user-456';

  beforeEach(() => {
    templateService = new TemplateService({
      cacheTTL: 300000, // 5 minutes
      maxCacheSize: 100,
      fallbackEnabled: true,
      maxRetries: 3,
      retryDelay: 100
    });
    mockS3Send.mockClear();
    jest.clearAllMocks();
  });

  afterEach(() => {
    templateService.destroy();
  });

  describe('In-memory Template Cache with TTL', () => {
    it('should cache templates with TTL', async () => {
      const templateData = {
        id: mockTemplateId,
        name: 'Cached Template',
        content: 'Template content'
      };

      mockS3Send.mockResolvedValueOnce({
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify(templateData))
        },
        VersionId: 'version-1',
        ETag: '"etag1"',
        LastModified: new Date()
      });

      // First call should hit S3
      const result1 = await templateService.getTemplate(mockTemplateId);
      expect(mockS3Send).toHaveBeenCalledTimes(1);
      expect(result1).toMatchObject(templateData);

      // Second call should use cache
      const result2 = await templateService.getTemplate(mockTemplateId);
      expect(mockS3Send).toHaveBeenCalledTimes(1); // No additional S3 calls
      expect(result2).toMatchObject(templateData);

      const stats = templateService.getCacheStats();
      expect(stats.main.hitCount).toBe(1);
      expect(stats.main.missCount).toBe(1);
      expect(stats.main.hitRate).toBe(50);
    });

    it('should respect TTL and refetch expired templates', async () => {
      const shortTTLService = new TemplateService({
        cacheTTL: 100, // 100ms TTL
        fallbackEnabled: false
      });

      try {
        const templateData = { id: mockTemplateId, name: 'TTL Test' };

        mockS3Send.mockResolvedValue({
          Body: {
            transformToString: () => Promise.resolve(JSON.stringify(templateData))
          },
          VersionId: 'version-1',
          ETag: '"etag1"',
          LastModified: new Date()
        });

        // First call
        await shortTTLService.getTemplate(mockTemplateId);
        expect(mockS3Send).toHaveBeenCalledTimes(1);

        // Wait for TTL to expire
        await new Promise(resolve => setTimeout(resolve, 150));

        // Second call should hit S3 again due to TTL expiration
        await shortTTLService.getTemplate(mockTemplateId);
        expect(mockS3Send).toHaveBeenCalledTimes(2);
      } finally {
        shortTTLService.destroy();
      }
    });

    it('should not cache versioned template requests', async () => {
      const templateData = { id: mockTemplateId, name: 'Versioned Template' };

      mockS3Send.mockResolvedValue({
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify(templateData))
        },
        VersionId: 'specific-version',
        ETag: '"version-etag"',
        LastModified: new Date()
      });

      // Multiple calls for specific version should always hit S3
      await templateService.getTemplate(mockTemplateId, 'specific-version');
      await templateService.getTemplate(mockTemplateId, 'specific-version');

      expect(mockS3Send).toHaveBeenCalledTimes(2);
    });
  });

  describe('Cache Invalidation Strategies', () => {
    it('should invalidate cache when template is saved', async () => {
      const originalTemplate = { id: mockTemplateId, name: 'Original' };
      const updatedTemplate = { id: mockTemplateId, name: 'Updated' };

      // Setup initial cache
      mockS3Send.mockResolvedValueOnce({
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify(originalTemplate))
        },
        VersionId: 'v1',
        ETag: '"etag1"',
        LastModified: new Date()
      });

      await templateService.getTemplate(mockTemplateId);
      expect(templateService.getCacheStats().main.size).toBe(1);

      // Save updated template (should invalidate cache)
      mockS3Send
        .mockResolvedValueOnce({ VersionId: 'v2', ETag: '"etag2"' }) // Save
        .mockResolvedValueOnce({}) // Audit log
        .mockResolvedValueOnce({ // Next get call
          Body: {
            transformToString: () => Promise.resolve(JSON.stringify(updatedTemplate))
          },
          VersionId: 'v2',
          ETag: '"etag2"',
          LastModified: new Date()
        });

      await templateService.saveTemplate(mockTemplateId, updatedTemplate, mockUserId);

      // Cache should be invalidated
      const result = await templateService.getTemplate(mockTemplateId);
      expect(result.name).toBe('Updated');
    });

    it('should invalidate cache patterns efficiently', async () => {
      // Setup multiple templates in cache
      const templates = ['template1', 'template2', 'template3'];
      
      for (const templateId of templates) {
        mockS3Send.mockResolvedValueOnce({
          Body: {
            transformToString: () => Promise.resolve(JSON.stringify({ id: templateId }))
          },
          VersionId: 'v1',
          ETag: '"etag1"',
          LastModified: new Date()
        });
        await templateService.getTemplate(templateId);
      }

      expect(templateService.getCacheStats().main.size).toBe(3);

      // Invalidate specific template
      const deletedCount = templateService.invalidateCache('template1');
      expect(deletedCount).toBe(1);
      expect(templateService.getCacheStats().main.size).toBe(2);
    });

    it('should invalidate specific version from cache', async () => {
      const templateData = { id: mockTemplateId, name: 'Version Test' };

      mockS3Send.mockResolvedValue({
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify(templateData))
        },
        VersionId: 'v1',
        ETag: '"etag1"',
        LastModified: new Date()
      });

      // Cache latest version
      await templateService.getTemplate(mockTemplateId);
      expect(templateService.getCacheStats().main.size).toBe(1);

      // Invalidate specific version
      templateService.invalidateCacheVersion(mockTemplateId, 'v1');
      
      // Should still have the main template cached (different key)
      expect(templateService.getCacheStats().main.size).toBe(1);
    });
  });

  describe('Fallback Mechanisms for Cache Misses', () => {
    it('should use fallback cache when S3 is unavailable', async () => {
      const templateData = { id: mockTemplateId, name: 'Fallback Test' };

      // First successful call to populate fallback cache
      mockS3Send.mockResolvedValueOnce({
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify(templateData))
        },
        VersionId: 'v1',
        ETag: '"etag1"',
        LastModified: new Date()
      });

      await templateService.getTemplate(mockTemplateId);

      // Clear main cache to simulate cache miss
      templateService.cache.clear();

      // Mock S3 failure
      mockS3Send.mockRejectedValueOnce(new Error('S3 service unavailable'));

      // Should use fallback cache
      const result = await templateService.getTemplate(mockTemplateId);
      expect(result).toMatchObject(templateData);
    });

    it('should not use stale fallback data', async () => {
      const templateData = { id: mockTemplateId, name: 'Stale Test' };

      // Populate fallback cache
      mockS3Send.mockResolvedValueOnce({
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify(templateData))
        },
        VersionId: 'v1',
        ETag: '"etag1"',
        LastModified: new Date()
      });

      await templateService.getTemplate(mockTemplateId);

      // Manually age the fallback cache entry
      const fallbackKey = `template_${mockTemplateId}`;
      const fallbackEntry = templateService.fallbackCache.get(fallbackKey);
      if (fallbackEntry) {
        fallbackEntry.timestamp = Date.now() - (25 * 60 * 60 * 1000); // 25 hours ago
      }

      // Clear main cache
      templateService.cache.clear();

      // Mock S3 failure
      mockS3Send.mockRejectedValueOnce(new Error('S3 service unavailable'));

      // Should not use stale fallback data
      await expect(templateService.getTemplate(mockTemplateId))
        .rejects.toThrow('Failed to get template');
    });

    it('should retry failed requests with exponential backoff', async () => {
      const templateData = { id: mockTemplateId, name: 'Retry Test' };

      // First two calls fail, third succeeds
      mockS3Send
        .mockRejectedValueOnce(new Error('RequestTimeout'))
        .mockRejectedValueOnce(new Error('ServiceUnavailable'))
        .mockResolvedValueOnce({
          Body: {
            transformToString: () => Promise.resolve(JSON.stringify(templateData))
          },
          VersionId: 'v1',
          ETag: '"etag1"',
          LastModified: new Date()
        });

      const startTime = Date.now();
      const result = await templateService.getTemplate(mockTemplateId);
      const endTime = Date.now();

      expect(result).toMatchObject(templateData);
      expect(mockS3Send).toHaveBeenCalledTimes(3);
      
      // Should have taken some time due to retries
      expect(endTime - startTime).toBeGreaterThan(200); // At least 200ms for retries
    });

    it('should not retry non-retryable errors', async () => {
      const error = new Error('Access denied');
      error.code = 'AccessDenied';
      mockS3Send.mockRejectedValueOnce(error);

      await expect(templateService.getTemplate(mockTemplateId))
        .rejects.toThrow('Access denied');

      expect(mockS3Send).toHaveBeenCalledTimes(1); // No retries
    });
  });

  describe('Cache Preloading and Warming', () => {
    it('should preload templates into cache', async () => {
      const templateData = { id: mockTemplateId, name: 'Preloaded Template' };

      mockS3Send.mockResolvedValueOnce({
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify(templateData))
        },
        VersionId: 'v1',
        ETag: '"etag1"',
        LastModified: new Date()
      });

      await templateService.preloadTemplate(mockTemplateId);

      expect(templateService.getCacheStats().main.size).toBe(1);
      expect(mockS3Send).toHaveBeenCalledTimes(1);

      // Subsequent call should use cache
      const result = await templateService.getTemplate(mockTemplateId);
      expect(result).toMatchObject(templateData);
      expect(mockS3Send).toHaveBeenCalledTimes(1); // No additional calls
    });

    it('should warm up cache with multiple templates', async () => {
      const templateIds = ['template1', 'template2', 'template3'];
      
      templateIds.forEach(id => {
        mockS3Send.mockResolvedValueOnce({
          Body: {
            transformToString: () => Promise.resolve(JSON.stringify({ id, name: `Template ${id}` }))
          },
          VersionId: 'v1',
          ETag: '"etag1"',
          LastModified: new Date()
        });
      });

      const result = await templateService.warmUpCache(templateIds);

      expect(result.successful).toBe(3);
      expect(result.failed).toBe(0);
      expect(result.total).toBe(3);
      expect(templateService.getCacheStats().main.size).toBe(3);
    });

    it('should handle partial failures during cache warming', async () => {
      const templateIds = ['template1', 'template2', 'template3'];
      
      // First succeeds, second fails, third succeeds
      mockS3Send
        .mockResolvedValueOnce({
          Body: {
            transformToString: () => Promise.resolve(JSON.stringify({ id: 'template1' }))
          },
          VersionId: 'v1',
          ETag: '"etag1"',
          LastModified: new Date()
        })
        .mockRejectedValueOnce(new Error('Template not found'))
        .mockResolvedValueOnce({
          Body: {
            transformToString: () => Promise.resolve(JSON.stringify({ id: 'template3' }))
          },
          VersionId: 'v1',
          ETag: '"etag1"',
          LastModified: new Date()
        });

      const result = await templateService.warmUpCache(templateIds);

      expect(result.successful).toBe(2);
      expect(result.failed).toBe(1);
      expect(result.total).toBe(3);
    });
  });

  describe('Performance Tests for Cache Efficiency', () => {
    it('should provide detailed cache performance metrics', async () => {
      const templateData = { id: mockTemplateId, name: 'Performance Test' };

      mockS3Send.mockResolvedValue({
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify(templateData))
        },
        VersionId: 'v1',
        ETag: '"etag1"',
        LastModified: new Date()
      });

      // Generate some cache activity
      await templateService.getTemplate(mockTemplateId); // Miss
      await templateService.getTemplate(mockTemplateId); // Hit
      await templateService.getTemplate(mockTemplateId); // Hit

      const performance = templateService.getCachePerformance();

      expect(performance.hitRate).toBe(66.67); // 2 hits out of 3 requests
      expect(performance.missRate).toBe(33.33);
      expect(performance.totalRequests).toBe(3);
      expect(performance.memoryEfficiency.utilizationRate).toBeGreaterThan(0);
    });

    it('should handle high-frequency cache operations efficiently', async () => {
      const templateData = { id: mockTemplateId, name: 'High Frequency Test' };

      mockS3Send.mockResolvedValueOnce({
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify(templateData))
        },
        VersionId: 'v1',
        ETag: '"etag1"',
        LastModified: new Date()
      });

      const startTime = Date.now();

      // First call to populate cache
      await templateService.getTemplate(mockTemplateId);

      // Many subsequent calls should use cache
      const promises = Array.from({ length: 100 }, () => 
        templateService.getTemplate(mockTemplateId)
      );

      await Promise.all(promises);

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Should complete quickly due to caching
      expect(duration).toBeLessThan(100); // Less than 100ms
      expect(mockS3Send).toHaveBeenCalledTimes(1); // Only initial call

      const performance = templateService.getCachePerformance();
      expect(performance.hitRate).toBeGreaterThan(99); // Very high hit rate
    });
  });
});