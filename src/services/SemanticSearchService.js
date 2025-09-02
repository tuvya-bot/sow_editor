import { BedrockEmbeddingService } from './BedrockEmbeddingService.js';
import { VectorStorageService } from './VectorStorageService.js';
import AWS_CONFIG from '../config/aws-config.js';

/**
 * SemanticSearchService provides high-level semantic search functionality
 * Combines embedding generation and vector storage for complete search capabilities
 */
export class SemanticSearchService {
  constructor(options = {}) {
    // Initialize embedding service
    this.embeddingService = new BedrockEmbeddingService({
      model: options.embeddingModel || AWS_CONFIG.bedrock.models.titanEmbed,
      maxChunkSize: options.maxChunkSize || 8000,
      chunkOverlap: options.chunkOverlap || 200,
      batchSize: options.batchSize || 10
    });

    // Initialize vector storage service
    this.vectorStorage = new VectorStorageService({
      bucketName: options.bucketName || AWS_CONFIG.buckets.embeddings,
      keyPrefix: options.keyPrefix || 'vectors/',
      metadataPrefix: options.metadataPrefix || 'metadata/',
      indexPrefix: options.indexPrefix || 'indexes/'
    });

    // Configuration for search functionality
    this.config = {
      defaultLimit: options.defaultLimit || 10,
      defaultThreshold: options.defaultThreshold || 0.7,
      maxResults: options.maxResults || 100,
      cacheEnabled: options.cacheEnabled !== false,
      cacheTTL: options.cacheTTL || 300000, // 5 minutes
      ...options
    };

    // Simple in-memory cache for search results
    this.searchCache = new Map();
  }

  /**
   * Index a document or text content for semantic search
   * @param {string} id - Unique identifier for the content
   * @param {string} content - Text content to index
   * @param {Object} metadata - Additional metadata
   * @returns {Promise<string>} - Storage key
   */
  async indexContent(id, content, metadata = {}) {
    if (!id || !content) {
      throw new Error('ID and content are required for indexing');
    }

    try {
      // Generate embedding for the content
      const embedding = await this.embeddingService.generateEmbedding(content);

      // Prepare metadata with content information
      const enrichedMetadata = {
        ...metadata,
        originalContent: content.substring(0, 1000), // Store first 1000 chars for preview
        contentLength: content.length,
        contentType: metadata.contentType || 'text',
        indexedAt: new Date().toISOString(),
        embeddingModel: this.embeddingService.embeddingModel
      };

      // Store vector and metadata
      const storageKey = await this.vectorStorage.storeVector(id, embedding, enrichedMetadata);

      // Clear search cache since we have new content
      this.clearSearchCache();

      return storageKey;
    } catch (error) {
      console.error('Error indexing content:', error);
      throw new Error(`Failed to index content: ${error.message}`);
    }
  }

  /**
   * Index multiple documents in batch
   * @param {Array<{id: string, content: string, metadata: Object}>} documents
   * @returns {Promise<Array<string>>} - Array of storage keys
   */
  async indexBatchContent(documents) {
    if (!Array.isArray(documents) || documents.length === 0) {
      throw new Error('Documents array is required and must not be empty');
    }

    try {
      // Generate embeddings for all documents
      const contents = documents.map(doc => doc.content);
      const embeddings = await this.embeddingService.generateBatchEmbeddings(contents);

      // Prepare vectors for batch storage
      const vectors = documents.map((doc, index) => ({
        id: doc.id,
        vector: embeddings[index],
        metadata: {
          ...doc.metadata,
          originalContent: doc.content.substring(0, 1000),
          contentLength: doc.content.length,
          contentType: doc.metadata?.contentType || 'text',
          indexedAt: new Date().toISOString(),
          embeddingModel: this.embeddingService.embeddingModel
        }
      }));

      // Store all vectors
      const storageKeys = await this.vectorStorage.storeBatchVectors(vectors);

      // Clear search cache
      this.clearSearchCache();

      return storageKeys;
    } catch (error) {
      console.error('Error batch indexing content:', error);
      throw new Error(`Failed to batch index content: ${error.message}`);
    }
  }

