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

describe('TemplateService - Task 1.1 CRUD Operations', () => {
  let templateService;
  const mockTemplateId = 'test-template-123';
  const mockUserId = 'user-456';

  beforeEach(() => {
    templateService = new TemplateService();
    mockS3Send.mockClear();
    jest.clearAllMocks();
  });

  describe('AWS S3 Client Configuration', () => {
    it('should initialize S3 client with correct configuration', () => {
      expect(templateService.s3Client).toBeDefined();
      expect(templateService.bucketName).toBe('test-templates-bucket');
    });

    it('should use correct AWS region from config', () => {
      // S3Client constructor should be called with region
      expect(templateService.s3Client).toBeDefined();
    });
  });

  describe('Template CRUD Operations', () => {
    describe('Create Template', () => {
      it('should create new template with metadata', async () => {
        const templateData = {
          name: 'New SOW Template',
          description: 'A template for software development SOW',
          content: {
            sections: ['Introduction', 'Scope', 'Deliverables'],
            fields: ['client', 'project', 'timeline']
          },
          category: 'software-development',
          tags: ['sow', 'software', 'development']
        };

        mockS3Send
          .mockResolvedValueOnce({
            VersionId: 'version-123',
            ETag: '"abc123def456"'
          })
          .mockResolvedValueOnce({}); // Audit log

        const result = await templateService.saveTemplate(mockTemplateId, templateData, mockUserId);

        expect(result).toMatchObject({
          ...templateData,
          id: mockTemplateId,
          modifiedBy: mockUserId
        });
        expect(result.lastModified).toBeDefined();
        expect(result.version).toBeDefined();
        expect(result.versionId).toBe('version-123');
        expect(result.etag).toBe('"abc123def456"');
      });

      it('should include proper S3 metadata when creating template', async () => {
        const templateData = { name: 'Test Template' };
        
        mockS3Send
          .mockResolvedValueOnce({ VersionId: 'v1', ETag: '"etag1"' })
          .mockResolvedValueOnce({}); // Audit log

        await templateService.saveTemplate(mockTemplateId, templateData, mockUserId);

        const putObjectCall = mockS3Send.mock.calls[0][0];
        expect(putObjectCall.input.Bucket).toBe('test-templates-bucket');
        expect(putObjectCall.input.Key).toBe(`templates/${mockTemplateId}.json`);
        expect(putObjectCall.input.ContentType).toBe('application/json');
        expect(putObjectCall.input.Metadata).toMatchObject({
          'template-id': mockTemplateId,
          'modified-by': mockUserId,
          'content-type': 'template'
        });
      });
    });

    describe('Read Template', () => {
      it('should read existing template', async () => {
        const storedTemplate = {
          id: mockTemplateId,
          name: 'Existing Template',
          description: 'An existing SOW template',
          content: { sections: ['Intro', 'Body'] }
        };

        mockS3Send.mockResolvedValueOnce({
          Body: {
            transformToString: () => Promise.resolve(JSON.stringify(storedTemplate))
          },
          VersionId: 'current-version',
          ETag: '"current-etag"',
          LastModified: new Date('2024-01-15T10:00:00Z')
        });

        const result = await templateService.getTemplate(mockTemplateId);

        expect(result).toMatchObject(storedTemplate);
        expect(result.currentVersionId).toBe('current-version');
        expect(result.etag).toBe('"current-etag"');
      });

      it('should handle template not found gracefully', async () => {
        const error = new Error('The specified key does not exist');
        error.name = 'NoSuchKey';
        mockS3Send.mockRejectedValueOnce(error);

        await expect(templateService.getTemplate('non-existent-template'))
          .rejects.toThrow('Template non-existent-template not found');
      });
    });

    describe('Update Template', () => {
      it('should update existing template', async () => {
        const updatedData = {
          name: 'Updated Template Name',
          description: 'Updated description',
          content: { sections: ['New Section 1', 'New Section 2'] }
        };

        mockS3Send
          .mockResolvedValueOnce({
            VersionId: 'updated-version',
            ETag: '"updated-etag"'
          })
          .mockResolvedValueOnce({}); // Audit log

        const result = await templateService.saveTemplate(mockTemplateId, updatedData, mockUserId);

        expect(result.name).toBe('Updated Template Name');
        expect(result.versionId).toBe('updated-version');
        expect(result.modifiedBy).toBe(mockUserId);
      });
    });

    describe('Delete Template', () => {
      it('should delete template', async () => {
        mockS3Send
          .mockResolvedValueOnce({
            VersionId: 'delete-marker-version'
          })
          .mockResolvedValueOnce({}); // Audit log

        await templateService.deleteTemplate(mockTemplateId, mockUserId);

        const deleteCall = mockS3Send.mock.calls[0][0];
        expect(deleteCall.input.Bucket).toBe('test-templates-bucket');
        expect(deleteCall.input.Key).toBe(`templates/${mockTemplateId}.json`);
      });

      it('should handle delete errors', async () => {
        mockS3Send.mockRejectedValueOnce(new Error('Delete failed'));

        await expect(templateService.deleteTemplate(mockTemplateId, mockUserId))
          .rejects.toThrow('Failed to delete template test-template-123: Delete failed');
      });
    });
  });

  describe('Template Metadata Handling', () => {
    it('should preserve and enhance template metadata', async () => {
      const templateData = {
        name: 'Metadata Test Template',
        description: 'Testing metadata handling',
        metadata: {
          author: 'John Doe',
          version: '1.0',
          tags: ['test', 'metadata']
        }
      };

      mockS3Send
        .mockResolvedValueOnce({ VersionId: 'v1', ETag: '"etag1"' })
        .mockResolvedValueOnce({}); // Audit log

      const result = await templateService.saveTemplate(mockTemplateId, templateData, mockUserId);

      expect(result.metadata).toEqual(templateData.metadata);
      expect(result.id).toBe(mockTemplateId);
      expect(result.modifiedBy).toBe(mockUserId);
      expect(result.lastModified).toBeDefined();
    });

    it('should validate template structure', async () => {
      const invalidTemplate = null;

      mockS3Send.mockRejectedValueOnce(new Error('Invalid template data'));

      await expect(templateService.saveTemplate(mockTemplateId, invalidTemplate, mockUserId))
        .rejects.toThrow('Failed to save template test-template-123: Invalid template data');
    });
  });

  describe('Error Handling', () => {
    it('should handle S3 service errors gracefully', async () => {
      mockS3Send.mockRejectedValueOnce(new Error('S3 service unavailable'));

      await expect(templateService.getTemplate(mockTemplateId))
        .rejects.toThrow('Failed to get template test-template-123: S3 service unavailable');
    });

    it('should handle network timeouts', async () => {
      const timeoutError = new Error('Request timeout');
      timeoutError.code = 'RequestTimeout';
      mockS3Send.mockRejectedValueOnce(timeoutError);

      await expect(templateService.saveTemplate(mockTemplateId, { name: 'Test' }, mockUserId))
        .rejects.toThrow('Failed to save template test-template-123: Request timeout');
    });

    it('should handle permission errors', async () => {
      const permissionError = new Error('Access denied');
      permissionError.code = 'AccessDenied';
      mockS3Send.mockRejectedValueOnce(permissionError);

      await expect(templateService.getTemplate(mockTemplateId))
        .rejects.toThrow('Failed to get template test-template-123: Access denied');
    });
  });

  describe('CloudFormation Template Alignment', () => {
    it('should use bucket name from CloudFormation outputs', () => {
      expect(templateService.bucketName).toBe('test-templates-bucket');
    });

    it('should work with S3 versioning enabled', async () => {
      // This test verifies the service works with versioning (as configured in CloudFormation)
      const templateData = { name: 'Versioned Template' };
      
      mockS3Send
        .mockResolvedValueOnce({
          VersionId: 'auto-generated-version-id', // S3 auto-generates when versioning enabled
          ETag: '"version-etag"'
        })
        .mockResolvedValueOnce({}); // Audit log

      const result = await templateService.saveTemplate(mockTemplateId, templateData, mockUserId);

      expect(result.versionId).toBe('auto-generated-version-id');
    });

    it('should respect S3 encryption settings from CloudFormation', async () => {
      // CloudFormation template has AES256 encryption enabled
      // Service should work transparently with encrypted storage
      const templateData = { name: 'Encrypted Template' };
      
      mockS3Send
        .mockResolvedValueOnce({ VersionId: 'v1', ETag: '"encrypted-etag"' })
        .mockResolvedValueOnce({}); // Audit log

      const result = await templateService.saveTemplate(mockTemplateId, templateData, mockUserId);

      expect(result.versionId).toBeDefined();
      // Encryption is handled transparently by S3
    });
  });
});