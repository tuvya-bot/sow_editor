/**
 * PreviewController - Service for managing preview states and interactions
 * Handles all preview-related operations including creation, acceptance, rejection, and navigation
 */

// Preview type definitions and styling configurations
export const PREVIEW_TYPES = {
  SUGGESTION: {
    className: 'preview-suggestion',
    backgroundColor: '#e0f2fe',
    borderColor: '#0ea5e9',
    label: 'AI Suggestion'
  },
  CLARIFICATION: {
    className: 'preview-clarification',
    backgroundColor: '#fef3c7',
    borderColor: '#f59e0b',
    label: 'Clarification'
  },
  TEMPLATE: {
    className: 'preview-template',
    backgroundColor: '#dcfce7',
    borderColor: '#10b981',
    label: 'Template'
  },
  REPLACEMENT: {
    className: 'preview-replacement',
    backgroundColor: '#fce7f3',
    borderColor: '#ec4899',
    label: 'Replacement'
  }
};

// Preview interaction events
export const PREVIEW_EVENTS = {
  PREVIEW_CREATED: 'preview:created',
  PREVIEW_ACCEPTED: 'preview:accepted',
  PREVIEW_REJECTED: 'preview:rejected',
  PREVIEW_FOCUSED: 'preview:focused',
  PREVIEW_HOVERED: 'preview:hovered',
  ALL_PREVIEWS_ACCEPTED: 'previews:all_accepted',
  ALL_PREVIEWS_REJECTED: 'previews:all_rejected'
};

/**
 * PreviewState interface implementation
 */
class PreviewState {
  constructor(options) {
    this.id = options.id || this.generateId();
    this.type = options.type || 'suggestion';
    this.content = options.content || '';
    this.originalContent = options.originalContent || null;
    this.range = options.range;
    this.timestamp = new Date();
    this.metadata = {
      source: options.source || 'ai',
      confidence: options.confidence || null,
      explanation: options.explanation || null,
      ...options.metadata
    };
    this.styling = this.getStylingForType(this.type);
  }