  /**
   * Search for similar content using semantic similarity
   * @param {string} query - Search query text
   * @param {Object} options - Search options
   * @returns {Promise<Array<Object>>} - Search results with similarity scores
   */
  async search(query, options = {}) {
    if (!query || typeof query !== 'string') {
      throw new Error('Search query is required and must be a string');
    }

    const {
      limit = this.config.defaultLimit,
      threshold = this.config.defaultThreshold,
      includeContent = true,
      filters = {},
      sortBy = 'similarity',
      sortOrder = 'desc'
    } = options;

    try {
      // Check cache first
      const cacheKey = this.buildCacheKey(query, options);
      if (this.config.cacheEnabled && this.searchCache.has(cacheKey)) {
        const cached = this.searchCache.get(cacheKey);
        if (Date.now() - cached.timestamp < this.config.cacheTTL) {
          return cached.results;
        } else {
          this.searchCache.delete(cacheKey);
        }
      }

      // Generate embedding for the query
      const queryEmbedding = await this.embeddingService.generateEmbedding(query);

      // Find similar vectors
      const similarVectors = await this.vectorStorage.findSimilarVectors(queryEmbedding, {
        limit: Math.min(limit, this.config.maxResults),
        threshold,
        includeMetadata: true,
        filters
      });

      // Process and format results
      const results = similarVectors.map(result => ({
        id: result.id,
        similarity: result.similarity,
        score: result.similarity, // Alias for compatibility
        metadata: result.metadata,
        content: includeContent ? result.metadata?.originalContent : undefined,
        contentLength: result.metadata?.contentLength,
        contentType: result.metadata?.contentType,
        indexedAt: result.metadata?.indexedAt
      }));

      // Apply additional sorting if needed
      const sortedResults = this.sortResults(results, sortBy, sortOrder);

      // Cache the results
      if (this.config.cacheEnabled) {
        this.searchCache.set(cacheKey, {
          results: sortedResults,
          timestamp: Date.now()
        });
      }

      return sortedResults;
    } catch (error) {
      console.error('Error performing semantic search:', error);
      throw new Error(`Failed to perform search: ${error.message}`);
    }
  }

  /**
   * Search with automatic query expansion and refinement
   * @param {string} query - Original search query
   * @param {Object} options - Search options
   * @returns {Promise<Object>} - Enhanced search results with suggestions
   */
  async enhancedSearch(query, options = {}) {
    if (!query) {
      throw new Error('Search query is required');
    }

    try {
      // Perform initial search
      const initialResults = await this.search(query, options);

      // If we have few results, try with lower threshold
      let expandedResults = initialResults;
      if (initialResults.length < (options.limit || this.config.defaultLimit) / 2) {
        const lowerThreshold = Math.max(0.5, (options.threshold || this.config.defaultThreshold) - 0.2);
        expandedResults = await this.search(query, {
          ...options,
          threshold: lowerThreshold
        });
      }

      // Generate search suggestions based on results
      const suggestions = this.generateSearchSuggestions(expandedResults, query);

      // Analyze result quality
      const qualityMetrics = this.analyzeResultQuality(expandedResults);

      return {
        query,
        results: expandedResults,
        suggestions,
        metrics: qualityMetrics,
        searchOptions: options
      };
    } catch (error) {
      console.error('Error performing enhanced search:', error);
      throw new Error(`Failed to perform enhanced search: ${error.message}`);
    }
  }

