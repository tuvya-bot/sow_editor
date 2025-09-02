/**
 * UndoRedoService - Advanced undo/redo system with state snapshots and selective operations
 */

export class UndoRedoService {
  constructor(maxHistorySize = 100) {
    this.maxHistorySize = maxHistorySize;
    this.undoStack = [];
    this.redoStack = [];
    this.listeners = new Set();
    this.compressionThreshold = 10; // Compress history after this many operations
    this.lastCompressionTime = Date.now();
  }

  /**
   * Create a state snapshot
   * @param {Object} state - The current state
   * @param {Object} metadata - Additional metadata about the operation
   * @returns {Object} State snapshot
   */
  createSnapshot(state, metadata = {}) {
    return {
      id: this.generateId(),
      timestamp: new Date().toISOString(),
      state: this.deepClone(state),
      metadata: {
        operation: metadata.operation || 'unknown',
        description: metadata.description || '',
        userId: metadata.userId || 'anonymous',
        sectionId: metadata.sectionId || null,
        ...metadata
      }
    };
  }

  /**
   * Save current state to undo stack
   * @param {Object} state - The current state
   * @param {Object} metadata - Operation metadata
   */
  saveState(state, metadata = {}) {
    try {
      const snapshot = this.createSnapshot(state, metadata);
      
      // Add to undo stack
      this.undoStack.push(snapshot);
      
      // Clear redo stack when new action is performed
      this.redoStack = [];
      
      // Limit stack size
      if (this.undoStack.length > this.maxHistorySize) {
        this.undoStack.shift();
      }
      
      // Compress history periodically for performance
      this.maybeCompressHistory();
      
      // Notify listeners
      this.notifyListeners('state-saved', {
        canUndo: this.canUndo(),
        canRedo: this.canRedo(),
        undoCount: this.undoStack.length,
        redoCount: this.redoStack.length
      });
      
      return snapshot;
    } catch (error) {
      console.error('Failed to save state:', error);
      throw error;
    }
  }

  /**
   * Undo the last operation
   * @param {Object} currentState - The current state
   * @returns {Object|null} The previous state or null if no undo available
   */
  undo(currentState) {
    if (!this.canUndo()) {
      return null;
    }

    try {
      // Save current state to redo stack
      const currentSnapshot = this.createSnapshot(currentState, {
        operation: 'redo-point',
        description: 'State before undo'
      });
      this.redoStack.push(currentSnapshot);
      
      // Get previous state from undo stack
      const previousSnapshot = this.undoStack.pop();
      
      // Notify listeners
      this.notifyListeners('undo-performed', {
        snapshot: previousSnapshot,
        canUndo: this.canUndo(),
        canRedo: this.canRedo(),
        undoCount: this.undoStack.length,
        redoCount: this.redoStack.length
      });
      
      return previousSnapshot;
    } catch (error) {
      console.error('Failed to undo:', error);
      throw error;
    }
  }

  /**
   * Redo the last undone operation
   * @returns {Object|null} The next state or null if no redo available
   */
  redo() {
    if (!this.canRedo()) {
      return null;
    }

    try {
      // Get next state from redo stack
      const nextSnapshot = this.redoStack.pop();
      
      // Add current state back to undo stack
      this.undoStack.push(nextSnapshot);
      
      // Notify listeners
      this.notifyListeners('redo-performed', {
        snapshot: nextSnapshot,
        canUndo: this.canUndo(),
        canRedo: this.canRedo(),
        undoCount: this.undoStack.length,
        redoCount: this.redoStack.length
      });
      
      return nextSnapshot;
    } catch (error) {
      console.error('Failed to redo:', error);
      throw error;
    }
  }

  /**
   * Selective undo - undo a specific operation by ID
   * @param {string} snapshotId - The ID of the snapshot to undo to
   * @param {Object} currentState - The current state
   * @returns {Object|null} The target state or null if not found
   */
  undoToSnapshot(snapshotId, currentState) {
    try {
      // Find the target snapshot in undo stack
      const targetIndex = this.undoStack.findIndex(snapshot => snapshot.id === snapshotId);
      
      if (targetIndex === -1) {
        console.warn('Snapshot not found for selective undo:', snapshotId);
        return null;
      }

      // Save current state to redo stack
      const currentSnapshot = this.createSnapshot(currentState, {
        operation: 'selective-redo-point',
        description: `State before selective undo to ${snapshotId}`
      });
      this.redoStack.push(currentSnapshot);
      
      // Move all snapshots after target to redo stack
      const snapshotsToRedo = this.undoStack.splice(targetIndex + 1);
      this.redoStack.push(...snapshotsToRedo.reverse());
      
      // Get target snapshot
      const targetSnapshot = this.undoStack.pop();
      
      // Notify listeners
      this.notifyListeners('selective-undo-performed', {
        snapshot: targetSnapshot,
        snapshotId,
        canUndo: this.canUndo(),
        canRedo: this.canRedo(),
        undoCount: this.undoStack.length,
        redoCount: this.redoStack.length
      });
      
      return targetSnapshot;
    } catch (error) {
      console.error('Failed to perform selective undo:', error);
      throw error;
    }
  }

