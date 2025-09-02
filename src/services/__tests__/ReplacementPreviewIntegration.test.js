/**
 * Integration test for replacement preview functionality
 * Demonstrates the complete workflow for task 10
 */

import { EditorController } from '../editorController';
import { PreviewController } from '../PreviewController';

// Mock Slate editor with more realistic behavior
const createMockEditor = () => ({
  children: [{ type: 'paragraph', children: [{ text: 'Hello world! This is a test document.' }] }],
  selection: { anchor: { path: [0, 0], offset: 6 }, focus: { path: [0, 0], offset: 11 } },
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

describe('Replacement Preview Integration Test', () => {
  let editor;
  let editorController;
  let previewController;

  beforeEach(() => {
    editor = createMockEditor();
    editorController = new EditorController(editor);
    previewController = new PreviewController(editorController);
    
    // Reset mocks
    jest.clearAllMocks();
    
    // Setup realistic mock returns
    const { Editor } = require('slate');
    Editor.string.mockImplementation((editor, range) => {
      if (range && range.anchor.offset === 6 && range.focus.offset === 11) {
        return 'world'; // The selected text
      }
      return 'Hello world! This is a test document.';
    });
    Editor.after.mockReturnValue({ path: [0, 0], offset: 11 });
  });

  test('Complete replacement preview workflow', () => {
    // Step 1: Create a replacement preview through PreviewController
    const result = previewController.createPreview(
      'universe', 
      'replacement', 
      {
        range: { anchor: { path: [0, 0], offset: 6 }, focus: { path: [0, 0], offset: 11 } },
        originalContent: 'world'
      }
    );

    expect(result.success).toBe(true);
    expect(result.previewId).toBeDefined();

    // Step 2: Verify the preview was created correctly
    const preview = previewController.getPreview(result.previewId);
    expect(preview).toBeTruthy();
    expect(preview.type).toBe('replacement');
    expect(preview.content).toBe('universe');
    expect(preview.originalContent).toBe('world');

    // Step 3: Verify preview count
    expect(previewController.getPreviewCount()).toBe(1);
    expect(previewController.hasActivePreviews()).toBe(true);

    // Step 4: Accept the preview
    const acceptResult = previewController.acceptPreview(result.previewId);
    expect(acceptResult.success).toBe(true);

    // Step 5: Verify preview was cleaned up
    expect(previewController.getPreviewCount()).toBe(0);
    expect(previewController.hasActivePreviews()).toBe(false);
  });

  test('Replacement preview rejection workflow', () => {
    // Step 1: Create a replacement preview
    const result = previewController.createPreview(
      'universe', 
      'replacement', 
      {
        range: { anchor: { path: [0, 0], offset: 6 }, focus: { path: [0, 0], offset: 11 } },
        originalContent: 'world'
      }
    );

    expect(result.success).toBe(true);

    // Step 2: Reject the preview
    const rejectResult = previewController.rejectPreview(result.previewId);
    expect(rejectResult.success).toBe(true);

    // Step 3: Verify preview was cleaned up
    expect(previewController.getPreviewCount()).toBe(0);
    expect(previewController.hasActivePreviews()).toBe(false);
  });

  test('Multiple replacement previews management', () => {
    // Create multiple replacement previews
    const preview1 = previewController.createPreview(
      'universe', 
      'replacement', 
      {
        range: { anchor: { path: [0, 0], offset: 6 }, focus: { path: [0, 0], offset: 11 } },
        originalContent: 'world'
      }
    );

    const preview2 = previewController.createPreview(
      'document', 
      'replacement', 
      {
        range: { anchor: { path: [0, 0], offset: 20 }, focus: { path: [0, 0], offset: 24 } },
        originalContent: 'test'
      }
    );

    expect(preview1.success).toBe(true);
    expect(preview2.success).toBe(true);
    expect(previewController.getPreviewCount()).toBe(2);

    // Accept one, reject the other
    previewController.acceptPreview(preview1.previewId);
    previewController.rejectPreview(preview2.previewId);

    expect(previewController.getPreviewCount()).toBe(0);
  });

  test('Bulk operations with replacement previews', () => {
    // Create multiple replacement previews
    const preview1 = previewController.createPreview('universe', 'replacement', {
      range: { anchor: { path: [0, 0], offset: 6 }, focus: { path: [0, 0], offset: 11 } },
      originalContent: 'world'
    });

    const preview2 = previewController.createPreview('document', 'replacement', {
      range: { anchor: { path: [0, 0], offset: 20 }, focus: { path: [0, 0], offset: 24 } },
      originalContent: 'test'
    });

    expect(previewController.getPreviewCount()).toBe(2);

    // Accept all previews
    const acceptAllResult = previewController.acceptAllPreviews();
    expect(acceptAllResult.success).toBe(true);
    expect(acceptAllResult.successCount).toBe(2);
    expect(previewController.getPreviewCount()).toBe(0);
  });

  test('Preview navigation with replacement previews', () => {
    // Create multiple replacement previews
    const preview1 = previewController.createPreview('universe', 'replacement', {
      range: { anchor: { path: [0, 0], offset: 6 }, focus: { path: [0, 0], offset: 11 } },
      originalContent: 'world'
    });

    const preview2 = previewController.createPreview('document', 'replacement', {
      range: { anchor: { path: [0, 0], offset: 20 }, focus: { path: [0, 0], offset: 24 } },
      originalContent: 'test'
    });

    // Test navigation
    const nextResult = previewController.focusNextPreview();
    expect(nextResult.success).toBe(true);
    expect(previewController.getActivePreview()).toBeTruthy();

    const prevResult = previewController.focusPreviousPreview();
    expect(prevResult.success).toBe(true);
  });
});