import {
  BedrockRuntimeClient,
  InvokeModelCommand
} from '@aws-sdk/client-bedrock-runtime';
import AWS_CONFIG from '../config/aws-config.js';

/**
 * BedrockEmbeddingService handles text embedding generation using AWS Bedrock
 * Supports both Titan and Cohere embedding models for semantic analysis
 */
export class BedrockEmbeddingService {
  constructor(options = {}) {
    // Initialize Bedrock client with explicit credentials
    const credentials = {
      accessKeyId: process.env.REACT_APP_AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.REACT_APP_AWS_SECRET_ACCESS_KEY,
    };

    // Add session token if provided (for temporary credentials)
    if (process.env.REACT_APP_AWS_SESSION_TOKEN) {
      credentials.sessionToken = process.env.REACT_APP_AWS_SESSION_TOKEN;
    }

    this.client = new BedrockRuntimeClient({
      region: AWS_CONFIG.region,
      credentials: credentials,
    });

    // Default to Titan embedding model, allow override
    this.embeddingModel = options.model || AWS_CONFIG.bedrock.models.titanEmbed;
    
    // Configuration for text processing
    this.config = {
      maxChunkSize: options.maxChunkSize || 8000, // Max tokens per chunk
      chunkOverlap: options.chunkOverlap || 200,   // Overlap between chunks
      batchSize: options.batchSize || 10,          // Max embeddings per batch
      ...options
    };
  }

  /**
   * Generate embedding for a single text input
   * @param {string} text - Text to embed
   * @param {Object} options - Additional options
   * @returns {Promise<Array<number>>} - Embedding vector
   */
  async generateEmbedding(text, options = {}) {
    if (!text || typeof text !== 'string') {
      throw new Error('Text input is required and must be a string');
    }

    try {
      const preprocessedText = this.preprocessText(text);
      
      // Handle different embedding models
      const payload = this.buildEmbeddingPayload(preprocessedText, options);
      
      const command = new InvokeModelCommand({
        modelId: this.embeddingModel,
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify(payload)
      });

      const response = await this.client.send(command);
      const responseBody = JSON.parse(new TextDecoder().decode(response.body));
      
      return this.extractEmbeddingFromResponse(responseBody);
    } catch (error) {
      console.error('Error generating embedding:', error);
      throw new Error(`Failed to generate embedding: ${error.message}`);
    }
  }

  /**
   * Generate embeddings for multiple texts in batches
   * @param {Array<string>} texts - Array of texts to embed
   * @param {Object} options - Additional options
   * @returns {Promise<Array<Array<number>>>} - Array of embedding vectors
   */
  async generateBatchEmbeddings(texts, options = {}) {
    if (!Array.isArray(texts) || texts.length === 0) {
      throw new Error('Texts must be a non-empty array');
    }

    const embeddings = [];
    const batchSize = options.batchSize || this.config.batchSize;

    // Process in batches to avoid rate limits
    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      const batchPromises = batch.map(text => this.generateEmbedding(text, options));
      
      try {
        const batchResults = await Promise.all(batchPromises);
        embeddings.push(...batchResults);
        
        // Add delay between batches to respect rate limits
        if (i + batchSize < texts.length) {
          await this.delay(100); // 100ms delay between batches
        }
      } catch (error) {
        console.error(`Error processing batch ${i / batchSize + 1}:`, error);
        throw error;
      }
    }

