import { PreviewController, PREVIEW_TYPES, PREVIEW_EVENTS } from '../PreviewController.js';

// Mock EditorController
class MockEditorController {
  constructor() {
    this.pendingChanges = [];
  }

  applyPendingChange(changeId) {
    const index = this.pendingChanges.findIndex(c => c.id === changeId);
    if (index !== -1) {
      this.pendingChanges.splice(index, 1);
      return { success: true, changeId };
    }
    return { success: false, error: 'Change not found' };
  }

  rejectPendingChange(changeId) {
    const index = this.pendingChanges.findIndex(c => c.id === changeId);
    if (index !== -1) {
      this.pendingChanges.splice(index, 1);
      return { success: true, changeId };
    }
    return { success: false, error: 'Change not found' };
  }

  clearPendingChanges() {
    this.pendingChanges = [];
    return { success: true };
  }
}

describe('PreviewController', () => {
  let previewController;
  let mockEditorController;

  beforeEach(() => {
    mockEditorController = new MockEditorController();
    previewController = new PreviewController(mockEditorController);
  });

  afterEach(() => {
    previewController.destroy();
  });

  describe('Preview Creation', () => {
    test('should create a preview with valid content', () => {
      const result = previewController.createPreview('Test content', 'suggestion');
      
      expect(result.success).toBe(true);
      expect(result.previewId).toBeDefined();
      expect(result.preview).toBeDefined();
      expect(result.preview.content).toBe('Test content');
      expect(result.preview.type).toBe('suggestion');
    });

    test('should reject empty content', () => {
      const result = previewController.createPreview('', 'suggestion');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('non-empty string');
    });

    test('should reject invalid preview type', () => {
      const result = previewController.createPreview('Test content', 'invalid');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid preview type');
    });

    test('should apply correct styling for different types', () => {
      const suggestionResult = previewController.createPreview('Test', 'suggestion');
      const clarificationResult = previewController.createPreview('Test', 'clarification');
      
      expect(suggestionResult.preview.styling.className).toBe('preview-suggestion');
      expect(clarificationResult.preview.styling.className).toBe('preview-clarification');
    });
  });

  describe('Preview Management', () => {
    test('should track preview count correctly', () => {
      expect(previewController.getPreviewCount()).toBe(0);
      
      previewController.createPreview('Test 1', 'suggestion');
      expect(previewController.getPreviewCount()).toBe(1);
      
      previewController.createPreview('Test 2', 'clarification');
      expect(previewController.getPreviewCount()).toBe(2);
    });

    test('should return all pending previews', () => {
      previewController.createPreview('Test 1', 'suggestion');
      previewController.createPreview('Test 2', 'clarification');
      
      const previews = previewController.getPendingPreviews();
      expect(previews).toHaveLength(2);
      expect(previews[0].content).toBe('Test 1');
      expect(previews[1].content).toBe('Test 2');
    });

    test('should check if has active previews', () => {
      expect(previewController.hasActivePreviews()).toBe(false);
      
      previewController.createPreview('Test', 'suggestion');
      expect(previewController.hasActivePreviews()).toBe(true);
    });
  });

  describe('Preview Acceptance', () => {
    test('should accept a preview successfully', () => {
      const createResult = previewController.createPreview('Test content', 'suggestion');
      const previewId = createResult.previewId;
      
      // Mock the editor controller to have this change
      mockEditorController.pendingChanges.push({ id: previewId });
      
      const acceptResult = previewController.acceptPreview(previewId);
      
      expect(acceptResult.success).toBe(true);
      expect(acceptResult.previewId).toBe(previewId);
      expect(previewController.getPreviewCount()).toBe(0);
    });

    test('should handle non-existent preview acceptance', () => {
      const result = previewController.acceptPreview('non-existent');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Preview not found');
    });
  });

  describe('Preview Rejection', () => {
    test('should reject a preview successfully', () => {
      const createResult = previewController.createPreview('Test content', 'suggestion');
      const previewId = createResult.previewId;
      
      // Mock the editor controller to have this change
      mockEditorController.pendingChanges.push({ id: previewId });
      
      const rejectResult = previewController.rejectPreview(previewId);
      
      expect(rejectResult.success).toBe(true);
      expect(rejectResult.previewId).toBe(previewId);
      expect(previewController.getPreviewCount()).toBe(0);
    });

    test('should handle non-existent preview rejection', () => {
      const result = previewController.rejectPreview('non-existent');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Preview not found');
    });
  });

  describe('Bulk Operations', () => {
    test('should accept all previews', () => {
      const result1 = previewController.createPreview('Test 1', 'suggestion');
      const result2 = previewController.createPreview('Test 2', 'clarification');
      
      // Mock the editor controller to have these changes
      mockEditorController.pendingChanges.push(
        { id: result1.previewId },
        { id: result2.previewId }
      );
      
      const acceptAllResult = previewController.acceptAllPreviews();
      
      expect(acceptAllResult.success).toBe(true);
      expect(acceptAllResult.successCount).toBe(2);
      expect(acceptAllResult.errorCount).toBe(0);
      expect(previewController.getPreviewCount()).toBe(0);
    });

    test('should reject all previews', () => {
      const result1 = previewController.createPreview('Test 1', 'suggestion');
      const result2 = previewController.createPreview('Test 2', 'clarification');
      
      // Mock the editor controller to have these changes
      mockEditorController.pendingChanges.push(
        { id: result1.previewId },
        { id: result2.previewId }
      );
      
      const rejectAllResult = previewController.rejectAllPreviews();
      
      expect(rejectAllResult.success).toBe(true);
      expect(rejectAllResult.successCount).toBe(2);
      expect(rejectAllResult.errorCount).toBe(0);
      expect(previewController.getPreviewCount()).toBe(0);
    });
  });

  describe('Preview Navigation', () => {
    test('should set active preview', () => {
      const result = previewController.createPreview('Test', 'suggestion');
      const previewId = result.previewId;
      
      const setActiveResult = previewController.setActivePreview(previewId);
      
      expect(setActiveResult.success).toBe(true);
      expect(setActiveResult.activePreview).toBe(previewId);
      expect(previewController.getActivePreview().id).toBe(previewId);
    });

    test('should navigate to next preview', () => {
      const result1 = previewController.createPreview('Test 1', 'suggestion');
      const result2 = previewController.createPreview('Test 2', 'clarification');
      
      const focusResult = previewController.focusNextPreview();
      
      expect(focusResult.success).toBe(true);
      expect(previewController.activePreview).toBeDefined();
    });

    test('should navigate to previous preview', () => {
      const result1 = previewController.createPreview('Test 1', 'suggestion');
      const result2 = previewController.createPreview('Test 2', 'clarification');
      
      const focusResult = previewController.focusPreviousPreview();
      
      expect(focusResult.success).toBe(true);
      expect(previewController.activePreview).toBeDefined();
    });
  });

  describe('Event System', () => {
    test('should emit preview creation events', (done) => {
      previewController.addEventListener(PREVIEW_EVENTS.PREVIEW_CREATED, (event) => {
        expect(event.detail.previewId).toBeDefined();
        expect(event.detail.totalPreviews).toBe(1);
        done();
      });
      
      previewController.createPreview('Test content', 'suggestion');
    });

    test('should emit preview acceptance events', (done) => {
      const createResult = previewController.createPreview('Test content', 'suggestion');
      const previewId = createResult.previewId;
      
      // Mock the editor controller to have this change
      mockEditorController.pendingChanges.push({ id: previewId });
      
      previewController.addEventListener(PREVIEW_EVENTS.PREVIEW_ACCEPTED, (event) => {
        expect(event.detail.previewId).toBe(previewId);
        expect(event.detail.remainingPreviews).toBe(0);
        done();
      });
      
      previewController.acceptPreview(previewId);
    });
  });

  describe('Preview Types and Styling', () => {
    test('should have all required preview types defined', () => {
      expect(PREVIEW_TYPES.SUGGESTION).toBeDefined();
      expect(PREVIEW_TYPES.CLARIFICATION).toBeDefined();
      expect(PREVIEW_TYPES.TEMPLATE).toBeDefined();
      expect(PREVIEW_TYPES.REPLACEMENT).toBeDefined();
    });

    test('should have correct styling for each type', () => {
      expect(PREVIEW_TYPES.SUGGESTION.backgroundColor).toBe('#e0f2fe');
      expect(PREVIEW_TYPES.CLARIFICATION.backgroundColor).toBe('#fef3c7');
      expect(PREVIEW_TYPES.TEMPLATE.backgroundColor).toBe('#dcfce7');
      expect(PREVIEW_TYPES.REPLACEMENT.backgroundColor).toBe('#fce7f3');
    });
  });

  describe('Cleanup', () => {
    test('should clear all previews', () => {
      previewController.createPreview('Test 1', 'suggestion');
      previewController.createPreview('Test 2', 'clarification');
      
      expect(previewController.getPreviewCount()).toBe(2);
      
      const clearResult = previewController.clearAllPreviews();
      
      expect(clearResult.success).toBe(true);
      expect(previewController.getPreviewCount()).toBe(0);
    });

    test('should destroy controller properly', () => {
      previewController.createPreview('Test', 'suggestion');
      
      expect(previewController.getPreviewCount()).toBe(1);
      
      previewController.destroy();
      
      expect(previewController.getPreviewCount()).toBe(0);
      expect(previewController.activePreview).toBeNull();
    });
  });
});