  generateId() {
    return `preview_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  getStylingForType(type) {
    const typeConfig = PREVIEW_TYPES[type.toUpperCase()] || PREVIEW_TYPES.SUGGESTION;
    return {
      backgroundColor: typeConfig.backgroundColor,
      borderColor: typeConfig.borderColor,
      className: typeConfig.className
    };
  }
}

/**
 * PreviewController - Main service class for preview management
 */
export class PreviewController {
  constructor(editorController) {
    this.editorController = editorController;
    this.previews = new Map(); // previewId -> PreviewState
    this.activePreview = null;
    this.previewCounter = 0;
    this.eventListeners = new Map();
    
    // Initialize event handling
    this.initializeEventHandling();
  }

  /**
   * Initialize event handling system
   */
  initializeEventHandling() {
    // Create event target for custom events
    this.eventTarget = new EventTarget();
  }

  /**
   * Add event listener for preview events
   */
  addEventListener(eventType, callback) {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, new Set());
    }
    this.eventListeners.get(eventType).add(callback);
    this.eventTarget.addEventListener(eventType, callback);
  }

  /**
   * Remove event listener
   */
  removeEventListener(eventType, callback) {
    if (this.eventListeners.has(eventType)) {
      this.eventListeners.get(eventType).delete(callback);
    }
    this.eventTarget.removeEventListener(eventType, callback);
  }

  /**
   * Emit preview event
   */
  emitEvent(eventType, detail = {}) {
    const event = new CustomEvent(eventType, { detail });
    this.eventTarget.dispatchEvent(event);
  }

  /**
   * Create a new preview
   * @param {string} content - The preview content
   * @param {string} type - Preview type (suggestion, clarification, template, replacement)
   * @param {Object} options - Additional options
   * @returns {Object} Result object with preview ID and success status
   */
  createPreview(content, type = 'suggestion', options = {}) {
    try {
      // Validate input
      if (!content || typeof content !== 'string') {
        throw new Error('Preview content must be a non-empty string');
      }

      if (!Object.keys(PREVIEW_TYPES).includes(type.toUpperCase())) {
        throw new Error(`Invalid preview type: ${type}`);
      }

      // Create preview state
      const previewState = new PreviewState({
        content,
        type: type.toLowerCase(),
        range: options.range,
        originalContent: options.originalContent,
        source: options.source,
        confidence: options.confidence,
        explanation: options.explanation,
        metadata: options.metadata
      });

      // Store preview
      this.previews.set(previewState.id, previewState);
      this.previewCounter++;

      // Emit creation event
      this.emitEvent(PREVIEW_EVENTS.PREVIEW_CREATED, {
        previewId: previewState.id,
        preview: previewState,
        totalPreviews: this.previews.size
      });

      return {
        success: true,
        previewId: previewState.id,
        preview: previewState
      };
    } catch (error) {
      console.error('Error creating preview:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Accept a specific preview by ID
   * @param {string} previewId - The preview ID to accept
   * @returns {Object} Result object with success status
   */
  acceptPreview(previewId) {
    try {
      const preview = this.previews.get(previewId);
      if (!preview) {
        throw new Error(`Preview not found: ${previewId}`);
      }

      // Apply the preview permanently through EditorController
      const result = this.editorController.applyPendingChange(previewId);
      
      if (result.success) {
        // Remove from preview tracking
        this.previews.delete(previewId);
        
        // Clear active preview if it was this one
        if (this.activePreview === previewId) {
          this.activePreview = null;
        }

        // Emit acceptance event
        this.emitEvent(PREVIEW_EVENTS.PREVIEW_ACCEPTED, {
          previewId,
          preview,
          remainingPreviews: this.previews.size
        });

        return {
          success: true,
          previewId,
          remainingPreviews: this.previews.size
        };
      } else {
        throw new Error(result.error || 'Failed to apply preview');
      }
    } catch (error) {
      console.error('Error accepting preview:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Reject a specific preview by ID
   * @param {string} previewId - The preview ID to reject
   * @returns {Object} Result object with success status
   */
  rejectPreview(previewId) {
    try {
      const preview = this.previews.get(previewId);
      if (!preview) {
        throw new Error(`Preview not found: ${previewId}`);
      }

      // Remove the preview through EditorController
      const result = this.editorController.rejectPendingChange(previewId);
      
      if (result.success) {
        // Remove from preview tracking
        this.previews.delete(previewId);
        
        // Clear active preview if it was this one
        if (this.activePreview === previewId) {
          this.activePreview = null;
        }

        // Emit rejection event
        this.emitEvent(PREVIEW_EVENTS.PREVIEW_REJECTED, {
          previewId,
          preview,
          remainingPreviews: this.previews.size
        });

        return {
          success: true,
          previewId,
          remainingPreviews: this.previews.size
        };
      } else {
        throw new Error(result.error || 'Failed to reject preview');
      }
    } catch (error) {
      console.error('Error rejecting preview:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Accept all pending previews
   * @returns {Object} Result object with success status and count
   */
  acceptAllPreviews() {
    try {
      const previewIds = Array.from(this.previews.keys());
      const results = [];
      let successCount = 0;
      let errorCount = 0;

      // Process each preview
      for (const previewId of previewIds) {
        const result = this.acceptPreview(previewId);
        results.push({ previewId, result });
        
        if (result.success) {
          successCount++;
        } else {
          errorCount++;
        }
      }

      // Emit bulk acceptance event
      this.emitEvent(PREVIEW_EVENTS.ALL_PREVIEWS_ACCEPTED, {
        totalProcessed: previewIds.length,
        successCount,
        errorCount,
        results
      });

      return {
        success: errorCount === 0,
        totalProcessed: previewIds.length,
        successCount,
        errorCount,
        results
      };
    } catch (error) {
      console.error('Error accepting all previews:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Reject all pending previews
   * @returns {Object} Result object with success status and count
   */
  rejectAllPreviews() {
    try {
      const previewIds = Array.from(this.previews.keys());
      const results = [];
      let successCount = 0;
      let errorCount = 0;

      // Process each preview in reverse order to avoid range issues
      const reversedIds = [...previewIds].reverse();
      
      for (const previewId of reversedIds) {
        const result = this.rejectPreview(previewId);
        results.push({ previewId, result });
        
        if (result.success) {
          successCount++;
        } else {
          errorCount++;
        }
      }

      // Emit bulk rejection event
      this.emitEvent(PREVIEW_EVENTS.ALL_PREVIEWS_REJECTED, {
        totalProcessed: previewIds.length,
        successCount,
        errorCount,
        results
      });

      return {
        success: errorCount === 0,
        totalProcessed: previewIds.length,
        successCount,
        errorCount,
        results
      };
    } catch (error) {
      console.error('Error rejecting all previews:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Focus on the next preview in sequence
   * @returns {Object} Result object with focused preview ID
   */
  focusNextPreview() {
    try {
      const previewIds = Array.from(this.previews.keys());
      
      if (previewIds.length === 0) {
        return { success: false, error: 'No previews available' };
      }

      let nextIndex = 0;
      
      if (this.activePreview) {
        const currentIndex = previewIds.indexOf(this.activePreview);
        nextIndex = (currentIndex + 1) % previewIds.length;
      }

      const nextPreviewId = previewIds[nextIndex];
      return this.setActivePreview(nextPreviewId);
    } catch (error) {
      console.error('Error focusing next preview:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Focus on the previous preview in sequence
   * @returns {Object} Result object with focused preview ID
   */
  focusPreviousPreview() {
    try {
      const previewIds = Array.from(this.previews.keys());
      
      if (previewIds.length === 0) {
        return { success: false, error: 'No previews available' };
      }

      let prevIndex = previewIds.length - 1;
      
      if (this.activePreview) {
        const currentIndex = previewIds.indexOf(this.activePreview);
        prevIndex = currentIndex > 0 ? currentIndex - 1 : previewIds.length - 1;
      }

      const prevPreviewId = previewIds[prevIndex];
      return this.setActivePreview(prevPreviewId);
    } catch (error) {
      console.error('Error focusing previous preview:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Set the active preview
   * @param {string} previewId - The preview ID to set as active
   * @returns {Object} Result object with success status
   */
  setActivePreview(previewId) {
    try {
      if (previewId && !this.previews.has(previewId)) {
        throw new Error(`Preview not found: ${previewId}`);
      }

      const previousActive = this.activePreview;
      this.activePreview = previewId;

      // Emit focus event
      this.emitEvent(PREVIEW_EVENTS.PREVIEW_FOCUSED, {
        previewId,
        previousActive,
        preview: previewId ? this.previews.get(previewId) : null
      });

      return {
        success: true,
        activePreview: previewId,
        previousActive
      };
    } catch (error) {
      console.error('Error setting active preview:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get all pending previews
   * @returns {Array} Array of preview states
   */
  getPendingPreviews() {
    return Array.from(this.previews.values());
  }

  /**
   * Get preview count
   * @returns {number} Number of pending previews
   */
  getPreviewCount() {
    return this.previews.size;
  }

  /**
   * Check if there are active previews
   * @returns {boolean} True if there are pending previews
   */
  hasActivePreviews() {
    return this.previews.size > 0;
  }

  /**
   * Get a specific preview by ID
   * @param {string} previewId - The preview ID
   * @returns {PreviewState|null} The preview state or null if not found
   */
  getPreview(previewId) {
    return this.previews.get(previewId) || null;
  }

  /**
   * Get the currently active preview
   * @returns {PreviewState|null} The active preview state or null
   */
  getActivePreview() {
    return this.activePreview ? this.previews.get(this.activePreview) : null;
  }

  /**
   * Get previews by type
   * @param {string} type - The preview type to filter by
   * @returns {Array} Array of preview states of the specified type
   */
  getPreviewsByType(type) {
    return Array.from(this.previews.values()).filter(preview => preview.type === type);
  }

  /**
   * Clear all previews (emergency cleanup)
   * @returns {Object} Result object with success status
   */
  clearAllPreviews() {
    try {
      const previewCount = this.previews.size;
      
      // Clear through EditorController
      const result = this.editorController.clearPendingChanges();
      
      if (result.success) {
        // Clear local state
        this.previews.clear();
        this.activePreview = null;
        
        return {
          success: true,
          clearedCount: previewCount
        };
      } else {
        throw new Error(result.error || 'Failed to clear previews');
      }
    } catch (error) {
      console.error('Error clearing all previews:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Cleanup resources and event listeners
   */
  destroy() {
    // Clear all event listeners
    this.eventListeners.forEach((callbacks, eventType) => {
      callbacks.forEach(callback => {
        this.eventTarget.removeEventListener(eventType, callback);
      });
    });
    this.eventListeners.clear();
    
    // Clear all previews
    this.clearAllPreviews();
    
    // Reset state
    this.activePreview = null;
    this.previewCounter = 0;
  }
}

export default PreviewController;