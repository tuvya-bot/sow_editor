/**
 * ChangeLogService - Comprehensive change logging system for SOW documents
 * Tracks all document modifications with detailed audit trails
 */

import { S3Client, PutObjectCommand, GetObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import AWS_CONFIG from '../config/aws-config.js';

export class ChangeLogService {
  constructor() {
    this.s3Client = new S3Client(AWS_CONFIG);
    this.bucketName = process.env.REACT_APP_S3_BUCKET || 'sow-system-storage';
    this.changeLogPrefix = 'change-logs/';
    this.listeners = new Set();
  }

  /**
   * Create a new change log entry
   * @param {Object} changeData - The change data
   * @returns {ChangeLogEntry} The created change log entry
   */
  createChangeLogEntry(changeData) {
    const entry = {
      id: this.generateId(),
      sessionId: changeData.sessionId,
      userId: changeData.userId || 'anonymous',
      timestamp: new Date().toISOString(),
      action: changeData.action, // 'create', 'edit', 'delete', 'accept', 'reject'
      sectionId: changeData.sectionId,
      before: changeData.before || null,
      after: changeData.after || null,
      metadata: {
        userAgent: navigator.userAgent,
        ip: changeData.ip || 'unknown',
        source: changeData.source || 'editor',
        ...changeData.metadata
      }
    };

    // Validate required fields
    this.validateChangeLogEntry(entry);
    
    return entry;
  }

  /**
   * Log a document change
   * @param {Object} changeData - The change data
   * @returns {Promise<ChangeLogEntry>} The logged change entry
   */
  async logChange(changeData) {
    try {
      const entry = this.createChangeLogEntry(changeData);
      
      // Store in memory for immediate access
      await this.storeChangeInMemory(entry);
      
      // Persist to S3 asynchronously
      this.persistChangeToS3(entry).catch(error => {
        console.error('Failed to persist change to S3:', error);
      });
      
      // Notify listeners
      this.notifyListeners('change-logged', entry);
      
      return entry;
    } catch (error) {
      console.error('Failed to log change:', error);
      throw error;
    }
  }

  /**
   * Get change log for a session
   * @param {string} sessionId - The session ID
   * @param {Object} options - Filtering options
   * @returns {Promise<ChangeLogEntry[]>} Array of change log entries
   */
  async getChangeLog(sessionId, options = {}) {
    try {
      const {
        startDate,
        endDate,
        userId,
        action,
        sectionId,
        limit = 100,
        offset = 0
      } = options;

      // Try to get from memory first
      let entries = await this.getChangesFromMemory(sessionId);
      
      // If not in memory or incomplete, fetch from S3
      if (!entries || entries.length === 0) {
        entries = await this.getChangesFromS3(sessionId);
      }

      // Apply filters
      entries = this.filterChangeLog(entries, {
        startDate,
        endDate,
        userId,
        action,
        sectionId
      });

      // Apply pagination
      return entries.slice(offset, offset + limit);
    } catch (error) {
      console.error('Failed to get change log:', error);
      throw error;
    }
  }

  /**
   * Get change statistics for a session
   * @param {string} sessionId - The session ID
   * @returns {Promise<Object>} Change statistics
   */
  async getChangeStatistics(sessionId) {
    try {
      const entries = await this.getChangeLog(sessionId);
      
      const stats = {
        totalChanges: entries.length,
        changesByAction: {},
        changesByUser: {},
        changesBySection: {},
        timeRange: {
          start: null,
          end: null
        }
      };

      entries.forEach(entry => {
        // Count by action
        stats.changesByAction[entry.action] = (stats.changesByAction[entry.action] || 0) + 1;
        
        // Count by user
        stats.changesByUser[entry.userId] = (stats.changesByUser[entry.userId] || 0) + 1;
        
        // Count by section
        if (entry.sectionId) {
          stats.changesBySection[entry.sectionId] = (stats.changesBySection[entry.sectionId] || 0) + 1;
        }
        
        // Update time range
        const timestamp = new Date(entry.timestamp);
        if (!stats.timeRange.start || timestamp < new Date(stats.timeRange.start)) {
          stats.timeRange.start = entry.timestamp;
        }
        if (!stats.timeRange.end || timestamp > new Date(stats.timeRange.end)) {
          stats.timeRange.end = entry.timestamp;
        }
      });

      return stats;
    } catch (error) {
      console.error('Failed to get change statistics:', error);
      throw error;
    }
  }

  /**
   * Store change in memory for immediate access
   * @param {ChangeLogEntry} entry - The change log entry
   */
  async storeChangeInMemory(entry) {
    if (!window.changeLogCache) {
      window.changeLogCache = new Map();
    }
    
    const sessionKey = `session_${entry.sessionId}`;
    if (!window.changeLogCache.has(sessionKey)) {
      window.changeLogCache.set(sessionKey, []);
    }
    
    window.changeLogCache.get(sessionKey).push(entry);
    
    // Limit memory cache size (keep last 1000 entries per session)
    const entries = window.changeLogCache.get(sessionKey);
    if (entries.length > 1000) {
      entries.splice(0, entries.length - 1000);
    }
  }

  /**
   * Get changes from memory cache
   * @param {string} sessionId - The session ID
   * @returns {ChangeLogEntry[]} Array of change log entries
   */
  async getChangesFromMemory(sessionId) {
    if (!window.changeLogCache) {
      return [];
    }
    
    const sessionKey = `session_${sessionId}`;
    return window.changeLogCache.get(sessionKey) || [];
  }

  /**
   * Persist change to S3
   * @param {ChangeLogEntry} entry - The change log entry
   */
  async persistChangeToS3(entry) {
    try {
      const key = `${this.changeLogPrefix}${entry.sessionId}/${entry.id}.json`;
      
      const command = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        Body: JSON.stringify(entry, null, 2),
        ContentType: 'application/json',
        Metadata: {
          sessionId: entry.sessionId,
          userId: entry.userId,
          action: entry.action,
          timestamp: entry.timestamp
        }
      });

      await this.s3Client.send(command);
    } catch (error) {
      console.error('Failed to persist change to S3:', error);
      throw error;
    }
  }

  /**
   * Get changes from S3
   * @param {string} sessionId - The session ID
   * @returns {Promise<ChangeLogEntry[]>} Array of change log entries
   */
  async getChangesFromS3(sessionId) {
    try {
      const prefix = `${this.changeLogPrefix}${sessionId}/`;
      
      const listCommand = new ListObjectsV2Command({
        Bucket: this.bucketName,
        Prefix: prefix
      });

      const listResponse = await this.s3Client.send(listCommand);
      
      if (!listResponse.Contents || listResponse.Contents.length === 0) {
        return [];
      }

      // Fetch all change log entries
      const entries = await Promise.all(
        listResponse.Contents.map(async (object) => {
          const getCommand = new GetObjectCommand({
            Bucket: this.bucketName,
            Key: object.Key
          });
          
          const response = await this.s3Client.send(getCommand);
          const body = await response.Body.transformToString();
          return JSON.parse(body);
        })
      );

      // Sort by timestamp
      return entries.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    } catch (error) {
      console.error('Failed to get changes from S3:', error);
      return [];
    }
  }

  /**
   * Filter change log entries
   * @param {ChangeLogEntry[]} entries - The entries to filter
   * @param {Object} filters - The filter criteria
   * @returns {ChangeLogEntry[]} Filtered entries
   */
  filterChangeLog(entries, filters) {
    return entries.filter(entry => {
      if (filters.startDate && new Date(entry.timestamp) < new Date(filters.startDate)) {
        return false;
      }
      
      if (filters.endDate && new Date(entry.timestamp) > new Date(filters.endDate)) {
        return false;
      }
      
      if (filters.userId && entry.userId !== filters.userId) {
        return false;
      }
      
      if (filters.action && entry.action !== filters.action) {
        return false;
      }
      
      if (filters.sectionId && entry.sectionId !== filters.sectionId) {
        return false;
      }
      
      return true;
    });
  }

  /**
   * Validate change log entry
   * @param {ChangeLogEntry} entry - The entry to validate
   */
  validateChangeLogEntry(entry) {
    const required = ['id', 'sessionId', 'userId', 'timestamp', 'action'];
    
    for (const field of required) {
      if (!entry[field]) {
        throw new Error(`Missing required field: ${field}`);
      }
    }
    
    const validActions = ['create', 'edit', 'delete', 'accept', 'reject', 'undo', 'redo'];
    if (!validActions.includes(entry.action)) {
      throw new Error(`Invalid action: ${entry.action}`);
    }
  }

  /**
   * Generate unique ID for change log entry
   * @returns {string} Unique ID
   */
  generateId() {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Add event listener
   * @param {Function} listener - The listener function
   */
  addListener(listener) {
    this.listeners.add(listener);
  }

  /**
   * Remove event listener
   * @param {Function} listener - The listener function
   */
  removeListener(listener) {
    this.listeners.delete(listener);
  }

  /**
   * Notify all listeners
   * @param {string} event - The event name
   * @param {*} data - The event data
   */
  notifyListeners(event, data) {
    this.listeners.forEach(listener => {
      try {
        listener(event, data);
      } catch (error) {
        console.error('Error in change log listener:', error);
      }
    });
  }

  /**
   * Clear change log for a session (use with caution)
   * @param {string} sessionId - The session ID
   */
  async clearChangeLog(sessionId) {
    try {
      // Clear from memory
      if (window.changeLogCache) {
        const sessionKey = `session_${sessionId}`;
        window.changeLogCache.delete(sessionKey);
      }
      
      // Note: We don't delete from S3 for audit purposes
      // This method only clears the memory cache
      
      this.notifyListeners('change-log-cleared', { sessionId });
    } catch (error) {
      console.error('Failed to clear change log:', error);
      throw error;
    }
  }
}

export default ChangeLogService;