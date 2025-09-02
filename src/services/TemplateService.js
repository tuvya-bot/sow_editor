import { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand, ListObjectVersionsCommand, GetObjectVersionCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import AWS_CONFIG from '../config/aws-config.js';
import TemplateCache from './TemplateCache.js';

/**
 * Template Service with S3-based storage and versioning
 * Leverages S3's built-in versioning capabilities for template management
 */
class TemplateService {
  constructor(options = {}) {
    this.s3Client = new S3Client({
      region: AWS_CONFIG.region,
      // Credentials will be handled by IAM role or environment
    });
    this.bucketName = AWS_CONFIG.buckets.templates;
    
    // Enhanced caching system
    this.cache = new TemplateCache({
      ttl: options.cacheTTL || AWS_CONFIG.cache.templateTTL,
      maxSize: options.maxCacheSize || 500,
      cleanupInterval: options.cleanupInterval || 60000
    });
    
    // Fallback configuration
    this.fallbackEnabled = options.fallbackEnabled !== false;
    this.fallbackCache = new Map(); // Simple fallback cache
    this.maxRetries = options.maxRetries || 3;
    this.retryDelay = options.retryDelay || 1000;
  }

  /**
   * Create or update a template
   * @param {string} templateId - Unique template identifier
   * @param {Object} templateData - Template content and metadata
   * @param {string} userId - User making the change
   * @returns {Promise<Object>} Template with version information
   */
  async saveTemplate(templateId, templateData, userId) {
    try {
      const timestamp = new Date().toISOString();
      const templateWithMetadata = {
        ...templateData,
        id: templateId,
        lastModified: timestamp,
        modifiedBy: userId,
        version: timestamp // Using timestamp as version identifier
      };

      const command = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: `templates/${templateId}.json`,
        Body: JSON.stringify(templateWithMetadata, null, 2),
        ContentType: 'application/json',
        Metadata: {
          'template-id': templateId,
          'modified-by': userId,
          'modified-at': timestamp,
          'content-type': 'template'
        }
      });

      const result = await this.s3Client.send(command);
      
      // Clear cache for this template
      this.invalidateCache(templateId);
      
      // Create audit log entry
      await this.createAuditLogEntry(templateId, 'SAVE', userId, result.VersionId);

      return {
        ...templateWithMetadata,
        versionId: result.VersionId,
        etag: result.ETag
      };
    } catch (error) {
      console.error('Error saving template:', error);
      throw new Error(`Failed to save template ${templateId}: ${error.message}`);
    }
  }

  /**
   * Get a template by ID (latest version by default)
   * @param {string} templateId - Template identifier
   * @param {string} versionId - Optional specific version ID
   * @returns {Promise<Object>} Template data
   */
  async getTemplate(templateId, versionId = null) {
    const cacheKey = `template_${templateId}${versionId ? `_${versionId}` : ''}`;
    
    try {
      // Check enhanced cache first (only for latest version to avoid version confusion)
      if (!versionId) {
        const cachedData = this.cache.get(cacheKey);
        if (cachedData) {
          return cachedData;
        }
      }

      // Attempt to fetch from S3 with retry logic
      const templateData = await this.fetchTemplateWithRetry(templateId, versionId);

      // Cache latest version only
      if (!versionId) {
        this.cache.set(cacheKey, templateData);
        
        // Store in fallback cache if enabled
        if (this.fallbackEnabled) {
          this.fallbackCache.set(cacheKey, {
            data: templateData,
            timestamp: Date.now()
          });
        }
      }

      return templateData;
    } catch (error) {
      // Try fallback cache if S3 fails
      if (this.fallbackEnabled && !versionId) {
        const fallbackData = this.getFallbackData(cacheKey);
        if (fallbackData) {
          console.warn(`Using fallback cache for template ${templateId}`);
          return fallbackData;
        }
      }

      if (error.name === 'NoSuchKey') {
        throw new Error(`Template ${templateId} not found`);
      }
      console.error('Error getting template:', error);
      throw new Error(`Failed to get template ${templateId}: ${error.message}`);
    }
  }

  /**
   * Fetch template from S3 with retry logic
   * @private
   */
  async fetchTemplateWithRetry(templateId, versionId = null, attempt = 1) {
    try {
      const command = versionId 
        ? new GetObjectVersionCommand({
            Bucket: this.bucketName,
            Key: `templates/${templateId}.json`,
            VersionId: versionId
          })
        : new GetObjectCommand({
            Bucket: this.bucketName,
            Key: `templates/${templateId}.json`
          });

      const result = await this.s3Client.send(command);
      const templateData = JSON.parse(await result.Body.transformToString());

      // Add version metadata
      templateData.currentVersionId = result.VersionId;
      templateData.etag = result.ETag;
      templateData.lastModified = result.LastModified;

      return templateData;
    } catch (error) {
      if (attempt < this.maxRetries && this.isRetryableError(error)) {
        console.warn(`Retry attempt ${attempt} for template ${templateId}:`, error.message);
        await this.delay(this.retryDelay * attempt);
        return this.fetchTemplateWithRetry(templateId, versionId, attempt + 1);
      }
      throw error;
    }
  }

  /**
   * Check if error is retryable
   * @private
   */
  isRetryableError(error) {
    const retryableCodes = ['RequestTimeout', 'ServiceUnavailable', 'ThrottlingException'];
    return retryableCodes.includes(error.code) || error.message.includes('timeout');
  }

  /**
   * Delay utility for retries
   * @private
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get data from fallback cache
   * @private
   */
  getFallbackData(cacheKey) {
    const fallbackItem = this.fallbackCache.get(cacheKey);
    if (!fallbackItem) return null;

    // Check if fallback data is not too old (24 hours max)
    const maxFallbackAge = 24 * 60 * 60 * 1000; // 24 hours
    if (Date.now() - fallbackItem.timestamp > maxFallbackAge) {
      this.fallbackCache.delete(cacheKey);
      return null;
    }

    return fallbackItem.data;
  }

  /**
   * Get all versions of a template
   * @param {string} templateId - Template identifier
   * @returns {Promise<Array>} Array of version information
   */
  async getTemplateVersions(templateId) {
    try {
      const command = new ListObjectVersionsCommand({
        Bucket: this.bucketName,
        Prefix: `templates/${templateId}.json`,
        MaxKeys: 100 // Limit to prevent large responses
      });

      const result = await this.s3Client.send(command);
      
      if (!result.Versions || result.Versions.length === 0) {
        return [];
      }

      // Sort versions by LastModified (newest first)
      const versions = result.Versions
        .filter(version => version.Key === `templates/${templateId}.json`)
        .sort((a, b) => new Date(b.LastModified) - new Date(a.LastModified))
        .map(version => ({
          versionId: version.VersionId,
          lastModified: version.LastModified,
          etag: version.ETag,
          size: version.Size,
          isLatest: version.IsLatest || false
        }));

      return versions;
    } catch (error) {
      console.error('Error getting template versions:', error);
      throw new Error(`Failed to get versions for template ${templateId}: ${error.message}`);
    }
  }

  /**
   * Generate diff between two template versions
   * @param {string} templateId - Template identifier
   * @param {string} fromVersionId - Source version ID
   * @param {string} toVersionId - Target version ID
   * @returns {Promise<Object>} Diff information
   */
  async generateTemplateDiff(templateId, fromVersionId, toVersionId) {
    try {
      const [fromTemplate, toTemplate] = await Promise.all([
        this.getTemplate(templateId, fromVersionId),
        this.getTemplate(templateId, toVersionId)
      ]);

      const diff = {
        templateId,
        fromVersion: {
          versionId: fromVersionId,
          lastModified: fromTemplate.lastModified,
          modifiedBy: fromTemplate.modifiedBy
        },
        toVersion: {
          versionId: toVersionId,
          lastModified: toTemplate.lastModified,
          modifiedBy: toTemplate.modifiedBy
        },
        changes: this.calculateDifferences(fromTemplate, toTemplate)
      };

      return diff;
    } catch (error) {
      console.error('Error generating template diff:', error);
      throw new Error(`Failed to generate diff for template ${templateId}: ${error.message}`);
    }
  }

  /**
   * Rollback template to a specific version
   * @param {string} templateId - Template identifier
   * @param {string} targetVersionId - Version to rollback to
   * @param {string} userId - User performing the rollback
   * @returns {Promise<Object>} New template version after rollback
   */
  async rollbackTemplate(templateId, targetVersionId, userId) {
    try {
      // Get the target version data
      const targetTemplate = await this.getTemplate(templateId, targetVersionId);
      
      // Remove version-specific metadata and add rollback info
      const rollbackTemplate = {
        ...targetTemplate,
        lastModified: new Date().toISOString(),
        modifiedBy: userId,
        rollbackInfo: {
          rolledBackFrom: targetTemplate.currentVersionId,
          rolledBackTo: targetVersionId,
          rollbackTimestamp: new Date().toISOString(),
          rollbackBy: userId
        }
      };

      // Remove version-specific fields that shouldn't be copied
      delete rollbackTemplate.currentVersionId;
      delete rollbackTemplate.etag;

      // Save as new version
      const result = await this.saveTemplate(templateId, rollbackTemplate, userId);
      
      // Create audit log entry for rollback
      await this.createAuditLogEntry(templateId, 'ROLLBACK', userId, result.versionId, {
        targetVersionId,
        fromVersionId: targetTemplate.currentVersionId
      });

      return result;
    } catch (error) {
      console.error('Error rolling back template:', error);
      throw new Error(`Failed to rollback template ${templateId}: ${error.message}`);
    }
  }

  /**
   * Delete a template (marks as deleted, preserves versions)
   * @param {string} templateId - Template identifier
   * @param {string} userId - User performing the deletion
   * @returns {Promise<void>}
   */
  async deleteTemplate(templateId, userId) {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: `templates/${templateId}.json`
      });

      const result = await this.s3Client.send(command);
      
      // Clear cache
      this.invalidateCache(templateId);
      
      // Create audit log entry
      await this.createAuditLogEntry(templateId, 'DELETE', userId, result.VersionId);
      
    } catch (error) {
      console.error('Error deleting template:', error);
      throw new Error(`Failed to delete template ${templateId}: ${error.message}`);
    }
  }

  /**
   * Calculate differences between two template objects
   * @private
   */
  calculateDifferences(fromTemplate, toTemplate) {
    const changes = [];
    
    // Compare basic fields
    const fieldsToCompare = ['name', 'description', 'content', 'tags', 'category'];
    
    fieldsToCompare.forEach(field => {
      if (JSON.stringify(fromTemplate[field]) !== JSON.stringify(toTemplate[field])) {
        changes.push({
          field,
          type: 'modified',
          from: fromTemplate[field],
          to: toTemplate[field]
        });
      }
    });

    // Compare metadata changes
    if (fromTemplate.modifiedBy !== toTemplate.modifiedBy) {
      changes.push({
        field: 'modifiedBy',
        type: 'modified',
        from: fromTemplate.modifiedBy,
        to: toTemplate.modifiedBy
      });
    }

    return changes;
  }

  /**
   * Create audit log entry
   * @private
   */
  async createAuditLogEntry(templateId, action, userId, versionId, additionalData = {}) {
    try {
      const auditEntry = {
        templateId,
        action,
        userId,
        versionId,
        timestamp: new Date().toISOString(),
        ...additionalData
      };

      const command = new PutObjectCommand({
        Bucket: AWS_CONFIG.buckets.auditLogs,
        Key: `template-audit/${templateId}/${Date.now()}-${action.toLowerCase()}.json`,
        Body: JSON.stringify(auditEntry, null, 2),
        ContentType: 'application/json'
      });

      await this.s3Client.send(command);
    } catch (error) {
      console.error('Error creating audit log entry:', error);
      // Don't throw error for audit log failures
    }
  }

  /**
   * Invalidate cache for a template (all versions)
   * @param {string} templateId - Template identifier
   */
  invalidateCache(templateId) {
    // Invalidate main cache
    const deletedCount = this.cache.deletePattern(`^template_${templateId}`);
    
    // Invalidate fallback cache
    if (this.fallbackEnabled) {
      const fallbackKeysToDelete = [];
      for (const key of this.fallbackCache.keys()) {
        if (key.startsWith(`template_${templateId}`)) {
          fallbackKeysToDelete.push(key);
        }
      }
      fallbackKeysToDelete.forEach(key => this.fallbackCache.delete(key));
    }
    
    return deletedCount;
  }

  /**
   * Invalidate specific template version from cache
   * @param {string} templateId - Template identifier
   * @param {string} versionId - Version identifier
   */
  invalidateCacheVersion(templateId, versionId) {
    const cacheKey = `template_${templateId}_${versionId}`;
    this.cache.delete(cacheKey);
    
    if (this.fallbackEnabled) {
      this.fallbackCache.delete(cacheKey);
    }
  }

  /**
   * Preload template into cache
   * @param {string} templateId - Template identifier
   * @param {number} customTTL - Optional custom TTL
   */
  async preloadTemplate(templateId, customTTL = null) {
    try {
      const templateData = await this.fetchTemplateWithRetry(templateId);
      const cacheKey = `template_${templateId}`;
      
      this.cache.set(cacheKey, templateData, customTTL);
      
      if (this.fallbackEnabled) {
        this.fallbackCache.set(cacheKey, {
          data: templateData,
          timestamp: Date.now()
        });
      }
      
      return templateData;
    } catch (error) {
      console.error(`Failed to preload template ${templateId}:`, error);
      throw error;
    }
  }

  /**
   * Warm up cache with frequently used templates
   * @param {Array<string>} templateIds - Array of template IDs to preload
   */
  async warmUpCache(templateIds) {
    const results = await Promise.allSettled(
      templateIds.map(id => this.preloadTemplate(id))
    );
    
    const successful = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;
    
    return { successful, failed, total: templateIds.length };
  }

  /**
   * Clear all cached templates
   */
  clearCache() {
    this.cache.clear();
    if (this.fallbackEnabled) {
      this.fallbackCache.clear();
    }
  }

  /**
   * Get comprehensive cache statistics
   */
  getCacheStats() {
    const mainStats = this.cache.getStats();
    
    return {
      main: mainStats,
      fallback: this.fallbackEnabled ? {
        size: this.fallbackCache.size,
        keys: Array.from(this.fallbackCache.keys())
      } : null,
      configuration: {
        ttl: this.cache.ttl,
        maxSize: this.cache.maxSize,
        fallbackEnabled: this.fallbackEnabled,
        maxRetries: this.maxRetries,
        retryDelay: this.retryDelay
      }
    };
  }

  /**
   * Get cache performance metrics
   */
  getCachePerformance() {
    const stats = this.cache.getStats();
    
    return {
      hitRate: stats.hitRate,
      missRate: 100 - stats.hitRate,
      totalRequests: stats.totalRequests,
      evictionRate: stats.evictionCount > 0 ? 
        (stats.evictionCount / stats.totalRequests) * 100 : 0,
      memoryEfficiency: {
        bytesPerEntry: stats.size > 0 ? stats.memoryUsage.bytes / stats.size : 0,
        utilizationRate: (stats.size / this.cache.maxSize) * 100
      }
    };
  }

  /**
   * Cleanup and destroy service
   */
  destroy() {
    if (this.cache && typeof this.cache.destroy === 'function') {
      this.cache.destroy();
    }
    if (this.fallbackCache) {
      this.fallbackCache.clear();
    }
  }
}

export default TemplateService;