import { VectorStorageService } from '../VectorStorageService.js';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command
} from '@aws-sdk/client-s3';

// Mock AWS SDK
jest.mock('@aws-sdk/client-s3');

describe('VectorStorageService', () => {
  let service;
  let mockS3Client;
  let mockSend;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Mock the S3 client
    mockSend = jest.fn();
    mockS3Client = {
      send: mockSend
    };
    
    S3Client.mockImplementation(() => mockS3Client);
    
    // Create service instance
    service = new VectorStorageService({
      bucketName: 'test-embeddings-bucket'
    });
  });

  describe('constructor', () => {
    it('should initialize with default configuration', () => {
      expect(service.bucketName).toBe('test-embeddings-bucket');
      expect(service.config.keyPrefix).toBe('vectors/');
      expect(service.config.metadataPrefix).toBe('metadata/');
      expect(service.config.indexPrefix).toBe('indexes/');
      expect(service.config.batchSize).toBe(100);
    });

    it('should accept custom configuration', () => {
      const customService = new VectorStorageService({
        bucketName: 'custom-bucket',
        keyPrefix: 'custom-vectors/',
        metadataPrefix: 'custom-metadata/',
        batchSize: 50
      });

      expect(customService.bucketName).toBe('custom-bucket');
      expect(customService.config.keyPrefix).toBe('custom-vectors/');
      expect(customService.config.metadataPrefix).toBe('custom-metadata/');
      expect(customService.config.batchSize).toBe(50);
    });

    it('should throw error if bucket name is not provided', () => {
      expect(() => {
        new VectorStorageService({});
      }).toThrow('S3 bucket name is required');
    });
  });

  describe('storeVector', () => {
    it('should store vector and metadata successfully', async () => {
      const vector = [0.1, 0.2, 0.3, 0.4, 0.5];
      const metadata = { type: 'test', content: 'sample text' };
      
      mockSend.mockResolvedValue({ ETag: '"test-etag"' });

      const result = await service.storeVector('test-id', vector, metadata);

      expect(result).toBe('vectors/test-id.vec');
      expect(mockSend).toHaveBeenCalledTimes(4); // vector, metadata, index get, and index update
    });

    it('should throw error for invalid input', async () => {
      await expect(service.storeVector('', [0.1, 0.2])).rejects.toThrow('Valid ID and vector array are required');
      await expect(service.storeVector('test-id', [])).rejects.toThrow('Valid ID and vector array are required');
      await expect(service.storeVector('test-id', null)).rejects.toThrow('Valid ID and vector array are required');
    });

    it('should handle S3 errors gracefully', async () => {
      mockSend.mockRejectedValue(new Error('S3 Error'));

      await expect(service.storeVector('test-id', [0.1, 0.2])).rejects.toThrow('Failed to store vector');
    });
  });

  describe('getVector', () => {
    it('should retrieve vector and metadata successfully', async () => {
      const originalVector = [0.1, 0.2, 0.3, 0.4, 0.5];
      const metadata = { type: 'test', content: 'sample text' };
      
      // Mock vector data (serialized as Float32Array buffer)
      const vectorBuffer = Buffer.from(new Float32Array(originalVector).buffer);
      
      // Mock metadata
      const metadataBuffer = Buffer.from(JSON.stringify(metadata));

      mockSend
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield vectorBuffer;
            }
          }
        })
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield metadataBuffer;
            }
          }
        });

      const result = await service.getVector('test-id');

      // Check vector values with floating point tolerance
      expect(result.vector).toHaveLength(originalVector.length);
      result.vector.forEach((val, i) => {
        expect(val).toBeCloseTo(originalVector[i], 5);
      });
      expect(result.metadata).toEqual(metadata);
      expect(mockSend).toHaveBeenCalledTimes(2);
    });

    it('should throw error for missing vector', async () => {
      const error = new Error('Not found');
      error.name = 'NoSuchKey';
      mockSend.mockRejectedValue(error);

      await expect(service.getVector('missing-id')).rejects.toThrow("Vector with ID 'missing-id' not found");
    });

    it('should throw error for empty ID', async () => {
      await expect(service.getVector('')).rejects.toThrow('Vector ID is required');
    });
  });

  describe('storeBatchVectors', () => {
    it('should store multiple vectors successfully', async () => {
      const vectors = [
        { id: 'vec1', vector: [0.1, 0.2], metadata: { type: 'test1' } },
        { id: 'vec2', vector: [0.3, 0.4], metadata: { type: 'test2' } }
      ];

      mockSend.mockResolvedValue({ ETag: '"test-etag"' });

      const results = await service.storeBatchVectors(vectors);

      expect(results).toHaveLength(2);
      expect(results[0]).toBe('vectors/vec1.vec');
      expect(results[1]).toBe('vectors/vec2.vec');
    });

    it('should handle empty array', async () => {
      await expect(service.storeBatchVectors([])).rejects.toThrow('Vectors array is required');
    });

    it('should process large batches in chunks', async () => {
      const vectors = Array(250).fill(null).map((_, i) => ({
        id: `vec${i}`,
        vector: [0.1, 0.2],
        metadata: { index: i }
      }));

      mockSend.mockResolvedValue({ ETag: '"test-etag"' });

      const results = await service.storeBatchVectors(vectors);

      expect(results).toHaveLength(250);
    });
  });

  describe('deleteVector', () => {
    it('should delete vector and metadata successfully', async () => {
      mockSend.mockResolvedValue({});

      await service.deleteVector('test-id');

      expect(mockSend).toHaveBeenCalledTimes(3); // vector, metadata, and index removal
    });

    it('should throw error for empty ID', async () => {
      await expect(service.deleteVector('')).rejects.toThrow('Vector ID is required');
    });
  });

  describe('findSimilarVectors', () => {
    it('should find similar vectors successfully', async () => {
      const queryVector = [0.1, 0.2, 0.3];
      const storedVector1 = [0.1, 0.2, 0.3]; // Identical vector
      const storedVector2 = [0.2, 0.3, 0.4]; // Similar vector
      
      // Mock list objects response
      mockSend.mockResolvedValueOnce({
        Contents: [
          { Key: 'vectors/vec1.vec' },
          { Key: 'vectors/vec2.vec' }
        ]
      });

      // Mock get vector responses
      const vector1Buffer = Buffer.from(new Float32Array(storedVector1).buffer);
      const vector2Buffer = Buffer.from(new Float32Array(storedVector2).buffer);
      const metadata1 = { type: 'test1' };
      const metadata2 = { type: 'test2' };

      mockSend
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield vector1Buffer;
            }
          }
        })
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield Buffer.from(JSON.stringify(metadata1));
            }
          }
        })
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield vector2Buffer;
            }
          }
        })
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield Buffer.from(JSON.stringify(metadata2));
            }
          }
        });

      const results = await service.findSimilarVectors(queryVector, { limit: 2 });

      expect(results).toHaveLength(2);
      expect(results[0].id).toBe('vec1');
      expect(results[0].similarity).toBeCloseTo(1.0, 5); // Identical vectors
      expect(results[1].id).toBe('vec2');
      expect(results[1].similarity).toBeGreaterThan(0.9); // Similar vectors
    });

    it('should handle empty query vector', async () => {
      await expect(service.findSimilarVectors([])).rejects.toThrow('Valid query vector is required');
    });

    it('should apply similarity threshold', async () => {
      const queryVector = [1.0, 0.0, 0.0];
      const storedVector = [0.0, 1.0, 0.0]; // Orthogonal vector (similarity = 0)
      
      // Mock list objects response
      mockSend.mockResolvedValueOnce({
        Contents: [{ Key: 'vectors/vec1.vec' }]
      });

      // Mock get vector response
      const vectorBuffer = Buffer.from(new Float32Array(storedVector).buffer);
      const metadata = { type: 'test' };

      mockSend
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield vectorBuffer;
            }
          }
        })
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield Buffer.from(JSON.stringify(metadata));
            }
          }
        });

      const results = await service.findSimilarVectors(queryVector, { threshold: 0.5 });

      expect(results).toHaveLength(0); // Should be filtered out by threshold
    });
  });

  describe('listVectors', () => {
    it('should list vectors with metadata', async () => {
      // Mock list objects response
      mockSend.mockResolvedValueOnce({
        Contents: [
          { Key: 'vectors/vec1.vec' },
          { Key: 'vectors/vec2.vec' }
        ]
      });

      // Mock get vector responses for metadata
      const metadata1 = { type: 'test1' };
      const metadata2 = { type: 'test2' };

      mockSend
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield Buffer.from(new Float32Array([0.1, 0.2]).buffer);
            }
          }
        })
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield Buffer.from(JSON.stringify(metadata1));
            }
          }
        })
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield Buffer.from(new Float32Array([0.3, 0.4]).buffer);
            }
          }
        })
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield Buffer.from(JSON.stringify(metadata2));
            }
          }
        });

      const results = await service.listVectors({ limit: 2 });

      expect(results).toHaveLength(2);
      expect(results[0].id).toBe('vec1');
      expect(results[0].metadata).toEqual(metadata1);
      expect(results[1].id).toBe('vec2');
      expect(results[1].metadata).toEqual(metadata2);
    });
  });

  describe('getStorageStats', () => {
    it('should return storage statistics', async () => {
      // Mock list objects response
      mockSend.mockResolvedValueOnce({
        Contents: [
          { Key: 'vectors/vec1.vec' },
          { Key: 'vectors/vec2.vec' }
        ]
      });

      // Mock get vector responses for sampling
      const metadata1 = { dimensions: 128 };
      const metadata2 = { dimensions: 256 };

      mockSend
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield Buffer.from(new Float32Array(128).buffer);
            }
          }
        })
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield Buffer.from(JSON.stringify(metadata1));
            }
          }
        })
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield Buffer.from(new Float32Array(256).buffer);
            }
          }
        })
        .mockResolvedValueOnce({
          Body: {
            async *[Symbol.asyncIterator]() {
              yield Buffer.from(JSON.stringify(metadata2));
            }
          }
        });

      const stats = await service.getStorageStats();

      expect(stats.totalVectors).toBe(2);
      expect(stats.averageDimensions).toBe(192); // (128 + 256) / 2
      expect(stats.bucketName).toBe('test-embeddings-bucket');
    });
  });

  describe('helper methods', () => {
    describe('buildVectorKey', () => {
      it('should build correct vector key', () => {
        const key = service.buildVectorKey('test-id');
        expect(key).toBe('vectors/test-id.vec');
      });
    });

    describe('buildMetadataKey', () => {
      it('should build correct metadata key', () => {
        const key = service.buildMetadataKey('test-id');
        expect(key).toBe('metadata/test-id.json');
      });
    });

    describe('serializeVector and deserializeVector', () => {
      it('should serialize and deserialize vectors correctly', () => {
        const originalVector = [0.1, 0.2, 0.3, 0.4, 0.5];
        const serialized = service.serializeVector(originalVector);
        const deserialized = service.deserializeVector(serialized);

        expect(deserialized).toHaveLength(originalVector.length);
        deserialized.forEach((val, i) => {
          expect(val).toBeCloseTo(originalVector[i], 5);
        });
      });
    });

    describe('calculateMagnitude', () => {
      it('should calculate vector magnitude correctly', () => {
        const vector = [3, 4]; // 3-4-5 triangle
        const magnitude = service.calculateMagnitude(vector);
        expect(magnitude).toBeCloseTo(5, 5);
      });
    });

    describe('calculateCosineSimilarity', () => {
      it('should calculate cosine similarity correctly', () => {
        const vectorA = [1, 0, 0];
        const vectorB = [1, 0, 0]; // Identical
        const vectorC = [0, 1, 0]; // Orthogonal
        const vectorD = [-1, 0, 0]; // Opposite

        expect(service.calculateCosineSimilarity(vectorA, vectorB)).toBeCloseTo(1.0, 5);
        expect(service.calculateCosineSimilarity(vectorA, vectorC)).toBeCloseTo(0.0, 5);
        expect(service.calculateCosineSimilarity(vectorA, vectorD)).toBeCloseTo(-1.0, 5);
      });

      it('should throw error for mismatched dimensions', () => {
        expect(() => {
          service.calculateCosineSimilarity([1, 2], [1, 2, 3]);
        }).toThrow('Vectors must have the same dimensions');
      });

      it('should handle zero vectors', () => {
        const zeroVector = [0, 0, 0];
        const normalVector = [1, 2, 3];
        
        expect(service.calculateCosineSimilarity(zeroVector, normalVector)).toBe(0);
      });
    });
  });

  describe('error handling', () => {
    it('should handle S3 service errors gracefully', async () => {
      mockSend.mockRejectedValue(new Error('S3 Service Error'));

      await expect(service.storeVector('test-id', [0.1, 0.2])).rejects.toThrow('Failed to store vector');
      await expect(service.getVector('test-id')).rejects.toThrow('Failed to retrieve vector');
      await expect(service.deleteVector('test-id')).rejects.toThrow('Failed to delete vector');
    });

    it('should handle network timeouts', async () => {
      const timeoutError = new Error('Request timeout');
      timeoutError.code = 'RequestTimeout';
      mockSend.mockRejectedValue(timeoutError);

      await expect(service.findSimilarVectors([0.1, 0.2])).rejects.toThrow('Failed to find similar vectors');
    });
  });
});