  /**
   * Find similar documents to a given document ID
   * @param {string} documentId - ID of the reference document
   * @param {Object} options - Search options
   * @returns {Promise<Array<Object>>} - Similar documents
   */
  async findSimilarDocuments(documentId, options = {}) {
    if (!documentId) {
      throw new Error('Document ID is required');
    }

    try {
      // Get the reference document's vector
      const { vector, metadata } = await this.vectorStorage.getVector(documentId);

      // Find similar vectors
      const similarVectors = await this.vectorStorage.findSimilarVectors(vector, {
        limit: (options.limit || this.config.defaultLimit) + 1, // +1 to exclude self
        threshold: options.threshold || this.config.defaultThreshold,
        includeMetadata: true,
        filters: options.filters || {}
      });

      // Filter out the reference document itself
      const filteredResults = similarVectors
        .filter(result => result.id !== documentId)
        .slice(0, options.limit || this.config.defaultLimit);

      // Format results
      return filteredResults.map(result => ({
        id: result.id,
        similarity: result.similarity,
        metadata: result.metadata,
        content: options.includeContent ? result.metadata?.originalContent : undefined
      }));
    } catch (error) {
      console.error('Error finding similar documents:', error);
      throw new Error(`Failed to find similar documents: ${error.message}`);
    }
  }

  /**
   * Remove content from the search index
   * @param {string} id - Document ID to remove
   * @returns {Promise<void>}
   */
  async removeFromIndex(id) {
    if (!id) {
      throw new Error('Document ID is required');
    }

    try {
      await this.vectorStorage.deleteVector(id);
      this.clearSearchCache();
    } catch (error) {
      console.error('Error removing from index:', error);
      throw new Error(`Failed to remove from index: ${error.message}`);
    }
  }

