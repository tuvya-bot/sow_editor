/**
 * Tests specifically for replacement preview functionality (Task 10)
 * Testing the requirements: 6.1, 6.4, 6.5
 */

import { EditorController } from '../editorController';
import { Editor, Transforms } from 'slate';

// Mock Slate editor
const createMockEditor = () => ({
  children: [{ type: 'paragraph', children: [{ text: 'Hello world! This is a test document.' }] }],
  selection: null,
  operations: [],
  marks: null,
  isInline: () => false,
  isVoid: () => false,
  normalizeNode: () => {},
  onChange: () => {}
});

// Mock Slate operations
jest.mock('slate', () => ({
  Editor: {
    string: jest.fn(),
    after: jest.fn(),
    nodes: jest.fn(),
    start: jest.fn(),
    end: jest.fn(),
    compare: jest.fn()
  },
  Transforms: {
    select: jest.fn(),
    insertText: jest.fn(),
    delete: jest.fn(),
    setNodes: jest.fn(),
    unsetNodes: jest.fn(),
    removeNodes: jest.fn()
  },
  Range: {},
  Point: {}
}));

describe('Replacement Preview Functionality (Task 10)', () => {
  let editor;
  let controller;

  beforeEach(() => {
    editor = createMockEditor();
    controller = new EditorController(editor);
    
    // Reset mocks
    jest.clearAllMocks();
    
    // Setup default mock returns
    Editor.string.mockReturnValue('Hello world! This is a test document.');
    Editor.after.mockReturnValue({ path: [0, 0], offset: 10 });
  });

  describe('Requirement 6.1: Show original text with strikethrough and new text highlighted', () => {
    test('should create replacement preview with original text marked for strikethrough', () => {
      const replaceRange = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      Editor.string.mockReturnValueOnce('world'); // Original text being replaced
      
      const result = controller.replaceTextAsPreview('universe', replaceRange, 'replacement');
      
      expect(result.success).toBe(true);
      expect(result.type).toBe('replace');
      expect(result.previewType).toBe('replacement');
      expect(result.originalText).toBe('world');
      
      // Verify original text gets strikethrough styling
      expect(Transforms.setNodes).toHaveBeenCalledWith(
        editor,
        expect.objectContaining({
          'claude-preview': true,
          'preview-original': true,
          'preview-type': 'replacement',
          highlightType: 'replacement-original'
        }),
        { match: expect.any(Function), split: true }
      );
      
      // Verify new text gets inserted and styled
      expect(Transforms.insertText).toHaveBeenCalledWith(editor, 'universe');
    });

    test('should apply replacement-new styling to new text', () => {
      const replaceRange = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      Editor.string.mockReturnValueOnce('world');
      
      controller.replaceTextAsPreview('universe', replaceRange, 'replacement');
      
      // Check that the new text gets the correct styling
      const setNodesCalls = Transforms.setNodes.mock.calls;
      const newTextStyling = setNodesCalls.find(call => 
        call[1].highlightType === 'replacement-new'
      );
      
      expect(newTextStyling).toBeTruthy();
      expect(newTextStyling[1]).toEqual(expect.objectContaining({
        'claude-preview': true,
        'preview-type': 'replacement',
        highlightType: 'replacement-new'
      }));
    });
  });

  describe('Requirement 6.4: Replacement preview acceptance removes original and keeps new text', () => {
    test('should remove original text and keep new text when accepting replacement preview', () => {
      // First create a replacement preview
      const replaceRange = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      Editor.string.mockReturnValueOnce('world');
      const createResult = controller.replaceTextAsPreview('universe', replaceRange, 'replacement');
      
      expect(createResult.success).toBe(true);
      
      // Now accept the preview
      const acceptResult = controller.applyPreviewPermanently(createResult.previewId);
      
      expect(acceptResult.success).toBe(true);
      
      // Verify original text is deleted
      expect(Transforms.delete).toHaveBeenCalled();
      
      // Verify new text styling is removed (making it permanent)
      expect(Transforms.unsetNodes).toHaveBeenCalledWith(
        editor,
        ['claude-preview', 'preview-id', 'preview-type', 'highlightType'],
        { match: expect.any(Function), split: true }
      );
    });
  });

  describe('Requirement 6.5: Replacement preview rejection removes new text and restores original', () => {
    test('should remove new text and restore original text when rejecting replacement preview', () => {
      // First create a replacement preview
      const replaceRange = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      Editor.string.mockReturnValueOnce('world');
      const createResult = controller.replaceTextAsPreview('universe', replaceRange, 'replacement');
      
      expect(createResult.success).toBe(true);
      
      // Now reject the preview
      const rejectResult = controller.removePreview(createResult.previewId);
      
      expect(rejectResult.success).toBe(true);
      
      // Verify new text is deleted
      expect(Transforms.delete).toHaveBeenCalled();
      
      // Verify original text styling is removed (restoring normal appearance)
      expect(Transforms.unsetNodes).toHaveBeenCalledWith(
        editor,
        ['claude-preview', 'preview-id', 'preview-type', 'preview-original', 'highlightType'],
        { match: expect.any(Function), split: true }
      );
    });
  });

  describe('Edge cases and error handling', () => {
    test('should handle invalid replacement range', () => {
      const result = controller.replaceTextAsPreview('universe', null, 'replacement');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('No selection or range specified');
    });

    test('should handle empty new text', () => {
      const replaceRange = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      const result = controller.replaceTextAsPreview('', replaceRange, 'replacement');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('New text must be a non-empty string');
    });

    test('should handle non-existent preview ID for acceptance', () => {
      const result = controller.applyPreviewPermanently('non-existent-id');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Preview not found');
    });

    test('should handle non-existent preview ID for rejection', () => {
      const result = controller.removePreview('non-existent-id');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Preview not found');
    });
  });

  describe('Preview state management', () => {
    test('should store replacement preview with correct metadata', () => {
      const replaceRange = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      Editor.string.mockReturnValueOnce('world');
      const result = controller.replaceTextAsPreview('universe', replaceRange, 'replacement');
      
      expect(result.success).toBe(true);
      
      // Check that the preview is stored in pendingChanges
      const pendingChanges = controller.getPendingChanges();
      expect(pendingChanges).toHaveLength(1);
      
      const preview = pendingChanges[0];
      expect(preview.type).toBe('replace');
      expect(preview.previewType).toBe('replacement');
      expect(preview.text).toBe('universe');
      expect(preview.originalText).toBe('world');
      expect(preview.originalRange).toEqual(replaceRange);
    });

    test('should clean up preview state after acceptance', () => {
      const replaceRange = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      Editor.string.mockReturnValueOnce('world');
      const createResult = controller.replaceTextAsPreview('universe', replaceRange, 'replacement');
      
      expect(controller.getPendingChanges()).toHaveLength(1);
      
      controller.applyPreviewPermanently(createResult.previewId);
      
      expect(controller.getPendingChanges()).toHaveLength(0);
    });

    test('should clean up preview state after rejection', () => {
      const replaceRange = {
        anchor: { path: [0, 0], offset: 6 },
        focus: { path: [0, 0], offset: 11 }
      };
      
      Editor.string.mockReturnValueOnce('world');
      const createResult = controller.replaceTextAsPreview('universe', replaceRange, 'replacement');
      
      expect(controller.getPendingChanges()).toHaveLength(1);
      
      controller.removePreview(createResult.previewId);
      
      expect(controller.getPendingChanges()).toHaveLength(0);
    });
  });
});