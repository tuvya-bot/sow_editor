/**
 * UndoRedoService.test.js - Unit tests for UndoRedoService
 */

import { UndoRedoService } from '../UndoRedoService.js';

describe('UndoRedoService', () => {
  let undoRedoService;
  let mockState;

  beforeEach(() => {
    undoRedoService = new UndoRedoService(5); // Small history size for testing
    mockState = {
      document: {
        title: 'Test Document',
        sections: [
          { id: 1, title: 'Section 1', content: 'Content 1' }
        ]
      }
    };
  });

  describe('createSnapshot', () => {
    it('should create a valid snapshot', () => {
      const metadata = {
        operation: 'edit',
        description: 'Test edit',
        userId: 'user123'
      };

      const snapshot = undoRedoService.createSnapshot(mockState, metadata);

      expect(snapshot).toMatchObject({
        state: mockState,
        metadata: {
          operation: 'edit',
          description: 'Test edit',
          userId: 'user123'
        }
      });
      expect(snapshot.id).toBeDefined();
      expect(snapshot.timestamp).toBeDefined();
    });

    it('should deep clone the state', () => {
      const snapshot = undoRedoService.createSnapshot(mockState);
      
      // Modify original state
      mockState.document.title = 'Modified Title';
      
      // Snapshot should remain unchanged
      expect(snapshot.state.document.title).toBe('Test Document');
    });
  });

  describe('saveState', () => {
    it('should save state to undo stack', () => {
      const metadata = { operation: 'edit', description: 'Test save' };
      
      const snapshot = undoRedoService.saveState(mockState, metadata);
      
      expect(snapshot).toBeDefined();
      expect(undoRedoService.canUndo()).toBe(true);
      expect(undoRedoService.canRedo()).toBe(false);
      expect(undoRedoService.undoStack).toHaveLength(1);
    });

    it('should clear redo stack when saving new state', () => {
      // Save initial state
      undoRedoService.saveState(mockState);
      
      // Simulate undo to populate redo stack
      const modifiedState = { ...mockState, document: { ...mockState.document, title: 'Modified' } };
      undoRedoService.undo(modifiedState);
      
      expect(undoRedoService.canRedo()).toBe(true);
      
      // Save new state should clear redo stack
      undoRedoService.saveState(modifiedState);
      
      expect(undoRedoService.canRedo()).toBe(false);
      expect(undoRedoService.redoStack).toHaveLength(0);
    });

    it('should limit undo stack size', () => {
      // Save more states than max history size
      for (let i = 0; i < 10; i++) {
        const state = { ...mockState, counter: i };
        undoRedoService.saveState(state, { operation: `edit-${i}` });
      }
      
      expect(undoRedoService.undoStack.length).toBeLessThanOrEqual(5);
    });

    it('should notify listeners when state is saved', () => {
      const listener = jest.fn();
      undoRedoService.addListener(listener);
      
      undoRedoService.saveState(mockState);
      
      expect(listener).toHaveBeenCalledWith('state-saved', expect.objectContaining({
        canUndo: true,
        canRedo: false,
        undoCount: 1,
        redoCount: 0
      }));
    });
  });

  describe('undo', () => {
    it('should undo to previous state', () => {
      // Save initial state
      undoRedoService.saveState(mockState);
      
      // Create modified state
      const modifiedState = {
        document: {
          title: 'Modified Document',
          sections: mockState.document.sections
        }
      };
      
      // Undo should return previous state
      const previousSnapshot = undoRedoService.undo(modifiedState);
      
      expect(previousSnapshot).toBeDefined();
      expect(previousSnapshot.state.document.title).toBe('Test Document');
      expect(undoRedoService.canUndo()).toBe(false);
      expect(undoRedoService.canRedo()).toBe(true);
    });

    it('should return null when no undo available', () => {
      const result = undoRedoService.undo(mockState);
      expect(result).toBeNull();
    });

    it('should move current state to redo stack', () => {
      undoRedoService.saveState(mockState);
      
      const modifiedState = { ...mockState, modified: true };
      undoRedoService.undo(modifiedState);
      
      expect(undoRedoService.redoStack).toHaveLength(1);
      expect(undoRedoService.redoStack[0].state.modified).toBe(true);
    });
  });

  describe('redo', () => {
    it('should redo to next state', () => {
      // Setup: save state, then undo
      undoRedoService.saveState(mockState);
      const modifiedState = { ...mockState, modified: true };
      undoRedoService.undo(modifiedState);
      
      // Redo should restore the modified state
      const nextSnapshot = undoRedoService.redo();
      
      expect(nextSnapshot).toBeDefined();
      expect(nextSnapshot.state.modified).toBe(true);
      expect(undoRedoService.canRedo()).toBe(false);
      expect(undoRedoService.canUndo()).toBe(true);
    });

    it('should return null when no redo available', () => {
      const result = undoRedoService.redo();
      expect(result).toBeNull();
    });
  });

  describe('undoToSnapshot', () => {
    it('should undo to specific snapshot', () => {
      // Save multiple states
      const snapshot1 = undoRedoService.saveState(mockState, { operation: 'edit1' });
      const state2 = { ...mockState, step: 2 };
      undoRedoService.saveState(state2, { operation: 'edit2' });
      const state3 = { ...mockState, step: 3 };
      undoRedoService.saveState(state3, { operation: 'edit3' });
      
      const currentState = { ...mockState, step: 4 };
      
      // Undo to first snapshot
      const result = undoRedoService.undoToSnapshot(snapshot1.id, currentState);
      
      expect(result).toBeDefined();
      expect(result.id).toBe(snapshot1.id);
      expect(undoRedoService.canRedo()).toBe(true);
    });

    it('should return null for non-existent snapshot', () => {
      undoRedoService.saveState(mockState);
      
      const result = undoRedoService.undoToSnapshot('non-existent-id', mockState);
      
      expect(result).toBeNull();
    });
  });

  describe('getUndoHistory and getRedoHistory', () => {
    it('should return undo history with metadata', () => {
      undoRedoService.saveState(mockState, { 
        operation: 'edit', 
        description: 'First edit',
        userId: 'user1' 
      });
      undoRedoService.saveState(mockState, { 
        operation: 'create', 
        description: 'Add section',
        userId: 'user2' 
      });
      
      const history = undoRedoService.getUndoHistory();
      
      expect(history).toHaveLength(2);
      expect(history[0].operation).toBe('create'); // Most recent first
      expect(history[0].description).toBe('Add section');
      expect(history[0].userId).toBe('user2');
      expect(history[1].operation).toBe('edit');
    });

    it('should limit history results', () => {
      // Add more entries than limit
      for (let i = 0; i < 10; i++) {
        undoRedoService.saveState(mockState, { operation: `edit-${i}` });
      }
      
      const history = undoRedoService.getUndoHistory(3);
      expect(history).toHaveLength(3);
    });
  });

  describe('canUndo and canRedo', () => {
    it('should correctly report undo/redo availability', () => {
      expect(undoRedoService.canUndo()).toBe(false);
      expect(undoRedoService.canRedo()).toBe(false);
      
      undoRedoService.saveState(mockState);
      expect(undoRedoService.canUndo()).toBe(true);
      expect(undoRedoService.canRedo()).toBe(false);
      
      undoRedoService.undo(mockState);
      expect(undoRedoService.canUndo()).toBe(false);
      expect(undoRedoService.canRedo()).toBe(true);
    });
  });

  describe('getState', () => {
    it('should return current state information', () => {
      undoRedoService.saveState(mockState);
      
      const state = undoRedoService.getState();
      
      expect(state).toMatchObject({
        canUndo: true,
        canRedo: false,
        undoCount: 1,
        redoCount: 0,
        maxHistorySize: 5
      });
      expect(state.memoryUsage).toBeGreaterThan(0);
    });
  });

  describe('clear', () => {
    it('should clear all history', () => {
      undoRedoService.saveState(mockState);
      undoRedoService.undo(mockState);
      
      expect(undoRedoService.canUndo()).toBe(false);
      expect(undoRedoService.canRedo()).toBe(true);
      
      undoRedoService.clear();
      
      expect(undoRedoService.canUndo()).toBe(false);
      expect(undoRedoService.canRedo()).toBe(false);
      expect(undoRedoService.undoStack).toHaveLength(0);
      expect(undoRedoService.redoStack).toHaveLength(0);
    });
  });

  describe('compressHistory', () => {
    it('should compress history when stack is large', () => {
      // Create service with larger history for compression test
      const service = new UndoRedoService(200); // Larger limit to avoid auto-compression
      
      // Disable automatic compression by setting threshold high
      service.compressionThreshold = 1000;
      
      // Add many states (more than 50 to trigger compression)
      for (let i = 0; i < 60; i++) {
        service.saveState({ ...mockState, counter: i });
      }
      
      expect(service.undoStack.length).toBe(60);
      
      // Force compression
      service.compressHistory();
      
      // Should keep last 20 + some older ones (every 5th)
      // 40 older entries, keep every 5th = 8 entries
      // Plus 20 recent = 28 total
      expect(service.undoStack.length).toBeLessThanOrEqual(30);
      expect(service.undoStack.length).toBeGreaterThanOrEqual(25);
    });
  });

  describe('createBatch', () => {
    it('should create batch operation context', () => {
      const batch = undoRedoService.createBatch('Test batch');
      
      expect(batch.id).toBeDefined();
      expect(batch.description).toBe('Test batch');
      expect(typeof batch.addOperation).toBe('function');
      expect(typeof batch.commit).toBe('function');
    });

    it('should commit batch as single undo point', () => {
      const batch = undoRedoService.createBatch('Multi-step edit');
      
      batch.addOperation('edit', { description: 'Step 1' });
      batch.addOperation('create', { description: 'Step 2' });
      
      const snapshot = batch.commit(mockState);
      
      expect(snapshot).toBeDefined();
      expect(snapshot.metadata.operation).toBe('batch');
      expect(snapshot.metadata.description).toContain('Multi-step edit');
      expect(undoRedoService.undoStack).toHaveLength(1);
    });
  });

  describe('event listeners', () => {
    it('should add and remove listeners', () => {
      const listener1 = jest.fn();
      const listener2 = jest.fn();
      
      undoRedoService.addListener(listener1);
      undoRedoService.addListener(listener2);
      
      undoRedoService.saveState(mockState);
      
      expect(listener1).toHaveBeenCalled();
      expect(listener2).toHaveBeenCalled();
      
      undoRedoService.removeListener(listener1);
      undoRedoService.clear();
      
      expect(listener1).toHaveBeenCalledTimes(1); // Only called once
      expect(listener2).toHaveBeenCalledTimes(2); // Called twice
    });

    it('should handle listener errors gracefully', () => {
      const errorListener = jest.fn(() => {
        throw new Error('Listener error');
      });
      const normalListener = jest.fn();
      
      undoRedoService.addListener(errorListener);
      undoRedoService.addListener(normalListener);
      
      expect(() => {
        undoRedoService.saveState(mockState);
      }).not.toThrow();
      
      expect(normalListener).toHaveBeenCalled();
    });
  });

  describe('deepClone', () => {
    it('should deep clone objects', () => {
      const original = {
        a: 1,
        b: { c: 2, d: [3, 4] },
        e: new Date('2023-01-01')
      };
      
      const cloned = undoRedoService.deepClone(original);
      
      expect(cloned).toEqual(original);
      expect(cloned).not.toBe(original);
      expect(cloned.b).not.toBe(original.b);
      expect(cloned.b.d).not.toBe(original.b.d);
    });

    it('should handle primitive values', () => {
      expect(undoRedoService.deepClone(null)).toBe(null);
      expect(undoRedoService.deepClone(undefined)).toBe(undefined);
      expect(undoRedoService.deepClone(42)).toBe(42);
      expect(undoRedoService.deepClone('string')).toBe('string');
      expect(undoRedoService.deepClone(true)).toBe(true);
    });
  });
});