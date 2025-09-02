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

describe('TemplateService - Versioning System', () => {
  let templateService;
  const mockTemplateId = 'test-template-123';
  const mockUserId = 'user-456';
  const mockVersionId = 'version-789';

  beforeEach(() => {
    templateService = new TemplateService();
    mockS3Send.mockClear();
    jest.clearAllMocks();
  });

  describe('saveTemplate', () => {
    it('should save template with version metadata', async () => {
      const templateData = {
        name: 'Test Template',
        description: 'A test template',
        content: 'Template content here'
      };

      mockS3Send
        .mockResolvedValueOnce({
          VersionId: mockVersionId,
          ETag: '"abc123"'
        })
        .mockResolvedValueOnce({}); // For audit log

      const result = await templateService.saveTemplate(mockTemplateId, templateData, mockUserId);

      expect(result).toMatchObject({
        ...templateData,
        id: mockTemplateId,
        modifiedBy: mockUserId,
        versionId: mockVersionId,
        etag: '"abc123"'
      });
      expect(result.lastModified).toBeDefined();
      expect(result.version).toBeDefined();
      expect(mockS3Send).toHaveBeenCalledTimes(2); // Template save + audit log
    });

    it('should handle save errors gracefully', async () => {
      const templateData = { name: 'Test Template' };
      mockS3Send.mockRejectedValueOnce(new Error('S3 Error'));

      await expect(
        templateService.saveTemplate(mockTemplateId, templateData, mockUserId)
      ).rejects.toThrow('Failed to save template test-template-123: S3 Error');
    });
  });

  describe('getTemplate', () => {
    const mockTemplateData = {
      id: mockTemplateId,
      name: 'Test Template',
      content: 'Template content'
    };

    it('should get latest template version', async () => {
      mockS3Send.mockResolvedValueOnce({
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify(mockTemplateData))
        },
        VersionId: mockVersionId,
        ETag: '"abc123"',
        LastModified: new Date()
      });

      const result = await templateService.getTemplate(mockTemplateId);

      expect(result).toMatchObject(mockTemplateData);
      expect(result.currentVersionId).toBe(mockVersionId);
      expect(result.etag).toBe('"abc123"');
    });

    it('should get specific template version', async () => {
      const specificVersionId = 'specific-version-123';
      mockS3Send.mockResolvedValueOnce({
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify(mockTemplateData))
        },
        VersionId: specificVersionId,
        ETag: '"def456"',
        LastModified: new Date()
      });

      const result = await templateService.getTemplate(mockTemplateId, specificVersionId);

      expect(result.currentVersionId).toBe(specificVersionId);
    });

    it('should handle template not found', async () => {
      const error = new Error('Not found');
      error.name = 'NoSuchKey';
      mockS3Send.mockRejectedValueOnce(error);

      await expect(
        templateService.getTemplate(mockTemplateId)
      ).rejects.toThrow('Template test-template-123 not found');
    });

    it('should use cache for repeated requests', async () => {
      mockS3Send.mockResolvedValueOnce({
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify(mockTemplateData))
        },
        VersionId: mockVersionId,
        ETag: '"abc123"',
        LastModified: new Date()
      });

      // First call
      await templateService.getTemplate(mockTemplateId);
      
      // Second call should use cache
      const result = await templateService.getTemplate(mockTemplateId);

      expect(mockS3Send).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject(mockTemplateData);
    });
  });

  describe('getTemplateVersions', () => {
    it('should return sorted list of template versions', async () => {
      const mockVersions = [
        {
          Key: `templates/${mockTemplateId}.json`,
          VersionId: 'version-1',
          LastModified: new Date('2024-01-01'),
          ETag: '"abc123"',
          Size: 1024,
          IsLatest: false
        },
        {
          Key: `templates/${mockTemplateId}.json`,
          VersionId: 'version-2',
          LastModified: new Date('2024-01-02'),
          ETag: '"def456"',
          Size: 1100,
          IsLatest: true
        }
      ];

      mockS3Send.mockResolvedValueOnce({
        Versions: mockVersions
      });

      const result = await templateService.getTemplateVersions(mockTemplateId);

      expect(result).toHaveLength(2);
      expect(result[0].versionId).toBe('version-2'); // Newest first
      expect(result[0].isLatest).toBe(true);
      expect(result[1].versionId).toBe('version-1');
    });

    it('should return empty array when no versions exist', async () => {
      mockS3Send.mockResolvedValueOnce({
        Versions: []
      });

      const result = await templateService.getTemplateVersions(mockTemplateId);

      expect(result).toEqual([]);
    });
  });

  describe('generateTemplateDiff', () => {
    it('should generate diff between two template versions', async () => {
      const fromTemplate = {
        id: mockTemplateId,
        name: 'Old Name',
        description: 'Old description',
        modifiedBy: 'user1',
        lastModified: '2024-01-01T00:00:00Z'
      };

      const toTemplate = {
        id: mockTemplateId,
        name: 'New Name',
        description: 'Old description',
        modifiedBy: 'user2',
        lastModified: '2024-01-02T00:00:00Z'
      };

      // Mock getTemplate calls
      mockS3Send
        .mockResolvedValueOnce({
          Body: {
            transformToString: () => Promise.resolve(JSON.stringify(fromTemplate))
          },
          VersionId: 'version-1',
          ETag: '"abc123"',
          LastModified: new Date(fromTemplate.lastModified)
        })
        .mockResolvedValueOnce({
          Body: {
            transformToString: () => Promise.resolve(JSON.stringify(toTemplate))
          },
          VersionId: 'version-2',
          ETag: '"def456"',
          LastModified: new Date(toTemplate.lastModified)
        });

      const result = await templateService.generateTemplateDiff(
        mockTemplateId,
        'version-1',
        'version-2'
      );

      expect(result.templateId).toBe(mockTemplateId);
      expect(result.fromVersion.versionId).toBe('version-1');
      expect(result.toVersion.versionId).toBe('version-2');
      expect(result.changes).toContainEqual({
        field: 'name',
        type: 'modified',
        from: 'Old Name',
        to: 'New Name'
      });
      expect(result.changes).toContainEqual({
        field: 'modifiedBy',
        type: 'modified',
        from: 'user1',
        to: 'user2'
      });
    });
  });

  describe('rollbackTemplate', () => {
    it('should rollback template to specified version', async () => {
      const targetTemplate = {
        id: mockTemplateId,
        name: 'Target Template',
        description: 'Target description',
        currentVersionId: 'target-version',
        modifiedBy: 'original-user'
      };

      // Mock getTemplate call for target version
      mockS3Send
        .mockResolvedValueOnce({
          Body: {
            transformToString: () => Promise.resolve(JSON.stringify(targetTemplate))
          },
          VersionId: 'target-version',
          ETag: '"target123"',
          LastModified: new Date()
        })
        // Mock saveTemplate call
        .mockResolvedValueOnce({
          VersionId: 'new-rollback-version',
          ETag: '"rollback123"'
        })
        // Mock audit log
        .mockResolvedValueOnce({});

      const result = await templateService.rollbackTemplate(
        mockTemplateId,
        'target-version',
        mockUserId
      );

      expect(result.rollbackInfo).toBeDefined();
      expect(result.rollbackInfo.rolledBackTo).toBe('target-version');
      expect(result.rollbackInfo.rollbackBy).toBe(mockUserId);
      expect(result.modifiedBy).toBe(mockUserId);
      expect(result.versionId).toBe('new-rollback-version');
    });
  });

  describe('deleteTemplate', () => {
    it('should delete template and create audit log', async () => {
      mockS3Send
        .mockResolvedValueOnce({
          VersionId: 'delete-version'
        })
        .mockResolvedValueOnce({}); // Audit log

      await templateService.deleteTemplate(mockTemplateId, mockUserId);

      expect(mockS3Send).toHaveBeenCalledTimes(2);
    });
  });

  describe('cache management', () => {
    it('should clear cache when template is saved', async () => {
      const templateData = { name: 'Test' };
      
      // First, populate cache
      mockS3Send.mockResolvedValueOnce({
        Body: {
          transformToString: () => Promise.resolve(JSON.stringify(templateData))
        },
        VersionId: mockVersionId,
        ETag: '"abc123"',
        LastModified: new Date()
      });

      await templateService.getTemplate(mockTemplateId);
      expect(templateService.getCacheStats().size).toBe(1);

      // Save template should clear cache
      mockS3Send
        .mockResolvedValueOnce({
          VersionId: 'new-version',
          ETag: '"new123"'
        })
        .mockResolvedValueOnce({}); // Audit log

      await templateService.saveTemplate(mockTemplateId, templateData, mockUserId);
      expect(templateService.getCacheStats().size).toBe(0);
    });

    it('should clear all cache', () => {
      templateService.cache.set('test1', { data: {}, timestamp: Date.now() });
      templateService.cache.set('test2', { data: {}, timestamp: Date.now() });
      
      expect(templateService.getCacheStats().size).toBe(2);
      
      templateService.clearCache();
      expect(templateService.getCacheStats().size).toBe(0);
    });
  });

  describe('error handling', () => {
    it('should handle S3 errors gracefully', async () => {
      mockS3Send.mockRejectedValueOnce(new Error('S3 service error'));

      await expect(
        templateService.getTemplate(mockTemplateId)
      ).rejects.toThrow('Failed to get template test-template-123: S3 service error');
    });

    it('should not fail on audit log errors', async () => {
      mockS3Send
        .mockResolvedValueOnce({
          VersionId: mockVersionId,
          ETag: '"abc123"'
        })
        .mockRejectedValueOnce(new Error('Audit log error'));

      // Should not throw despite audit log failure
      const result = await templateService.saveTemplate(
        mockTemplateId,
        { name: 'Test' },
        mockUserId
      );

      expect(result.versionId).toBe(mockVersionId);
    });
  });
});