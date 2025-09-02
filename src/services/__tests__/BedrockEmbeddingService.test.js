import { BedrockEmbeddingService } from '../BedrockEmbeddingService.js';
import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { TextEncoder, TextDecoder } from 'util';

// Mock AWS SDK
jest.mock('@aws-sdk/client-bedrock-runtime');

// Setup TextEncoder/TextDecoder for Node.js environment
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

describe('BedrockEmbeddingService', () => {
  let service;
  let mockClient;
  let mockSend;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Mock the client
    mockSend = jest.fn();
    mockClient = {
      send: mockSend
    };
    
    BedrockRuntimeClient.mockImplementation(() => mockClient);
    
    // Create service instance
    service = new BedrockEmbeddingService();
  });

  describe('constructor', () => {
    it('should initialize with default configuration', () => {
      expect(service.embeddingModel).toBe('amazon.titan-embed-text-v1');
      expect(service.config.maxChunkSize).toBe(8000);
      expect(service.config.chunkOverlap).toBe(200);
      expect(service.config.batchSize).toBe(10);
    });

    it('should accept custom configuration', () => {
      const customService = new BedrockEmbeddingService({
        model: 'cohere.embed-english-v3',
        maxChunkSize: 4000,
        chunkOverlap: 100,
        batchSize: 5
      });

      expect(customService.embeddingModel).toBe('cohere.embed-english-v3');
      expect(customService.config.maxChunkSize).toBe(4000);
      expect(customService.config.chunkOverlap).toBe(100);
      expect(customService.config.batchSize).toBe(5);
    });
  });

  describe('generateEmbedding', () => {
    it('should generate embedding for valid text input', async () => {
      const mockEmbedding = [0.1, 0.2, 0.3, 0.4, 0.5];
      const mockResponse = {
        body: new TextEncoder().encode(JSON.stringify({
          embedding: mockEmbedding
        }))
      };

      mockSend.mockResolvedValue(mockResponse);

      const result = await service.generateEmbedding('test text');

      expect(result).toEqual(mockEmbedding);
      expect(mockSend).toHaveBeenCalledWith(expect.any(InvokeModelCommand));
    });

    it('should handle Cohere model response format', async () => {
      const cohereService = new BedrockEmbeddingService({
        model: 'cohere.embed-english-v3'
      });
      
      const mockEmbedding = [0.1, 0.2, 0.3, 0.4, 0.5];
      const mockResponse = {
        body: new TextEncoder().encode(JSON.stringify({
          embeddings: [mockEmbedding]
        }))
      };

      mockSend.mockResolvedValue(mockResponse);

      const result = await cohereService.generateEmbedding('test text');

      expect(result).toEqual(mockEmbedding);
    });

    it('should throw error for invalid input', async () => {
      await expect(service.generateEmbedding('')).rejects.toThrow('Text input is required');
      await expect(service.generateEmbedding(null)).rejects.toThrow('Text input is required');
      await expect(service.generateEmbedding(123)).rejects.toThrow('Text input is required');
    });

    it('should handle API errors gracefully', async () => {
      mockSend.mockRejectedValue(new Error('API Error'));

      await expect(service.generateEmbedding('test text')).rejects.toThrow('Failed to generate embedding');
    });
  });

  describe('generateBatchEmbeddings', () => {
    it('should generate embeddings for multiple texts', async () => {
      const mockEmbedding1 = [0.1, 0.2, 0.3];
      const mockEmbedding2 = [0.4, 0.5, 0.6];
      
      mockSend
        .mockResolvedValueOnce({
          body: new TextEncoder().encode(JSON.stringify({ embedding: mockEmbedding1 }))
        })
        .mockResolvedValueOnce({
          body: new TextEncoder().encode(JSON.stringify({ embedding: mockEmbedding2 }))
        });

      const result = await service.generateBatchEmbeddings(['text1', 'text2']);

      expect(result).toEqual([mockEmbedding1, mockEmbedding2]);
      expect(mockSend).toHaveBeenCalledTimes(2);
    });

    it('should handle empty array input', async () => {
      await expect(service.generateBatchEmbeddings([])).rejects.toThrow('Texts must be a non-empty array');
    });

    it('should process large batches in chunks', async () => {
      const texts = Array(25).fill('test text'); // 25 texts, batch size is 10
      const mockEmbedding = [0.1, 0.2, 0.3];
      
      mockSend.mockResolvedValue({
        body: new TextEncoder().encode(JSON.stringify({ embedding: mockEmbedding }))
      });

      const result = await service.generateBatchEmbeddings(texts);

      expect(result).toHaveLength(25);
      expect(mockSend).toHaveBeenCalledTimes(25);
    });
  });

  describe('generateChunkedEmbeddings', () => {
    it('should handle text that fits in single chunk', async () => {
      const shortText = 'This is a short text';
      const mockEmbedding = [0.1, 0.2, 0.3];
      
      mockSend.mockResolvedValue({
        body: new TextEncoder().encode(JSON.stringify({ embedding: mockEmbedding }))
      });

      const result = await service.generateChunkedEmbeddings(shortText);

      expect(result).toHaveLength(1);
      expect(result[0].chunk).toBe(shortText);
      expect(result[0].embedding).toEqual(mockEmbedding);
      expect(result[0].metadata.index).toBe(0);
    });

    it('should chunk large text appropriately', async () => {
      const largeText = 'A'.repeat(10000); // Text larger than maxChunkSize
      const mockEmbedding = [0.1, 0.2, 0.3];
      
      mockSend.mockResolvedValue({
        body: new TextEncoder().encode(JSON.stringify({ embedding: mockEmbedding }))
      });

      const result = await service.generateChunkedEmbeddings(largeText);

      expect(result.length).toBeGreaterThan(1);
      expect(result[0].metadata.index).toBe(0);
      expect(result[1].metadata.index).toBe(1);
    });

    it('should handle chunk processing errors gracefully', async () => {
      const text = 'test text';
      
      mockSend.mockRejectedValue(new Error('API Error'));

      const result = await service.generateChunkedEmbeddings(text);

      expect(result).toHaveLength(1);
      expect(result[0].embedding).toBeNull();
      expect(result[0].metadata.error).toBe('Failed to generate embedding: API Error');
    });
  });

  describe('preprocessText', () => {
    it('should clean and normalize text', () => {
      const dirtyText = '  This   has    extra   spaces  \n\n  and  newlines  ';
      const result = service.preprocessText(dirtyText);
      
      expect(result).toBe('This has extra spaces and newlines');
    });

    it('should remove special characters', () => {
      const textWithSpecials = 'Hello @#$% world! How are you?';
      const result = service.preprocessText(textWithSpecials);
      
      expect(result).toBe('Hello  world! How are you?');
    });

    it('should truncate long text', () => {
      const longText = 'A'.repeat(10000);
      const result = service.preprocessText(longText);
      
      expect(result.length).toBeLessThanOrEqual(service.config.maxChunkSize);
    });

    it('should handle empty input', () => {
      expect(service.preprocessText('')).toBe('');
      expect(service.preprocessText(null)).toBe('');
      expect(service.preprocessText(undefined)).toBe('');
    });
  });

  describe('chunkText', () => {
    it('should return single chunk for short text', () => {
      const shortText = 'This is a short text';
      const chunks = service.chunkText(shortText);
      
      expect(chunks).toHaveLength(1);
      expect(chunks[0].text).toBe(shortText);
      expect(chunks[0].startPosition).toBe(0);
      expect(chunks[0].endPosition).toBe(shortText.length);
    });

    it('should create multiple chunks for long text', () => {
      const longText = 'A'.repeat(10000);
      const chunks = service.chunkText(longText);
      
      expect(chunks.length).toBeGreaterThan(1);
      expect(chunks[0].startPosition).toBe(0);
      expect(chunks[chunks.length - 1].endPosition).toBe(longText.length);
    });

    it('should create overlapping chunks', () => {
      const text = 'A'.repeat(10000);
      const chunks = service.chunkText(text);
      
      if (chunks.length > 1) {
        // Check that there's overlap between consecutive chunks
        const chunk1End = chunks[0].endPosition;
        const chunk2Start = chunks[1].startPosition;
        expect(chunk1End).toBeGreaterThan(chunk2Start);
      }
    });

    it('should prefer sentence boundaries for chunking', () => {
      const text = 'First sentence. Second sentence. ' + 'A'.repeat(8000) + '. Final sentence.';
      const chunks = service.chunkText(text);
      
      expect(chunks.length).toBeGreaterThan(1);
      // First chunk should try to end at a sentence boundary if possible
      // Since we have sentences at the beginning, it should break there
      const firstChunk = chunks[0].text;
      expect(firstChunk.includes('First sentence.')).toBe(true);
    });
  });

  describe('validateEmbedding', () => {
    it('should validate correct embedding', () => {
      const validEmbedding = [0.1, 0.2, 0.3, 0.4, 0.5];
      const result = service.validateEmbedding(validEmbedding);
      
      expect(result.isValid).toBe(true);
      expect(result.dimensions).toBe(5);
      expect(result.magnitude).toBeCloseTo(0.7416, 3);
    });

    it('should reject invalid embeddings', () => {
      expect(service.validateEmbedding([]).isValid).toBe(false);
      expect(service.validateEmbedding(null).isValid).toBe(false);
      expect(service.validateEmbedding([NaN, 0.1, 0.2]).isValid).toBe(false);
      expect(service.validateEmbedding([Infinity, 0.1, 0.2]).isValid).toBe(false);
    });

    it('should calculate embedding statistics', () => {
      const embedding = [1, 2, 3, 4, 5];
      const result = service.validateEmbedding(embedding);
      
      expect(result.isValid).toBe(true);
      expect(result.mean).toBe(3);
      expect(result.variance).toBe(2);
      expect(result.standardDeviation).toBeCloseTo(1.414, 3);
    });
  });

  describe('buildEmbeddingPayload', () => {
    it('should build Titan payload correctly', () => {
      const payload = service.buildEmbeddingPayload('test text');
      
      expect(payload).toEqual({
        inputText: 'test text',
        dimensions: 1536,
        normalize: true
      });
    });

    it('should build Cohere payload correctly', () => {
      const cohereService = new BedrockEmbeddingService({
        model: 'cohere.embed-english-v3'
      });
      
      const payload = cohereService.buildEmbeddingPayload('test text');
      
      expect(payload).toEqual({
        texts: ['test text'],
        input_type: 'search_document',
        embedding_types: ['float']
      });
    });

    it('should throw error for unsupported model', () => {
      const unsupportedService = new BedrockEmbeddingService({
        model: 'unsupported.model'
      });
      
      expect(() => {
        unsupportedService.buildEmbeddingPayload('test text');
      }).toThrow('Unsupported embedding model');
    });
  });

  describe('getModelInfo', () => {
    it('should return model information', () => {
      const info = service.getModelInfo();
      
      expect(info).toEqual({
        model: 'amazon.titan-embed-text-v1',
        maxChunkSize: 8000,
        chunkOverlap: 200,
        batchSize: 10,
        expectedDimensions: 1536
      });
    });

    it('should return correct dimensions for Cohere model', () => {
      const cohereService = new BedrockEmbeddingService({
        model: 'cohere.embed-english-v3'
      });
      
      const info = cohereService.getModelInfo();
      expect(info.expectedDimensions).toBe(1024);
    });
  });

  describe('delay', () => {
    it('should delay execution', async () => {
      const start = Date.now();
      await service.delay(100);
      const end = Date.now();
      
      expect(end - start).toBeGreaterThanOrEqual(90); // Allow some variance
    });
  });
});