  /**
   * Get search index statistics
   * @returns {Promise<Object>} - Index statistics
   */
  async getIndexStats() {
    try {
      const storageStats = await this.vectorStorage.getStorageStats();
      const embeddingInfo = this.embeddingService.getModelInfo();

      return {
        totalDocuments: storageStats.totalVectors,
        averageDimensions: storageStats.averageDimensions,
        embeddingModel: embeddingInfo.model,
        expectedDimensions: embeddingInfo.expectedDimensions,
        cacheSize: this.searchCache.size,
        lastUpdated: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error getting index stats:', error);
      throw new Error(`Failed to get index stats: ${error.message}`);
    }
  }

  /**
   * Perform bulk operations on the search index
   * @param {Array<Object>} operations - Array of operations to perform
   * @returns {Promise<Array<Object>>} - Results of operations
   */
  async bulkOperations(operations) {
    if (!Array.isArray(operations) || operations.length === 0) {
      throw new Error('Operations array is required and must not be empty');
    }

    const results = [];

    for (const operation of operations) {
      try {
        let result;
        switch (operation.type) {
          case 'index':
            result = await this.indexContent(operation.id, operation.content, operation.metadata);
            break;
          case 'remove':
            await this.removeFromIndex(operation.id);
            result = { success: true };
            break;
          case 'search':
            result = await this.search(operation.query, operation.options);
            break;
          default:
            throw new Error(`Unknown operation type: ${operation.type}`);
        }

        results.push({
          operation: operation.type,
          id: operation.id || operation.query,
          success: true,
          result
        });
      } catch (error) {
        results.push({
          operation: operation.type,
          id: operation.id || operation.query,
          success: false,
          error: error.message
        });
      }
    }

    return results;
  }

  // Private helper methods

  /**
   * Build cache key for search results
   * @param {string} query - Search query
   * @param {Object} options - Search options
   * @returns {string} - Cache key
   */
  buildCacheKey(query, options) {
    const optionsStr = JSON.stringify({
      limit: options.limit,
      threshold: options.threshold,
      filters: options.filters,
      sortBy: options.sortBy,
      sortOrder: options.sortOrder
    });
    return `${query}:${optionsStr}`;
  }

  /**
   * Sort search results by specified criteria
   * @param {Array<Object>} results - Search results
   * @param {string} sortBy - Sort field
   * @param {string} sortOrder - Sort order (asc/desc)
   * @returns {Array<Object>} - Sorted results
   */
  sortResults(results, sortBy, sortOrder) {
    const sortMultiplier = sortOrder === 'desc' ? -1 : 1;

    return results.sort((a, b) => {
      let aValue, bValue;

      switch (sortBy) {
        case 'similarity':
        case 'score':
          aValue = a.similarity;
          bValue = b.similarity;
          break;
        case 'date':
        case 'indexedAt':
          aValue = new Date(a.indexedAt || 0);
          bValue = new Date(b.indexedAt || 0);
          break;
        case 'contentLength':
          aValue = a.contentLength || 0;
          bValue = b.contentLength || 0;
          break;
        default:
          return 0;
      }

      if (aValue < bValue) return -1 * sortMultiplier;
      if (aValue > bValue) return 1 * sortMultiplier;
      return 0;
    });
  }

  /**
   * Generate search suggestions based on results
   * @param {Array<Object>} results - Search results
   * @param {string} originalQuery - Original search query
   * @returns {Array<string>} - Search suggestions
   */
  generateSearchSuggestions(results, originalQuery) {
    const suggestions = [];

    if (results.length === 0) {
      suggestions.push('Try using different keywords');
      suggestions.push('Check spelling and try again');
      suggestions.push('Use more general terms');
    } else if (results.length < 3) {
      suggestions.push('Try using broader search terms');
      suggestions.push('Remove specific details from your query');
    } else {
      // Extract common terms from high-scoring results
      const commonTerms = this.extractCommonTerms(results.slice(0, 3));
      if (commonTerms.length > 0) {
        suggestions.push(`Try searching for: ${commonTerms.slice(0, 3).join(', ')}`);
      }
    }

    return suggestions;
  }

  /**
   * Extract common terms from search results
   * @param {Array<Object>} results - Search results
   * @returns {Array<string>} - Common terms
   */
  extractCommonTerms(results) {
    const termCounts = {};

    results.forEach(result => {
      if (result.content) {
        const words = result.content
          .toLowerCase()
          .replace(/[^\w\s]/g, '')
          .split(/\s+/)
          .filter(word => word.length > 3);

        words.forEach(word => {
          termCounts[word] = (termCounts[word] || 0) + 1;
        });
      }
    });

    return Object.entries(termCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([term]) => term);
  }

  /**
   * Analyze the quality of search results
   * @param {Array<Object>} results - Search results
   * @returns {Object} - Quality metrics
   */
  analyzeResultQuality(results) {
    if (results.length === 0) {
      return {
        averageSimilarity: 0,
        maxSimilarity: 0,
        minSimilarity: 0,
        qualityScore: 0,
        distribution: 'no_results'
      };
    }

    const similarities = results.map(r => r.similarity);
    const averageSimilarity = similarities.reduce((sum, sim) => sum + sim, 0) / similarities.length;
    const maxSimilarity = Math.max(...similarities);
    const minSimilarity = Math.min(...similarities);

    // Calculate quality score based on average similarity and result count
    const qualityScore = (averageSimilarity * 0.7) + (Math.min(results.length / 10, 1) * 0.3);

    // Determine distribution pattern
    let distribution = 'normal';
    if (maxSimilarity > 0.9 && results.length < 5) {
      distribution = 'highly_specific';
    } else if (averageSimilarity < 0.6) {
      distribution = 'low_relevance';
    } else if (maxSimilarity - minSimilarity < 0.1) {
      distribution = 'uniform';
    }

    return {
      averageSimilarity,
      maxSimilarity,
      minSimilarity,
      qualityScore,
      distribution,
      resultCount: results.length
    };
  }

  /**
   * Clear the search cache
   */
  clearSearchCache() {
    this.searchCache.clear();
  }

  /**
   * Get cache statistics
   * @returns {Object} - Cache statistics
   */
  getCacheStats() {
    return {
      size: this.searchCache.size,
      enabled: this.config.cacheEnabled,
      ttl: this.config.cacheTTL
    };
  }
}

export default SemanticSearchService;