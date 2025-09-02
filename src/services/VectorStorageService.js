import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  HeadObjectCommand
} from '@aws-sdk/client-s3';
import AWS_CONFIG from '../config/aws-config.js';

/**
 * VectorStorageService handles vector storage and retrieval in S3
 * Provides vector database-like functionality using S3 as the storage backend
 */
export class VectorStorageService {
  constructor(options = {}) {
    // Initialize S3 client with explicit credentials
    const credentials = {
      accessKeyId: process.env.REACT_APP_AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.REACT_APP_AWS_SECRET_ACCESS_KEY,
    };

    // Add session token if provided (for temporary credentials)
    if (process.env.REACT_APP_AWS_SESSION_TOKEN) {
      credentials.sessionToken = process.env.REACT_APP_AWS_SESSION_TOKEN;
    }

    this.s3Client = new S3Client({
      region: AWS_CONFIG.region,
      credentials: credentials,
    });

    this.bucketName = options.bucketName || AWS_CONFIG.buckets.embeddings;
    
    // Configuration for vector storage
    this.config = {
      keyPrefix: options.keyPrefix || 'vectors/',
      metadataPrefix: options.metadataPrefix || 'metadata/',
      indexPrefix: options.indexPrefix || 'indexes/',
      compressionEnabled: options.compressionEnabled !== false,
      batchSize: options.batchSize || 100,
      ...options
    };

    if (!this.bucketName) {
      throw new Error('S3 bucket name is required for vector storage');
    }
  }

  /**
   * Store a vector with associated metadata
   * @param {string} id - Unique identifier for the vector
   * @param {Array<number>} vector - The embedding vector
   * @param {Object} metadata - Associated metadata
   * @returns {Promise<string>} - Storage key
   */
  async storeVector(id, vector, metadata = {}) {
    if (!id || !Array.isArray(vector) || vector.length === 0) {
      throw new Error('Valid ID and vector array are required');
    }

    try {
      const vectorKey = this.buildVectorKey(id);
      const metadataKey = this.buildMetadataKey(id);

      // Prepare vector data for storage
      const vectorData = this.serializeVector(vector);
      
      // Prepare metadata with additional information
      const enrichedMetadata = {
        ...metadata,
        id,
        dimensions: vector.length,
        magnitude: this.calculateMagnitude(vector),
        timestamp: new Date().toISOString(),
        version: '1.0'
      };

      // Store vector and metadata in parallel
      const [vectorResult, metadataResult] = await Promise.all([
        this.putObject(vectorKey, vectorData, {
          'Content-Type': 'application/octet-stream',
          'x-vector-dimensions': vector.length.toString(),
          'x-vector-id': id
        }),
        this.putObject(metadataKey, JSON.stringify(enrichedMetadata), {
          'Content-Type': 'application/json',
          'x-vector-id': id
        })
      ]);

      // Update search index
      await this.updateSearchIndex(id, enrichedMetadata);

      return vectorKey;
    } catch (error) {
      console.error('Error storing vector:', error);
      throw new Error(`Failed to store vector: ${error.message}`);
    }
  }

  /**
   * Retrieve a vector by ID
   * @param {string} id - Vector identifier
   * @returns {Promise<{vector: Array<number>, metadata: Object}>}
   */
  async getVector(id) {
    if (!id) {
      throw new Error('Vector ID is required');
    }

    try {
      const vectorKey = this.buildVectorKey(id);
      const metadataKey = this.buildMetadataKey(id);

      // Retrieve vector and metadata in parallel
      const [vectorData, metadataData] = await Promise.all([
        this.getObject(vectorKey),
        this.getObject(metadataKey)
      ]);

      const vector = this.deserializeVector(vectorData);
      const metadata = JSON.parse(metadataData);

      return { vector, metadata };
    } catch (error) {
      if (error.name === 'NoSuchKey') {
        throw new Error(`Vector with ID '${id}' not found`);
      }
      console.error('Error retrieving vector:', error);
      throw new Error(`Failed to retrieve vector: ${error.message}`);
    }
  }