    return embeddings;
  }

  /**
   * Process large text by chunking and generating embeddings for each chunk
   * @param {string} text - Large text to process
   * @param {Object} options - Additional options
   * @returns {Promise<Array<{chunk: string, embedding: Array<number>, metadata: Object}>>}
   */
  async generateChunkedEmbeddings(text, options = {}) {
    if (!text || typeof text !== 'string') {
      throw new Error('Text input is required and must be a string');
    }

    const chunks = this.chunkText(text, options);
    const results = [];

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      try {
        const embedding = await this.generateEmbedding(chunk.text, options);
        results.push({
          chunk: chunk.text,
          embedding,
          metadata: {
            index: i,
            startPosition: chunk.startPosition,
            endPosition: chunk.endPosition,
            length: chunk.text.length
          }
        });
      } catch (error) {
        console.error(`Error processing chunk ${i}:`, error);
        // Continue with other chunks even if one fails
        results.push({
          chunk: chunk.text,
          embedding: null,
          metadata: {
            index: i,
            startPosition: chunk.startPosition,
            endPosition: chunk.endPosition,
            length: chunk.text.length,
            error: error.message
          }
        });
      }
    }

    return results;
  }

  /**
   * Preprocess text for embedding generation
   * @param {string} text - Raw text input
   * @returns {string} - Preprocessed text
   */
  preprocessText(text) {
    if (!text) return '';
    
    // Basic text cleaning
    return text
      .trim()
      .replace(/\s+/g, ' ')           // Normalize whitespace
      .replace(/[^\w\s\-.,!?;:()"']/g, '') // Remove special characters except basic punctuation
      .substring(0, this.config.maxChunkSize); // Truncate if too long
  }

  /**
   * Split large text into overlapping chunks
   * @param {string} text - Text to chunk
   * @param {Object} options - Chunking options
   * @returns {Array<{text: string, startPosition: number, endPosition: number}>}
   */
  chunkText(text, options = {}) {
    const maxChunkSize = options.maxChunkSize || this.config.maxChunkSize;
    const overlap = options.chunkOverlap || this.config.chunkOverlap;
    
    if (text.length <= maxChunkSize) {
      return [{
        text,
        startPosition: 0,
        endPosition: text.length
      }];
    }

    const chunks = [];
    let start = 0;

    while (start < text.length) {
      let end = Math.min(start + maxChunkSize, text.length);
      
      // Try to break at sentence boundaries
      if (end < text.length) {
        const lastSentence = text.lastIndexOf('.', end);
        const lastNewline = text.lastIndexOf('\n', end);
        const breakPoint = Math.max(lastSentence, lastNewline);
        
        if (breakPoint > start + maxChunkSize * 0.5) {
          end = breakPoint + 1;
        }
      }

      chunks.push({
        text: text.substring(start, end).trim(),
        startPosition: start,
        endPosition: end
      });

      // Calculate next start position with overlap
      if (end >= text.length) {
        break;
      }
      start = end - overlap;
      if (start <= chunks[chunks.length - 1].startPosition) {
        start = chunks[chunks.length - 1].startPosition + 1;
      }
    }

    return chunks;
  }

  /**
   * Build payload for embedding API call based on model type
   * @param {string} text - Preprocessed text
   * @param {Object} options - Additional options
   * @returns {Object} - API payload
   */
  buildEmbeddingPayload(text, options = {}) {
    if (this.embeddingModel.includes('titan')) {
      return {
        inputText: text,
        dimensions: options.dimensions || 1536,
        normalize: options.normalize !== false
      };
    } else if (this.embeddingModel.includes('cohere')) {
      return {
        texts: [text],
        input_type: options.inputType || 'search_document',
        embedding_types: ['float']
      };
    } else {
      throw new Error(`Unsupported embedding model: ${this.embeddingModel}`);
    }
  }

  /**
   * Extract embedding vector from API response based on model type
   * @param {Object} responseBody - API response
   * @returns {Array<number>} - Embedding vector
   */
  extractEmbeddingFromResponse(responseBody) {
    if (this.embeddingModel.includes('titan')) {
      return responseBody.embedding;
    } else if (this.embeddingModel.includes('cohere')) {
      return responseBody.embeddings[0];
    } else {
      throw new Error(`Unsupported embedding model: ${this.embeddingModel}`);
    }
  }

  /**
   * Validate embedding quality and consistency
   * @param {Array<number>} embedding - Embedding vector to validate
   * @returns {Object} - Validation results
   */
  validateEmbedding(embedding) {
    if (!Array.isArray(embedding) || embedding.length === 0) {
      return {
        isValid: false,
        error: 'Embedding must be a non-empty array'
      };
    }

    // Check for NaN or infinite values
    const hasInvalidValues = embedding.some(val => 
      !Number.isFinite(val) || Number.isNaN(val)
    );

    if (hasInvalidValues) {
      return {
        isValid: false,
        error: 'Embedding contains NaN or infinite values'
      };
    }

    // Calculate basic statistics
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    const mean = embedding.reduce((sum, val) => sum + val, 0) / embedding.length;
    const variance = embedding.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / embedding.length;

    return {
      isValid: true,
      dimensions: embedding.length,
      magnitude,
      mean,
      variance,
      standardDeviation: Math.sqrt(variance)
    };
  }

  /**
   * Utility function to add delay between API calls
   * @param {number} ms - Milliseconds to delay
   * @returns {Promise<void>}
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get embedding model information
   * @returns {Object} - Model information
   */
  getModelInfo() {
    return {
      model: this.embeddingModel,
      maxChunkSize: this.config.maxChunkSize,
      chunkOverlap: this.config.chunkOverlap,
      batchSize: this.config.batchSize,
      expectedDimensions: this.embeddingModel.includes('titan') ? 1536 : 
                         this.embeddingModel.includes('cohere') ? 1024 : 'unknown'
    };
  }
}

export default BedrockEmbeddingService;