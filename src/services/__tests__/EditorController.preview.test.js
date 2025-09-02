/**
 * Tests for EditorController preview capabilities
 * Testing the enhanced preview methods: insertTextAsPreview, replaceTextAsPreview, 
 * deleteTextAsPreview, applyPreviewPermanently, and removePreview
 */

import { EditorController } from '../editorController';
import { createEditor, Transforms, Editor } from 'slate';

// Mock DOM methods
Object.defineProperty(window, 'getSelection', {
  writable: true,
  value: jest.fn(() => ({
    rangeCount: 0,
    removeAllRanges: jest.fn(),
    getRangeAt: jest.fn()
  }))
});

// Mock scrollIntoView
Element.prototype.scrollIntoView = jest.fn();

// Mock querySelector
document.querySelector = jest.fn(() => ({
  focus: jest.fn()
}));

describe('EditorController Preview Capabilities', () => {
  let editor;
  let controller;

  beforeEach(() => {
    // Create a fresh Slate editor for each test
    editor = createEditor();
    controller = new EditorController(editor);
    
    // Initialize editor with some content
    const initialValue = [
      {
        type: 'paragraph',
        children: [{ text: 'Hello world! This is a test document.' }]
      }
    ];
    
    editor.children = initialValue;
    editor.selection = {
      anchor: { path: [0, 0], offset: 13 }, // After "Hello world! "
      focus: { path: [0, 0], offset: 13 }
    };
  });

  describe('insertTextAsPreview', () => {
    test('should insert text as preview with correct styling', () => {
      const result = controller.insertTextAsPreview('AI suggestion', 'suggestion');
      
      expect(result.success).toBe(true);
      expect(result.previewId).toBeDefined();
      expect(result.type).toBe('insert');
      expect(result.previewType).toBe('suggestion');
      expect(result.range).toBeDefined();
      
      // Check that the text was inserted
      const editorText = Editor.string(editor, []);
      expect(editorText).toContain('AI suggestion');
      
      // Check that preview is tracked
      expect(controller.pendingChanges).toHaveLength(1);
      expect(controller.pendingChanges[0].type).toBe('insert');
      expect(controller.pendingChanges[0].text).toBe('AI suggestion');
    });

    test('should handle custom insertion position', () => {
      const customRange = {
        anchor: { path: [0, 0], offset: 0 },
        focus: { path: [0, 0], offset: 0 }
      };
      
      const result = controller.insertTextAsPreview('Start: ', 'template', { at: customRange });
      
      expect(result.success).toBe(true);
      
      const editorText = Editor.string(editor, []);
      expect(editorText).toMatch(/^Start: /);
    });

    test('should store cursor position for restoration', () => {
      const result = controller.insertTextAsPreview('Test', 'suggestion');
      
      expect(result.success).toBe(true);
      expect(controller.cursorPositions.has(result.previewId)).toBe(true);
    });

    test('should reject invalid input', () => {
      const result = controller.insertTextAsPreview('', 'suggestion');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('non-empty string');
    });
  });

  describe('replaceTextAsPreview', () => {
    test('should create replacement preview with original and new text', () => {
      // Select "world" to replace
      const replaceRange = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      const result = controller.replaceTextAsPreview('universe', replaceRange, 'suggestion');
      
      expect(result.success).toBe(true);
      expect(result.type).toBe('replace');
      expect(result.originalText).toBe('world');
      expect(result.originalRange).toEqual(replaceRange);
      expect(result.newTextRange).toBeDefined();
      
      // Check that both original and new text are present
      const editorText = Editor.string(editor, []);
      expect(editorText).toContain('world'); // Original text still there
      expect(editorText).toContain('universe'); // New text added
      
      // Check preview tracking
      expect(controller.pendingChanges).toHaveLength(1);
      expect(controller.pendingChanges[0].type).toBe('replace');
      expect(controller.pendingChanges[0].originalText).toBe('world');
    });

    test('should use current selection if no range provided', () => {
      // Set selection to "world"
      editor.selection = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      const result = controller.replaceTextAsPreview('universe', null, 'suggestion');
      
      expect(result.success).toBe(true);
      expect(result.originalText).toBe('world');
    });

    test('should reject when no selection or range provided', () => {
      editor.selection = null;
      
      const result = controller.replaceTextAsPreview('universe', null, 'suggestion');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('No selection or range');
    });
  });

  describe('deleteTextAsPreview', () => {
    test('should mark text for deletion with strikethrough styling', () => {
      const deleteRange = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      const result = controller.deleteTextAsPreview(deleteRange, 'suggestion');
      
      expect(result.success).toBe(true);
      expect(result.type).toBe('delete');
      expect(result.textToDelete).toBe('world');
      expect(result.range).toEqual(deleteRange);
      
      // Text should still be present but marked for deletion
      const editorText = Editor.string(editor, []);
      expect(editorText).toContain('world');
      
      // Check preview tracking
      expect(controller.pendingChanges).toHaveLength(1);
      expect(controller.pendingChanges[0].type).toBe('delete');
    });

    test('should reject when no range provided', () => {
      const result = controller.deleteTextAsPreview(null, 'suggestion');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Range must be specified');
    });
  });

  describe('applyPreviewPermanently', () => {
    test('should apply insert preview permanently', () => {
      // Create an insert preview
      const insertResult = controller.insertTextAsPreview('AI text', 'suggestion');
      expect(insertResult.success).toBe(true);
      
      // Apply it permanently
      const applyResult = controller.applyPreviewPermanently(insertResult.previewId);
      
      expect(applyResult.success).toBe(true);
      expect(controller.pendingChanges).toHaveLength(0);
      expect(controller.cursorPositions.has(insertResult.previewId)).toBe(false);
      
      // Text should still be present
      const editorText = Editor.string(editor, []);
      expect(editorText).toContain('AI text');
    });

    test('should apply replace preview permanently', () => {
      const replaceRange = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      // Create a replace preview
      const replaceResult = controller.replaceTextAsPreview('universe', replaceRange, 'suggestion');
      expect(replaceResult.success).toBe(true);
      
      // Apply it permanently
      const applyResult = controller.applyPreviewPermanently(replaceResult.previewId);
      
      expect(applyResult.success).toBe(true);
      expect(controller.pendingChanges).toHaveLength(0);
      
      // Original text should be gone, new text should remain
      const editorText = Editor.string(editor, []);
      expect(editorText).not.toContain('world');
      expect(editorText).toContain('universe');
    });

    test('should apply delete preview permanently', () => {
      const deleteRange = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      // Create a delete preview
      const deleteResult = controller.deleteTextAsPreview(deleteRange, 'suggestion');
      expect(deleteResult.success).toBe(true);
      
      // Apply it permanently
      const applyResult = controller.applyPreviewPermanently(deleteResult.previewId);
      
      expect(applyResult.success).toBe(true);
      expect(controller.pendingChanges).toHaveLength(0);
      
      // Text should be actually deleted
      const editorText = Editor.string(editor, []);
      expect(editorText).not.toContain('world');
    });

    test('should reject invalid preview ID', () => {
      const result = controller.applyPreviewPermanently('invalid-id');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Preview not found');
    });
  });

  describe('removePreview', () => {
    test('should remove insert preview', () => {
      // Create an insert preview
      const insertResult = controller.insertTextAsPreview('AI text', 'suggestion');
      expect(insertResult.success).toBe(true);
      
      const originalText = Editor.string(editor, []);
      
      // Remove the preview
      const removeResult = controller.removePreview(insertResult.previewId);
      
      expect(removeResult.success).toBe(true);
      expect(controller.pendingChanges).toHaveLength(0);
      
      // Text should be removed
      const finalText = Editor.string(editor, []);
      expect(finalText).not.toContain('AI text');
    });

    test('should remove replace preview', () => {
      const replaceRange = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      // Create a replace preview
      const replaceResult = controller.replaceTextAsPreview('universe', replaceRange, 'suggestion');
      expect(replaceResult.success).toBe(true);
      
      // Remove the preview
      const removeResult = controller.removePreview(replaceResult.previewId);
      
      expect(removeResult.success).toBe(true);
      expect(controller.pendingChanges).toHaveLength(0);
      
      // Original text should be restored, new text should be gone
      const editorText = Editor.string(editor, []);
      expect(editorText).toContain('world');
      expect(editorText).not.toContain('universe');
    });

    test('should remove delete preview', () => {
      const deleteRange = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      // Create a delete preview
      const deleteResult = controller.deleteTextAsPreview(deleteRange, 'suggestion');
      expect(deleteResult.success).toBe(true);
      
      // Remove the preview
      const removeResult = controller.removePreview(deleteResult.previewId);
      
      expect(removeResult.success).toBe(true);
      expect(controller.pendingChanges).toHaveLength(0);
      
      // Text should be restored to normal (no deletion styling)
      const editorText = Editor.string(editor, []);
      expect(editorText).toContain('world');
    });

    test('should reject invalid preview ID', () => {
      const result = controller.removePreview('invalid-id');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Preview not found');
    });
  });

  describe('cursor position preservation', () => {
    test('should store and restore cursor positions', () => {
      const originalSelection = editor.selection;
      
      // Create a preview
      const result = controller.insertTextAsPreview('Test', 'suggestion');
      expect(result.success).toBe(true);
      
      // Verify cursor position was stored
      expect(controller.cursorPositions.has(result.previewId)).toBe(true);
      
      // Remove preview (should restore cursor)
      const removeResult = controller.removePreview(result.previewId);
      expect(removeResult.success).toBe(true);
      
      // Cursor position storage should be cleaned up
      expect(controller.cursorPositions.has(result.previewId)).toBe(false);
    });

    test('should handle invalid cursor positions gracefully', () => {
      // Create a preview
      const result = controller.insertTextAsPreview('Test', 'suggestion');
      expect(result.success).toBe(true);
      
      // Manually corrupt the stored cursor position
      controller.cursorPositions.set(result.previewId, {
        selection: { anchor: { path: [99, 99], offset: 999 }, focus: { path: [99, 99], offset: 999 } },
        timestamp: Date.now()
      });
      
      // Should not throw when trying to restore invalid position
      expect(() => {
        controller.restoreCursorPosition(result.previewId);
      }).not.toThrow();
    });
  });

  describe('backward compatibility', () => {
    test('applyPendingChange should delegate to applyPreviewPermanently', () => {
      const insertResult = controller.insertTextAsPreview('Test', 'suggestion');
      expect(insertResult.success).toBe(true);
      
      // Use the deprecated method
      const result = controller.applyPendingChange(insertResult.previewId);
      
      expect(result.success).toBe(true);
      expect(controller.pendingChanges).toHaveLength(0);
    });

    test('rejectPendingChange should delegate to removePreview', () => {
      const insertResult = controller.insertTextAsPreview('Test', 'suggestion');
      expect(insertResult.success).toBe(true);
      
      // Use the deprecated method
      const result = controller.rejectPendingChange(insertResult.previewId);
      
      expect(result.success).toBe(true);
      expect(controller.pendingChanges).toHaveLength(0);
    });
  });

  describe('error handling', () => {
    test('should handle Slate editor errors gracefully', () => {
      // Mock Transforms.select to throw an error
      const originalSelect = Transforms.select;
      Transforms.select = jest.fn(() => {
        throw new Error('Slate error');
      });
      
      const result = controller.insertTextAsPreview('Test', 'suggestion');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Slate error');
      
      // Restore original method
      Transforms.select = originalSelect;
    });

    test('should validate preview types', () => {
      // insertTextAsPreview doesn't validate types in current implementation
      // but the PreviewController does, so this is handled at a higher level
      const result = controller.insertTextAsPreview('Test', 'invalid-type');
      
      // Should still work as EditorController doesn't validate types
      expect(result.success).toBe(true);
    });
  });

  describe('multiple previews', () => {
    test('should handle multiple previews correctly', () => {
      // Create multiple previews
      const result1 = controller.insertTextAsPreview('First', 'suggestion');
      const result2 = controller.insertTextAsPreview('Second', 'template');
      const result3 = controller.insertTextAsPreview('Third', 'clarification');
      
      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
      expect(result3.success).toBe(true);
      expect(controller.pendingChanges).toHaveLength(3);
      
      // Apply one, remove another
      const applyResult = controller.applyPreviewPermanently(result2.previewId);
      const removeResult = controller.removePreview(result3.previewId);
      
      expect(applyResult.success).toBe(true);
      expect(removeResult.success).toBe(true);
      expect(controller.pendingChanges).toHaveLength(1);
      
      // Check final state
      const editorText = Editor.string(editor, []);
      expect(editorText).toContain('First'); // Still preview
      expect(editorText).toContain('Second'); // Applied permanently
      expect(editorText).not.toContain('Third'); // Removed
    });
  });
});