/**
 * ChangeLogService.test.js - Unit tests for ChangeLogService
 */

import { ChangeLogService } from '../ChangeLogService.js';
import { S3Client } from '@aws-sdk/client-s3';

// Mock AWS SDK
jest.mock('@aws-sdk/client-s3');

// Mock navigator
Object.defineProperty(window, 'navigator', {
  value: {
    userAgent: 'test-user-agent'
  },
  writable: true
});

describe('ChangeLogService', () => {
  let changeLogService;
  let mockS3Client;

  beforeEach(() => {
    // Clear any existing cache
    delete window.changeLogCache;
    
    // Mock S3Client
    mockS3Client = {
      send: jest.fn()
    };
    S3Client.mockImplementation(() => mockS3Client);

    changeLogService = new ChangeLogService();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createChangeLogEntry', () => {
    it('should create a valid change log entry', () => {
      const changeData = {
        sessionId: 'session-123',
        userId: 'user-456',
        action: 'edit',
        sectionId: 'section-789',
        before: { text: 'old text' },
        after: { text: 'new text' },
        metadata: { source: 'editor' }
      };

      const entry = changeLogService.createChangeLogEntry(changeData);

      expect(entry).toMatchObject({
        sessionId: 'session-123',
        userId: 'user-456',
        action: 'edit',
        sectionId: 'section-789',
        before: { text: 'old text' },
        after: { text: 'new text' }
      });

      expect(entry.id).toBeDefined();
      expect(entry.timestamp).toBeDefined();
      expect(entry.metadata).toMatchObject({
        userAgent: 'test-user-agent',
        ip: 'unknown',
        source: 'editor'
      });
    });

    it('should generate unique IDs for entries', () => {
      const changeData = {
        sessionId: 'session-123',
        action: 'edit'
      };

      const entry1 = changeLogService.createChangeLogEntry(changeData);
      const entry2 = changeLogService.createChangeLogEntry(changeData);

      expect(entry1.id).not.toBe(entry2.id);
    });

    it('should validate required fields', () => {
      expect(() => {
        changeLogService.createChangeLogEntry({});
      }).toThrow('Missing required field');

      expect(() => {
        changeLogService.createChangeLogEntry({
          sessionId: 'session-123',
          action: 'invalid-action'
        });
      }).toThrow('Invalid action');
    });

    it('should set default values for optional fields', () => {
      const changeData = {
        sessionId: 'session-123',
        action: 'edit'
      };

      const entry = changeLogService.createChangeLogEntry(changeData);

      expect(entry.userId).toBe('anonymous');
      expect(entry.before).toBeNull();
      expect(entry.after).toBeNull();
      expect(entry.metadata.source).toBe('editor');
    });
  });

  describe('logChange', () => {
    it('should log a change successfully', async () => {
      const changeData = {
        sessionId: 'session-123',
        action: 'edit',
        sectionId: 'section-789'
      };

      mockS3Client.send.mockResolvedValue({});

      const entry = await changeLogService.logChange(changeData);

      expect(entry).toBeDefined();
      expect(entry.sessionId).toBe('session-123');
      expect(entry.action).toBe('edit');

      // Should store in memory
      expect(window.changeLogCache.has('session_session-123')).toBe(true);
      expect(window.changeLogCache.get('session_session-123')).toContain(entry);
    });

    it('should handle S3 persistence errors gracefully', async () => {
      const changeData = {
        sessionId: 'session-123',
        action: 'edit'
      };

      mockS3Client.send.mockRejectedValue(new Error('S3 error'));
      
      // Should not throw error even if S3 fails
      const entry = await changeLogService.logChange(changeData);
      expect(entry).toBeDefined();
    });

    it('should notify listeners when change is logged', async () => {
      const listener = jest.fn();
      changeLogService.addListener(listener);

      const changeData = {
        sessionId: 'session-123',
        action: 'edit'
      };

      mockS3Client.send.mockResolvedValue({});

      const entry = await changeLogService.logChange(changeData);

      expect(listener).toHaveBeenCalledWith('change-logged', entry);
    });
  });

  describe('getChangeLog', () => {
    beforeEach(() => {
      // Setup memory cache with test data
      window.changeLogCache = new Map();
      const sessionKey = 'session_session-123';
      window.changeLogCache.set(sessionKey, [
        {
          id: 'entry-1',
          sessionId: 'session-123',
          userId: 'user-1',
          action: 'create',
          timestamp: '2023-01-01T10:00:00Z',
          sectionId: 'section-1'
        },
        {
          id: 'entry-2',
          sessionId: 'session-123',
          userId: 'user-2',
          action: 'edit',
          timestamp: '2023-01-01T11:00:00Z',
          sectionId: 'section-2'
        },
        {
          id: 'entry-3',
          sessionId: 'session-123',
          userId: 'user-1',
          action: 'delete',
          timestamp: '2023-01-01T12:00:00Z',
          sectionId: 'section-1'
        }
      ]);
    });

    it('should return change log entries from memory', async () => {
      const entries = await changeLogService.getChangeLog('session-123');

      expect(entries).toHaveLength(3);
      expect(entries[0].id).toBe('entry-1');
      expect(entries[1].id).toBe('entry-2');
      expect(entries[2].id).toBe('entry-3');
    });

    it('should filter entries by action', async () => {
      const entries = await changeLogService.getChangeLog('session-123', {
        action: 'edit'
      });

      expect(entries).toHaveLength(1);
      expect(entries[0].action).toBe('edit');
    });

    it('should filter entries by userId', async () => {
      const entries = await changeLogService.getChangeLog('session-123', {
        userId: 'user-1'
      });

      expect(entries).toHaveLength(2);
      expect(entries.every(entry => entry.userId === 'user-1')).toBe(true);
    });

    it('should filter entries by date range', async () => {
      const entries = await changeLogService.getChangeLog('session-123', {
        startDate: '2023-01-01T10:30:00Z',
        endDate: '2023-01-01T11:30:00Z'
      });

      expect(entries).toHaveLength(1);
      expect(entries[0].id).toBe('entry-2');
    });

    it('should apply pagination', async () => {
      const entries = await changeLogService.getChangeLog('session-123', {
        limit: 2,
        offset: 1
      });

      expect(entries).toHaveLength(2);
      expect(entries[0].id).toBe('entry-2');
      expect(entries[1].id).toBe('entry-3');
    });

    it('should fallback to S3 when memory cache is empty', async () => {
      delete window.changeLogCache;

      mockS3Client.send
        .mockResolvedValueOnce({
          Contents: [
            { Key: 'change-logs/session-123/entry-1.json' }
          ]
        })
        .mockResolvedValueOnce({
          Body: {
            transformToString: () => Promise.resolve(JSON.stringify({
              id: 'entry-1',
              sessionId: 'session-123',
              action: 'create',
              timestamp: '2023-01-01T10:00:00Z'
            }))
          }
        });

      const entries = await changeLogService.getChangeLog('session-123');

      expect(entries).toHaveLength(1);
      expect(entries[0].id).toBe('entry-1');
    });
  });

  describe('getChangeStatistics', () => {
    beforeEach(() => {
      // Setup memory cache with test data
      window.changeLogCache = new Map();
      const sessionKey = 'session_session-123';
      window.changeLogCache.set(sessionKey, [
        {
          id: 'entry-1',
          sessionId: 'session-123',
          userId: 'user-1',
          action: 'create',
          timestamp: '2023-01-01T10:00:00Z',
          sectionId: 'section-1'
        },
        {
          id: 'entry-2',
          sessionId: 'session-123',
          userId: 'user-2',
          action: 'edit',
          timestamp: '2023-01-01T11:00:00Z',
          sectionId: 'section-2'
        },
        {
          id: 'entry-3',
          sessionId: 'session-123',
          userId: 'user-1',
          action: 'edit',
          timestamp: '2023-01-01T12:00:00Z',
          sectionId: 'section-1'
        }
      ]);
    });

    it('should calculate statistics correctly', async () => {
      const stats = await changeLogService.getChangeStatistics('session-123');

      expect(stats.totalChanges).toBe(3);
      expect(stats.changesByAction).toEqual({
        create: 1,
        edit: 2
      });
      expect(stats.changesByUser).toEqual({
        'user-1': 2,
        'user-2': 1
      });
      expect(stats.changesBySection).toEqual({
        'section-1': 2,
        'section-2': 1
      });
      expect(stats.timeRange.start).toBe('2023-01-01T10:00:00Z');
      expect(stats.timeRange.end).toBe('2023-01-01T12:00:00Z');
    });
  });

  describe('memory management', () => {
    it('should limit memory cache size', async () => {
      const sessionKey = 'session_session-123';
      
      // Add more than 1000 entries
      for (let i = 0; i < 1200; i++) {
        await changeLogService.storeChangeInMemory({
          id: `entry-${i}`,
          sessionId: 'session-123',
          userId: 'user-1',
          action: 'edit',
          timestamp: new Date().toISOString()
        });
      }

      const entries = window.changeLogCache.get(sessionKey);
      expect(entries.length).toBe(1000);
      expect(entries[0].id).toBe('entry-200'); // First 200 should be removed
    });
  });

  describe('event listeners', () => {
    it('should add and remove listeners', () => {
      const listener1 = jest.fn();
      const listener2 = jest.fn();

      changeLogService.addListener(listener1);
      changeLogService.addListener(listener2);

      expect(changeLogService.listeners.size).toBe(2);

      changeLogService.removeListener(listener1);
      expect(changeLogService.listeners.size).toBe(1);

      changeLogService.notifyListeners('test-event', { data: 'test' });
      expect(listener1).not.toHaveBeenCalled();
      expect(listener2).toHaveBeenCalledWith('test-event', { data: 'test' });
    });

    it('should handle listener errors gracefully', () => {
      const errorListener = jest.fn(() => {
        throw new Error('Listener error');
      });
      const normalListener = jest.fn();

      changeLogService.addListener(errorListener);
      changeLogService.addListener(normalListener);

      // Should not throw error
      expect(() => {
        changeLogService.notifyListeners('test-event', {});
      }).not.toThrow();

      expect(normalListener).toHaveBeenCalled();
    });
  });

  describe('validation', () => {
    it('should validate change log entry structure', () => {
      expect(() => {
        changeLogService.validateChangeLogEntry({});
      }).toThrow('Missing required field: id');

      expect(() => {
        changeLogService.validateChangeLogEntry({
          id: 'test-id',
          sessionId: 'session-123',
          userId: 'user-1',
          timestamp: '2023-01-01T10:00:00Z',
          action: 'invalid-action'
        });
      }).toThrow('Invalid action: invalid-action');

      expect(() => {
        changeLogService.validateChangeLogEntry({
          id: 'test-id',
          sessionId: 'session-123',
          userId: 'user-1',
          timestamp: '2023-01-01T10:00:00Z',
          action: 'edit'
        });
      }).not.toThrow();
    });
  });

  describe('clearChangeLog', () => {
    it('should clear memory cache for session', async () => {
      // Setup cache
      window.changeLogCache = new Map();
      window.changeLogCache.set('session_session-123', [{ id: 'entry-1' }]);

      const listener = jest.fn();
      changeLogService.addListener(listener);

      await changeLogService.clearChangeLog('session-123');

      expect(window.changeLogCache.has('session_session-123')).toBe(false);
      expect(listener).toHaveBeenCalledWith('change-log-cleared', { sessionId: 'session-123' });
    });
  });
});