  /**
   * Get undo history with metadata
   * @param {number} limit - Maximum number of entries to return
   * @returns {Array} Array of snapshots with metadata
   */
  getUndoHistory(limit = 20) {
    return this.undoStack
      .slice(-limit)
      .reverse()
      .map(snapshot => ({
        id: snapshot.id,
        timestamp: snapshot.timestamp,
        operation: snapshot.metadata.operation,
        description: snapshot.metadata.description,
        userId: snapshot.metadata.userId,
        sectionId: snapshot.metadata.sectionId
      }));
  }

  /**
   * Get redo history with metadata
   * @param {number} limit - Maximum number of entries to return
   * @returns {Array} Array of snapshots with metadata
   */
  getRedoHistory(limit = 20) {
    return this.redoStack
      .slice(-limit)
      .reverse()
      .map(snapshot => ({
        id: snapshot.id,
        timestamp: snapshot.timestamp,
        operation: snapshot.metadata.operation,
        description: snapshot.metadata.description,
        userId: snapshot.metadata.userId,
        sectionId: snapshot.metadata.sectionId
      }));
  }

  /**
   * Check if undo is available
   * @returns {boolean} True if undo is available
   */
  canUndo() {
    return this.undoStack.length > 0;
  }

  /**
   * Check if redo is available
   * @returns {boolean} True if redo is available
   */
  canRedo() {
    return this.redoStack.length > 0;
  }

  /**
   * Get current state of undo/redo system
   * @returns {Object} Current state information
   */
  getState() {
    return {
      canUndo: this.canUndo(),
      canRedo: this.canRedo(),
      undoCount: this.undoStack.length,
      redoCount: this.redoStack.length,
      maxHistorySize: this.maxHistorySize,
      memoryUsage: this.estimateMemoryUsage()
    };
  }

  /**
   * Clear all history
   */
  clear() {
    this.undoStack = [];
    this.redoStack = [];
    
    this.notifyListeners('history-cleared', {
      canUndo: false,
      canRedo: false,
      undoCount: 0,
      redoCount: 0
    });
  }

  /**
   * Compress history for performance optimization
   */
  compressHistory() {
    try {
      const now = Date.now();
      
      // Keep only essential snapshots (every 5th snapshot for older entries)
      if (this.undoStack.length > 50) {
        const recentSnapshots = this.undoStack.slice(-20); // Keep last 20
        const olderSnapshots = this.undoStack.slice(0, -20);
        
        // Keep every 5th older snapshot
        const compressedOlder = olderSnapshots.filter((_, index) => index % 5 === 0);
        
        this.undoStack = [...compressedOlder, ...recentSnapshots];
      }

      this.lastCompressionTime = now;
      
      this.notifyListeners('history-compressed', {
        undoCount: this.undoStack.length,
        redoCount: this.redoStack.length
      });
    } catch (error) {
      console.error('Failed to compress history:', error);
    }
  }

  /**
   * Maybe compress history based on conditions
   */
  maybeCompressHistory() {
    if (this.undoStack.length > this.compressionThreshold) {
      this.compressHistory();
    }
  }

  /**
   * Estimate memory usage of the history
   * @returns {number} Estimated memory usage in bytes
   */
  estimateMemoryUsage() {
    try {
      const undoSize = JSON.stringify(this.undoStack).length;
      const redoSize = JSON.stringify(this.redoStack).length;
      return undoSize + redoSize;
    } catch (error) {
      return 0;
    }
  }

  /**
   * Deep clone an object
   * @param {*} obj - Object to clone
   * @returns {*} Cloned object
   */
  deepClone(obj) {
    if (obj === null || typeof obj !== 'object') {
      return obj;
    }

    if (obj instanceof Date) {
      return new Date(obj.getTime());
    }

    if (obj instanceof Array) {
      return obj.map(item => this.deepClone(item));
    }

    if (typeof obj === 'object') {
      const cloned = {};
      for (const key in obj) {
        if (obj.hasOwnProperty(key)) {
          cloned[key] = this.deepClone(obj[key]);
        }
      }
      return cloned;
    }

    return obj;
  }

  /**
   * Generate unique ID
   * @returns {string} Unique ID
   */
  generateId() {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Add event listener
   * @param {Function} listener - The listener function
   */
  addListener(listener) {
    this.listeners.add(listener);
  }

  /**
   * Remove event listener
   * @param {Function} listener - The listener function
   */
  removeListener(listener) {
    this.listeners.delete(listener);
  }

  /**
   * Notify all listeners
   * @param {string} event - The event name
   * @param {*} data - The event data
   */
  notifyListeners(event, data) {
    this.listeners.forEach(listener => {
      try {
        listener(event, data);
      } catch (error) {
        console.error('Error in undo/redo listener:', error);
      }
    });
  }

  /**
   * Create a batch operation context
   * @param {string} description - Description of the batch operation
   * @returns {Object} Batch context
   */
  createBatch(description = 'Batch operation') {
    const batchId = this.generateId();
    const operations = [];
    
    return {
      id: batchId,
      description,
      operations,
      
      // Add operation to batch
      addOperation: (operation, metadata = {}) => {
        operations.push({
          operation,
          metadata: {
            ...metadata,
            batchId,
            batchDescription: description
          }
        });
      },
      
      // Commit batch as single undo point
      commit: (state) => {
        if (operations.length > 0) {
          return this.saveState(state, {
            operation: 'batch',
            description: `${description} (${operations.length} operations)`,
            batchId,
            operations: operations
          });
        }
        return null;
      }
    };
  }
}

export default UndoRedoService;