  /**
   * Store multiple vectors in batch
   * @param {Array<{id: string, vector: Array<number>, metadata: Object}>} vectors
   * @returns {Promise<Array<string>>} - Array of storage keys
   */
  async storeBatchVectors(vectors) {
    if (!Array.isArray(vectors) || vectors.length === 0) {
      throw new Error('Vectors array is required and must not be empty');
    }

    const results = [];
    const batchSize = this.config.batchSize;

    // Process in batches to avoid overwhelming S3
    for (let i = 0; i < vectors.length; i += batchSize) {
      const batch = vectors.slice(i, i + batchSize);
      const batchPromises = batch.map(({ id, vector, metadata }) =>
        this.storeVector(id, vector, metadata)
      );

      try {
        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults);
      } catch (error) {
        console.error(`Error processing batch ${i / batchSize + 1}:`, error);
        throw error;
      }
    }

    return results;
  }

  /**
   * Delete a vector and its metadata
   * @param {string} id - Vector identifier
   * @returns {Promise<void>}
   */
  async deleteVector(id) {
    if (!id) {
      throw new Error('Vector ID is required');
    }

    try {
      const vectorKey = this.buildVectorKey(id);
      const metadataKey = this.buildMetadataKey(id);

      // Delete vector and metadata in parallel
      await Promise.all([
        this.deleteObject(vectorKey),
        this.deleteObject(metadataKey)
      ]);

      // Remove from search index
      await this.removeFromSearchIndex(id);
    } catch (error) {
      console.error('Error deleting vector:', error);
      throw new Error(`Failed to delete vector: ${error.message}`);
    }
  }

  /**
   * Find similar vectors using cosine similarity
   * @param {Array<number>} queryVector - Vector to find similarities for
   * @param {Object} options - Search options
   * @returns {Promise<Array<{id: string, similarity: number, metadata: Object}>>}
   */
  async findSimilarVectors(queryVector, options = {}) {
    if (!Array.isArray(queryVector) || queryVector.length === 0) {
      throw new Error('Valid query vector is required');
    }

    const {
      limit = 10,
      threshold = 0.0,
      includeMetadata = true,
      filters = {}
    } = options;

    try {
      // Get all vector IDs from the search index
      const vectorIds = await this.getAllVectorIds(filters);
      
      if (vectorIds.length === 0) {
        return [];
      }

      // Calculate similarities
      const similarities = [];
      const batchSize = this.config.batchSize;

      for (let i = 0; i < vectorIds.length; i += batchSize) {
        const batch = vectorIds.slice(i, i + batchSize);
        const batchPromises = batch.map(async (id) => {
          try {
            const { vector, metadata } = await this.getVector(id);
            const similarity = this.calculateCosineSimilarity(queryVector, vector);
            
            if (similarity >= threshold) {
              return {
                id,
                similarity,
                metadata: includeMetadata ? metadata : undefined
              };
            }
            return null;
          } catch (error) {
            console.warn(`Error processing vector ${id}:`, error);
            return null;
          }
        });

        const batchResults = await Promise.all(batchPromises);
        similarities.push(...batchResults.filter(result => result !== null));
      }

      // Sort by similarity and limit results
      return similarities
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, limit);
    } catch (error) {
      console.error('Error finding similar vectors:', error);
      throw new Error(`Failed to find similar vectors: ${error.message}`);
    }
  }

  /**
   * List all vectors with optional filtering
   * @param {Object} options - Listing options
   * @returns {Promise<Array<{id: string, metadata: Object}>>}
   */
  async listVectors(options = {}) {
    const { limit = 100, prefix = '', filters = {} } = options;

    try {
      const vectorIds = await this.getAllVectorIds(filters, prefix);
      const limitedIds = vectorIds.slice(0, limit);

      const results = [];
      for (const id of limitedIds) {
        try {
          const { metadata } = await this.getVector(id);
          results.push({ id, metadata });
        } catch (error) {
          console.warn(`Error retrieving metadata for vector ${id}:`, error);
        }
      }

      return results;
    } catch (error) {
      console.error('Error listing vectors:', error);
      throw new Error(`Failed to list vectors: ${error.message}`);
    }
  }

  /**
   * Get storage statistics
   * @returns {Promise<Object>} - Storage statistics
   */
  async getStorageStats() {
    try {
      const vectorIds = await this.getAllVectorIds();
      const totalVectors = vectorIds.length;

      // Sample a few vectors to get dimension statistics
      const sampleSize = Math.min(10, totalVectors);
      const sampleIds = vectorIds.slice(0, sampleSize);
      
      let totalDimensions = 0;
      let dimensionCounts = {};

      for (const id of sampleIds) {
        try {
          const { metadata } = await this.getVector(id);
          const dimensions = metadata.dimensions || 0;
          totalDimensions += dimensions;
          dimensionCounts[dimensions] = (dimensionCounts[dimensions] || 0) + 1;
        } catch (error) {
          console.warn(`Error sampling vector ${id}:`, error);
        }
      }

      return {
        totalVectors,
        averageDimensions: sampleSize > 0 ? totalDimensions / sampleSize : 0,
        dimensionDistribution: dimensionCounts,
        bucketName: this.bucketName,
        keyPrefix: this.config.keyPrefix
      };
    } catch (error) {
      console.error('Error getting storage stats:', error);
      throw new Error(`Failed to get storage stats: ${error.message}`);
    }
  }

  // Private helper methods

  /**
   * Build S3 key for vector storage
   * @param {string} id - Vector identifier
   * @returns {string} - S3 key
   */
  buildVectorKey(id) {
    return `${this.config.keyPrefix}${id}.vec`;
  }

  /**
   * Build S3 key for metadata storage
   * @param {string} id - Vector identifier
   * @returns {string} - S3 key
   */
  buildMetadataKey(id) {
    return `${this.config.metadataPrefix}${id}.json`;
  }

  /**
   * Build S3 key for search index
   * @returns {string} - S3 key
   */
  buildIndexKey() {
    return `${this.config.indexPrefix}search-index.json`;
  }

  /**
   * Serialize vector for storage
   * @param {Array<number>} vector - Vector to serialize
   * @returns {Buffer} - Serialized vector
   */
  serializeVector(vector) {
    // Convert to Float32Array for efficient storage
    const float32Array = new Float32Array(vector);
    return Buffer.from(float32Array.buffer);
  }

  /**
   * Deserialize vector from storage
   * @param {Buffer} data - Serialized vector data
   * @returns {Array<number>} - Deserialized vector
   */
  deserializeVector(data) {
    const float32Array = new Float32Array(data.buffer, data.byteOffset, data.byteLength / 4);
    return Array.from(float32Array);
  }

  /**
   * Calculate vector magnitude
   * @param {Array<number>} vector - Input vector
   * @returns {number} - Vector magnitude
   */
  calculateMagnitude(vector) {
    return Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
  }

  /**
   * Calculate cosine similarity between two vectors
   * @param {Array<number>} vectorA - First vector
   * @param {Array<number>} vectorB - Second vector
   * @returns {number} - Cosine similarity (-1 to 1)
   */
  calculateCosineSimilarity(vectorA, vectorB) {
    if (vectorA.length !== vectorB.length) {
      throw new Error('Vectors must have the same dimensions');
    }

    let dotProduct = 0;
    let magnitudeA = 0;
    let magnitudeB = 0;

    for (let i = 0; i < vectorA.length; i++) {
      dotProduct += vectorA[i] * vectorB[i];
      magnitudeA += vectorA[i] * vectorA[i];
      magnitudeB += vectorB[i] * vectorB[i];
    }

    magnitudeA = Math.sqrt(magnitudeA);
    magnitudeB = Math.sqrt(magnitudeB);

    if (magnitudeA === 0 || magnitudeB === 0) {
      return 0;
    }

    return dotProduct / (magnitudeA * magnitudeB);
  }

  /**
   * Put object to S3
   * @param {string} key - S3 key
   * @param {Buffer|string} body - Object body
   * @param {Object} metadata - Object metadata
   * @returns {Promise<Object>} - S3 response
   */
  async putObject(key, body, metadata = {}) {
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: body,
      Metadata: metadata
    });

    return await this.s3Client.send(command);
  }

  /**
   * Get object from S3
   * @param {string} key - S3 key
   * @returns {Promise<Buffer>} - Object body
   */
  async getObject(key) {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: key
    });

    const response = await this.s3Client.send(command);
    
    // Convert stream to buffer
    const chunks = [];
    for await (const chunk of response.Body) {
      chunks.push(chunk);
    }
    
    return Buffer.concat(chunks);
  }

  /**
   * Delete object from S3
   * @param {string} key - S3 key
   * @returns {Promise<Object>} - S3 response
   */
  async deleteObject(key) {
    const command = new DeleteObjectCommand({
      Bucket: this.bucketName,
      Key: key
    });

    return await this.s3Client.send(command);
  }

  /**
   * List objects in S3 with prefix
   * @param {string} prefix - Key prefix
   * @returns {Promise<Array<string>>} - Array of keys
   */
  async listObjects(prefix) {
    const command = new ListObjectsV2Command({
      Bucket: this.bucketName,
      Prefix: prefix
    });

    const response = await this.s3Client.send(command);
    return (response.Contents || []).map(obj => obj.Key);
  }

  /**
   * Get all vector IDs from storage
   * @param {Object} filters - Optional filters
   * @param {string} prefix - Optional prefix filter
   * @returns {Promise<Array<string>>} - Array of vector IDs
   */
  async getAllVectorIds(filters = {}, prefix = '') {
    try {
      const vectorKeys = await this.listObjects(this.config.keyPrefix + prefix);
      return vectorKeys
        .filter(key => key.endsWith('.vec'))
        .map(key => {
          const filename = key.split('/').pop();
          return filename.replace('.vec', '');
        });
    } catch (error) {
      console.error('Error getting vector IDs:', error);
      // For critical errors like timeouts, we should propagate them
      if (error.code === 'RequestTimeout' || error.name === 'TimeoutError') {
        throw error;
      }
      return [];
    }
  }

  /**
   * Update search index with new vector metadata
   * @param {string} id - Vector ID
   * @param {Object} metadata - Vector metadata
   * @returns {Promise<void>}
   */
  async updateSearchIndex(id, metadata) {
    // For now, we'll use a simple approach
    // In a production system, you might want to use a more sophisticated indexing strategy
    try {
      const indexKey = this.buildIndexKey();
      let index = {};

      // Try to get existing index
      try {
        const indexData = await this.getObject(indexKey);
        index = JSON.parse(indexData.toString());
      } catch (error) {
        // Index doesn't exist yet, start with empty index
        if (error.name !== 'NoSuchKey') {
          console.warn('Error reading search index:', error);
        }
      }

      // Update index with new entry
      index[id] = {
        dimensions: metadata.dimensions,
        timestamp: metadata.timestamp,
        tags: metadata.tags || [],
        category: metadata.category || 'default'
      };

      // Store updated index
      await this.putObject(indexKey, JSON.stringify(index), {
        'Content-Type': 'application/json',
        'x-index-version': '1.0'
      });
    } catch (error) {
      console.warn('Error updating search index:', error);
      // Don't fail the main operation if index update fails
    }
  }

  /**
   * Remove vector from search index
   * @param {string} id - Vector ID
   * @returns {Promise<void>}
   */
  async removeFromSearchIndex(id) {
    try {
      const indexKey = this.buildIndexKey();
      let index = {};

      // Try to get existing index
      try {
        const indexData = await this.getObject(indexKey);
        index = JSON.parse(indexData.toString());
      } catch (error) {
        // Index doesn't exist, nothing to remove
        return;
      }

      // Remove entry from index
      delete index[id];

      // Store updated index
      await this.putObject(indexKey, JSON.stringify(index), {
        'Content-Type': 'application/json',
        'x-index-version': '1.0'
      });
    } catch (error) {
      console.warn('Error removing from search index:', error);
      // Don't fail the main operation if index update fails
    }
  }
}

export default VectorStorageService;