import { SemanticSearchService } from '../SemanticSearchService.js';
import { BedrockEmbeddingService } from '../BedrockEmbeddingService.js';
import { VectorStorageService } from '../VectorStorageService.js';

// Mock the dependencies
jest.mock('../BedrockEmbeddingService.js');
jest.mock('../VectorStorageService.js');

describe('SemanticSearchService', () => {
  let service;
  let mockEmbeddingService;
  let mockVectorStorage;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();

    // Mock BedrockEmbeddingService
    mockEmbeddingService = {
      generateEmbedding: jest.fn(),
      generateBatchEmbeddings: jest.fn(),
      getModelInfo: jest.fn().mockReturnValue({
        model: 'amazon.titan-embed-text-v1',
        expectedDimensions: 1536
      }),
      embeddingModel: 'amazon.titan-embed-text-v1'
    };

    // Mock VectorStorageService
    mockVectorStorage = {
      storeVector: jest.fn(),
      storeBatchVectors: jest.fn(),
      getVector: jest.fn(),
      findSimilarVectors: jest.fn(),
      deleteVector: jest.fn(),
      getStorageStats: jest.fn()
    };

    // Setup constructor mocks
    BedrockEmbeddingService.mockImplementation(() => mockEmbeddingService);
    VectorStorageService.mockImplementation(() => mockVectorStorage);

    // Create service instance
    service = new SemanticSearchService({
      bucketName: 'test-embeddings-bucket'
    });
  });

  describe('constructor', () => {
    it('should initialize with default configuration', () => {
      expect(service.config.defaultLimit).toBe(10);
      expect(service.config.defaultThreshold).toBe(0.7);
      expect(service.config.cacheEnabled).toBe(true);
      expect(service.searchCache).toBeDefined();
    });

    it('should accept custom configuration', () => {
      const customService = new SemanticSearchService({
        bucketName: 'custom-bucket',
        defaultLimit: 20,
        defaultThreshold: 0.8,
        cacheEnabled: false
      });

      expect(customService.config.defaultLimit).toBe(20);
      expect(customService.config.defaultThreshold).toBe(0.8);
      expect(customService.config.cacheEnabled).toBe(false);
    });
  });

  describe('indexContent', () => {
    it('should index content successfully', async () => {
      const mockEmbedding = [0.1, 0.2, 0.3, 0.4, 0.5];
      const mockStorageKey = 'vectors/test-doc.vec';

      mockEmbeddingService.generateEmbedding.mockResolvedValue(mockEmbedding);
      mockVectorStorage.storeVector.mockResolvedValue(mockStorageKey);

      const result = await service.indexContent('test-doc', 'This is test content', {
        title: 'Test Document'
      });

      expect(result).toBe(mockStorageKey);
      expect(mockEmbeddingService.generateEmbedding).toHaveBeenCalledWith('This is test content');
      expect(mockVectorStorage.storeVector).toHaveBeenCalledWith(
        'test-doc',
        mockEmbedding,
        expect.objectContaining({
          title: 'Test Document',
          originalContent: 'This is test content',
          contentLength: 20, // 'This is test content'.length
          contentType: 'text',
          embeddingModel: 'amazon.titan-embed-text-v1'
        })
      );
    });

    it('should throw error for invalid input', async () => {
      await expect(service.indexContent('', 'content')).rejects.toThrow('ID and content are required');
      await expect(service.indexContent('id', '')).rejects.toThrow('ID and content are required');
    });

    it('should handle embedding generation errors', async () => {
      mockEmbeddingService.generateEmbedding.mockRejectedValue(new Error('Embedding failed'));

      await expect(service.indexContent('test-doc', 'content')).rejects.toThrow('Failed to index content');
    });

    it('should clear search cache after indexing', async () => {
      const mockEmbedding = [0.1, 0.2, 0.3];
      mockEmbeddingService.generateEmbedding.mockResolvedValue(mockEmbedding);
      mockVectorStorage.storeVector.mockResolvedValue('key');

      // Add something to cache
      service.searchCache.set('test', { results: [], timestamp: Date.now() });
      expect(service.searchCache.size).toBe(1);

      await service.indexContent('test-doc', 'content');

      expect(service.searchCache.size).toBe(0);
    });
  });

  describe('indexBatchContent', () => {
    it('should index multiple documents successfully', async () => {
      const documents = [
        { id: 'doc1', content: 'Content 1', metadata: { title: 'Doc 1' } },
        { id: 'doc2', content: 'Content 2', metadata: { title: 'Doc 2' } }
      ];
      const mockEmbeddings = [[0.1, 0.2], [0.3, 0.4]];
      const mockStorageKeys = ['key1', 'key2'];

      mockEmbeddingService.generateBatchEmbeddings.mockResolvedValue(mockEmbeddings);
      mockVectorStorage.storeBatchVectors.mockResolvedValue(mockStorageKeys);

      const results = await service.indexBatchContent(documents);

      expect(results).toEqual(mockStorageKeys);
      expect(mockEmbeddingService.generateBatchEmbeddings).toHaveBeenCalledWith(['Content 1', 'Content 2']);
      expect(mockVectorStorage.storeBatchVectors).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'doc1',
            vector: [0.1, 0.2],
            metadata: expect.objectContaining({ title: 'Doc 1' })
          }),
          expect.objectContaining({
            id: 'doc2',
            vector: [0.3, 0.4],
            metadata: expect.objectContaining({ title: 'Doc 2' })
          })
        ])
      );
    });

    it('should handle empty documents array', async () => {
      await expect(service.indexBatchContent([])).rejects.toThrow('Documents array is required');
    });
  });

  describe('search', () => {
    it('should perform semantic search successfully', async () => {
      const mockQueryEmbedding = [0.1, 0.2, 0.3];
      const mockSimilarVectors = [
        {
          id: 'doc1',
          similarity: 0.9,
          metadata: {
            originalContent: 'Test content 1',
            contentLength: 14,
            contentType: 'text',
            indexedAt: '2023-01-01T00:00:00Z'
          }
        },
        {
          id: 'doc2',
          similarity: 0.8,
          metadata: {
            originalContent: 'Test content 2',
            contentLength: 14,
            contentType: 'text',
            indexedAt: '2023-01-02T00:00:00Z'
          }
        }
      ];

      mockEmbeddingService.generateEmbedding.mockResolvedValue(mockQueryEmbedding);
      mockVectorStorage.findSimilarVectors.mockResolvedValue(mockSimilarVectors);

      const results = await service.search('test query');

      expect(results).toHaveLength(2);
      expect(results[0]).toEqual(
        expect.objectContaining({
          id: 'doc1',
          similarity: 0.9,
          score: 0.9,
          content: 'Test content 1'
        })
      );
      expect(mockEmbeddingService.generateEmbedding).toHaveBeenCalledWith('test query');
      expect(mockVectorStorage.findSimilarVectors).toHaveBeenCalledWith(
        mockQueryEmbedding,
        expect.objectContaining({
          limit: 10,
          threshold: 0.7,
          includeMetadata: true
        })
      );
    });

    it('should use cache for repeated searches', async () => {
      const mockQueryEmbedding = [0.1, 0.2, 0.3];
      const mockResults = [{ id: 'doc1', similarity: 0.9, metadata: {} }];

      mockEmbeddingService.generateEmbedding.mockResolvedValue(mockQueryEmbedding);
      mockVectorStorage.findSimilarVectors.mockResolvedValue(mockResults);

      // First search
      await service.search('test query');
      expect(mockEmbeddingService.generateEmbedding).toHaveBeenCalledTimes(1);

      // Second search (should use cache)
      await service.search('test query');
      expect(mockEmbeddingService.generateEmbedding).toHaveBeenCalledTimes(1); // Not called again
    });

    it('should handle search with custom options', async () => {
      const mockQueryEmbedding = [0.1, 0.2, 0.3];
      mockEmbeddingService.generateEmbedding.mockResolvedValue(mockQueryEmbedding);
      mockVectorStorage.findSimilarVectors.mockResolvedValue([]);

      await service.search('test query', {
        limit: 5,
        threshold: 0.8,
        includeContent: false,
        filters: { category: 'documents' }
      });

      expect(mockVectorStorage.findSimilarVectors).toHaveBeenCalledWith(
        mockQueryEmbedding,
        expect.objectContaining({
          limit: 5,
          threshold: 0.8,
          includeMetadata: true,
          filters: { category: 'documents' }
        })
      );
    });

    it('should throw error for invalid query', async () => {
      await expect(service.search('')).rejects.toThrow('Search query is required');
      await expect(service.search(null)).rejects.toThrow('Search query is required');
    });
  });

  describe('enhancedSearch', () => {
    it('should perform enhanced search with suggestions', async () => {
      const mockQueryEmbedding = [0.1, 0.2, 0.3];
      const mockResults = [
        {
          id: 'doc1',
          similarity: 0.9,
          metadata: {
            originalContent: 'This is a test document about machine learning',
            contentLength: 45
          }
        }
      ];

      mockEmbeddingService.generateEmbedding.mockResolvedValue(mockQueryEmbedding);
      mockVectorStorage.findSimilarVectors.mockResolvedValue(mockResults);

      const result = await service.enhancedSearch('machine learning');

      expect(result).toHaveProperty('query', 'machine learning');
      expect(result).toHaveProperty('results');
      expect(result).toHaveProperty('suggestions');
      expect(result).toHaveProperty('metrics');
      expect(result.results).toHaveLength(1);
      expect(Array.isArray(result.suggestions)).toBe(true);
    });

    it('should expand search with lower threshold for few results', async () => {
      const mockQueryEmbedding = [0.1, 0.2, 0.3];
      
      // First call returns few results
      mockVectorStorage.findSimilarVectors
        .mockResolvedValueOnce([{ id: 'doc1', similarity: 0.8, metadata: {} }])
        .mockResolvedValueOnce([
          { id: 'doc1', similarity: 0.8, metadata: {} },
          { id: 'doc2', similarity: 0.6, metadata: {} }
        ]);

      mockEmbeddingService.generateEmbedding.mockResolvedValue(mockQueryEmbedding);

      const result = await service.enhancedSearch('test query', { limit: 10 });

      expect(mockVectorStorage.findSimilarVectors).toHaveBeenCalledTimes(2);
      expect(result.results).toHaveLength(2);
    });
  });

  describe('findSimilarDocuments', () => {
    it('should find similar documents successfully', async () => {
      const mockVector = [0.1, 0.2, 0.3];
      const mockMetadata = { title: 'Reference Doc' };
      const mockSimilarVectors = [
        { id: 'ref-doc', similarity: 1.0, metadata: mockMetadata },
        { id: 'similar-doc', similarity: 0.9, metadata: { title: 'Similar Doc' } }
      ];

      mockVectorStorage.getVector.mockResolvedValue({
        vector: mockVector,
        metadata: mockMetadata
      });
      mockVectorStorage.findSimilarVectors.mockResolvedValue(mockSimilarVectors);

      const results = await service.findSimilarDocuments('ref-doc');

      expect(results).toHaveLength(1); // Reference doc should be filtered out
      expect(results[0].id).toBe('similar-doc');
      expect(mockVectorStorage.getVector).toHaveBeenCalledWith('ref-doc');
      expect(mockVectorStorage.findSimilarVectors).toHaveBeenCalledWith(
        mockVector,
        expect.objectContaining({
          limit: 11, // +1 to account for self-filtering
          threshold: 0.7
        })
      );
    });

    it('should throw error for missing document ID', async () => {
      await expect(service.findSimilarDocuments('')).rejects.toThrow('Document ID is required');
    });
  });

  describe('removeFromIndex', () => {
    it('should remove document from index successfully', async () => {
      mockVectorStorage.deleteVector.mockResolvedValue();

      await service.removeFromIndex('test-doc');

      expect(mockVectorStorage.deleteVector).toHaveBeenCalledWith('test-doc');
    });

    it('should clear cache after removal', async () => {
      mockVectorStorage.deleteVector.mockResolvedValue();
      
      // Add something to cache
      service.searchCache.set('test', { results: [], timestamp: Date.now() });
      expect(service.searchCache.size).toBe(1);

      await service.removeFromIndex('test-doc');

      expect(service.searchCache.size).toBe(0);
    });

    it('should throw error for missing document ID', async () => {
      await expect(service.removeFromIndex('')).rejects.toThrow('Document ID is required');
    });
  });

  describe('getIndexStats', () => {
    it('should return index statistics', async () => {
      const mockStorageStats = {
        totalVectors: 100,
        averageDimensions: 1536
      };

      mockVectorStorage.getStorageStats.mockResolvedValue(mockStorageStats);

      const stats = await service.getIndexStats();

      expect(stats).toEqual(
        expect.objectContaining({
          totalDocuments: 100,
          averageDimensions: 1536,
          embeddingModel: 'amazon.titan-embed-text-v1',
          expectedDimensions: 1536,
          cacheSize: 0
        })
      );
    });
  });

  describe('bulkOperations', () => {
    it('should perform bulk operations successfully', async () => {
      const operations = [
        { type: 'index', id: 'doc1', content: 'Content 1', metadata: {} },
        { type: 'remove', id: 'doc2' },
        { type: 'search', query: 'test query', options: {} }
      ];

      mockEmbeddingService.generateEmbedding.mockResolvedValue([0.1, 0.2]);
      mockVectorStorage.storeVector.mockResolvedValue('key1');
      mockVectorStorage.deleteVector.mockResolvedValue();
      mockVectorStorage.findSimilarVectors.mockResolvedValue([]);

      const results = await service.bulkOperations(operations);

      expect(results).toHaveLength(3);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(true);
      expect(results[2].success).toBe(true);
    });

    it('should handle operation failures gracefully', async () => {
      const operations = [
        { type: 'index', id: 'doc1', content: 'Content 1', metadata: {} },
        { type: 'invalid', id: 'doc2' }
      ];

      mockEmbeddingService.generateEmbedding.mockResolvedValue([0.1, 0.2]);
      mockVectorStorage.storeVector.mockResolvedValue('key1');

      const results = await service.bulkOperations(operations);

      expect(results).toHaveLength(2);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(false);
      expect(results[1].error).toContain('Unknown operation type');
    });

    it('should handle empty operations array', async () => {
      await expect(service.bulkOperations([])).rejects.toThrow('Operations array is required');
    });
  });

  describe('helper methods', () => {
    describe('buildCacheKey', () => {
      it('should build consistent cache keys', () => {
        const key1 = service.buildCacheKey('test query', { limit: 10, threshold: 0.7 });
        const key2 = service.buildCacheKey('test query', { limit: 10, threshold: 0.7 });
        const key3 = service.buildCacheKey('test query', { limit: 5, threshold: 0.7 });

        expect(key1).toBe(key2);
        expect(key1).not.toBe(key3);
      });
    });

    describe('sortResults', () => {
      it('should sort results by similarity descending', () => {
        const results = [
          { id: 'doc1', similarity: 0.7 },
          { id: 'doc2', similarity: 0.9 },
          { id: 'doc3', similarity: 0.8 }
        ];

        const sorted = service.sortResults(results, 'similarity', 'desc');

        expect(sorted[0].id).toBe('doc2');
        expect(sorted[1].id).toBe('doc3');
        expect(sorted[2].id).toBe('doc1');
      });

      it('should sort results by date ascending', () => {
        const results = [
          { id: 'doc1', indexedAt: '2023-01-03T00:00:00Z' },
          { id: 'doc2', indexedAt: '2023-01-01T00:00:00Z' },
          { id: 'doc3', indexedAt: '2023-01-02T00:00:00Z' }
        ];

        const sorted = service.sortResults(results, 'date', 'asc');

        expect(sorted[0].id).toBe('doc2');
        expect(sorted[1].id).toBe('doc3');
        expect(sorted[2].id).toBe('doc1');
      });
    });

    describe('generateSearchSuggestions', () => {
      it('should generate suggestions for no results', () => {
        const suggestions = service.generateSearchSuggestions([], 'test query');

        expect(suggestions).toContain('Try using different keywords');
        expect(suggestions).toContain('Check spelling and try again');
      });

      it('should generate suggestions for few results', () => {
        const results = [
          { id: 'doc1', similarity: 0.8, content: 'test content' }
        ];

        const suggestions = service.generateSearchSuggestions(results, 'test query');

        expect(suggestions).toContain('Try using broader search terms');
      });

      it('should generate term-based suggestions for good results', () => {
        const results = [
          { id: 'doc1', similarity: 0.9, content: 'machine learning algorithms' },
          { id: 'doc2', similarity: 0.8, content: 'deep learning neural networks' },
          { id: 'doc3', similarity: 0.7, content: 'artificial intelligence machine learning' }
        ];

        const suggestions = service.generateSearchSuggestions(results, 'AI');

        expect(suggestions.length).toBeGreaterThan(0);
        expect(suggestions[0]).toContain('Try searching for:');
      });
    });

    describe('analyzeResultQuality', () => {
      it('should analyze quality for no results', () => {
        const metrics = service.analyzeResultQuality([]);

        expect(metrics.averageSimilarity).toBe(0);
        expect(metrics.qualityScore).toBe(0);
        expect(metrics.distribution).toBe('no_results');
      });

      it('should analyze quality for good results', () => {
        const results = [
          { similarity: 0.9 },
          { similarity: 0.8 },
          { similarity: 0.7 }
        ];

        const metrics = service.analyzeResultQuality(results);

        expect(metrics.averageSimilarity).toBeCloseTo(0.8, 1);
        expect(metrics.maxSimilarity).toBe(0.9);
        expect(metrics.minSimilarity).toBe(0.7);
        expect(metrics.qualityScore).toBeGreaterThan(0);
        expect(metrics.resultCount).toBe(3);
      });

      it('should identify highly specific results', () => {
        const results = [
          { similarity: 0.95 },
          { similarity: 0.92 }
        ];

        const metrics = service.analyzeResultQuality(results);

        expect(metrics.distribution).toBe('highly_specific');
      });

      it('should identify low relevance results', () => {
        const results = [
          { similarity: 0.5 },
          { similarity: 0.4 },
          { similarity: 0.3 }
        ];

        const metrics = service.analyzeResultQuality(results);

        expect(metrics.distribution).toBe('low_relevance');
      });
    });

    describe('cache management', () => {
      it('should clear search cache', () => {
        service.searchCache.set('test', { results: [], timestamp: Date.now() });
        expect(service.searchCache.size).toBe(1);

        service.clearSearchCache();

        expect(service.searchCache.size).toBe(0);
      });

      it('should return cache statistics', () => {
        service.searchCache.set('test', { results: [], timestamp: Date.now() });

        const stats = service.getCacheStats();

        expect(stats.size).toBe(1);
        expect(stats.enabled).toBe(true);
        expect(stats.ttl).toBe(300000);
      });
    });
  });

  describe('error handling', () => {
    it('should handle embedding service errors', async () => {
      mockEmbeddingService.generateEmbedding.mockRejectedValue(new Error('Embedding error'));

      await expect(service.search('test query')).rejects.toThrow('Failed to perform search');
    });

    it('should handle vector storage errors', async () => {
      mockEmbeddingService.generateEmbedding.mockResolvedValue([0.1, 0.2]);
      mockVectorStorage.findSimilarVectors.mockRejectedValue(new Error('Storage error'));

      await expect(service.search('test query')).rejects.toThrow('Failed to perform search');
    });

    it('should handle cache expiration', async () => {
      const mockQueryEmbedding = [0.1, 0.2, 0.3];
      const mockResults = [{ id: 'doc1', similarity: 0.9, metadata: {} }];

      mockEmbeddingService.generateEmbedding.mockResolvedValue(mockQueryEmbedding);
      mockVectorStorage.findSimilarVectors.mockResolvedValue(mockResults);

      // Add expired cache entry
      service.searchCache.set('test query:{"limit":null,"threshold":null,"filters":null,"sortBy":null,"sortOrder":null}', {
        results: [],
        timestamp: Date.now() - 400000 // Expired
      });

      await service.search('test query');

      // Should have called the services since cache was expired
      expect(mockEmbeddingService.generateEmbedding).toHaveBeenCalled();
      expect(mockVectorStorage.findSimilarVectors).toHaveBeenCalled();
    });
  });
});