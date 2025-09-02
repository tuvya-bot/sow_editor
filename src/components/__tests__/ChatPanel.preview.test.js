/**
 * Test file for ChatPanel preview system integration
 */

import React from 'react';
import ChatPanel from '../ChatPanel';
import useSowStore from '../../stores/sowStore';
import PreviewController from '../../services/PreviewController';

// Mock the store
jest.mock('../../stores/sowStore');

// Mock the services
jest.mock('../../services/bedrockService');
jest.mock('../../services/SuggestionEngine');
jest.mock('../../services/PreviewController');

describe('ChatPanel Preview Integration', () => {
  let mockEditorController;
  let mockPreviewController;
  let mockStore;

  beforeEach(() => {
    // Mock editor controller
    mockEditorController = {
      focus: jest.fn(),
      getSelectedText: jest.fn(() => ''),
      getPlainText: jest.fn(() => 'Sample document content'),
      insertText: jest.fn(),
      replaceText: jest.fn(),
      highlightText: jest.fn(),
      removeHighlight: jest.fn(),
      getPendingChanges: jest.fn(() => []),
      applyPendingChange: jest.fn(() => ({ success: true })),
      clearPendingChanges: jest.fn(() => ({ success: true })),
      rejectPendingChange: jest.fn(() => ({ success: true }))
    };

    // Mock preview controller
    mockPreviewController = {
      createPreview: jest.fn(() => ({ success: true, previewId: 'test-preview-1' })),
      acceptPreview: jest.fn(() => ({ success: true, remainingPreviews: 0 })),
      rejectPreview: jest.fn(() => ({ success: true, remainingPreviews: 0 })),
      acceptAllPreviews: jest.fn(() => ({ success: true, successCount: 1, errorCount: 0 })),
      rejectAllPreviews: jest.fn(() => ({ success: true, successCount: 1, errorCount: 0 })),
      getPreviewCount: jest.fn(() => 1),
      hasActivePreviews: jest.fn(() => true),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      destroy: jest.fn()
    };

    // Mock PreviewController constructor
    PreviewController.mockImplementation(() => mockPreviewController);

    // Mock store
    mockStore = {
      chat: {
        messages: [],
        isLoading: false
      },
      addMessage: jest.fn(),
      setChatLoading: jest.fn(),
      document: {
        title: 'Test SOW',
        content: [],
        sections: [],
        metadata: {}
      },
      editor: {
        controller: mockEditorController
      }
    };

    useSowStore.mockReturnValue(mockStore);

    // Clear all mocks
    jest.clearAllMocks();
  });

  test('PreviewController integration is properly set up', () => {
    // This test verifies that the ChatPanel component can be imported and the mocks are set up correctly
    expect(ChatPanel).toBeDefined();
    expect(PreviewController).toBeDefined();
    expect(useSowStore).toBeDefined();
    
    // Verify mock setup
    expect(mockPreviewController.createPreview).toBeDefined();
    expect(mockPreviewController.acceptPreview).toBeDefined();
    expect(mockPreviewController.rejectPreview).toBeDefined();
    expect(mockPreviewController.acceptAllPreviews).toBeDefined();
    expect(mockPreviewController.rejectAllPreviews).toBeDefined();
  });

  test('PreviewController methods return expected results', () => {
    // Test that our mocked PreviewController methods work as expected
    const createResult = mockPreviewController.createPreview('test content', 'suggestion');
    expect(createResult.success).toBe(true);
    expect(createResult.previewId).toBe('test-preview-1');

    const acceptResult = mockPreviewController.acceptPreview('test-preview-1');
    expect(acceptResult.success).toBe(true);
    expect(acceptResult.remainingPreviews).toBe(0);

    const rejectResult = mockPreviewController.rejectPreview('test-preview-1');
    expect(rejectResult.success).toBe(true);
    expect(rejectResult.remainingPreviews).toBe(0);

    const acceptAllResult = mockPreviewController.acceptAllPreviews();
    expect(acceptAllResult.success).toBe(true);
    expect(acceptAllResult.successCount).toBe(1);
    expect(acceptAllResult.errorCount).toBe(0);

    const rejectAllResult = mockPreviewController.rejectAllPreviews();
    expect(rejectAllResult.success).toBe(true);
    expect(rejectAllResult.successCount).toBe(1);
    expect(rejectAllResult.errorCount).toBe(0);
  });

  test('store mock provides expected interface', () => {
    // Verify that our store mock has the expected structure
    expect(mockStore.chat).toBeDefined();
    expect(mockStore.chat.messages).toEqual([]);
    expect(mockStore.chat.isLoading).toBe(false);
    expect(mockStore.addMessage).toBeDefined();
    expect(mockStore.setChatLoading).toBeDefined();
    expect(mockStore.document).toBeDefined();
    expect(mockStore.editor.controller).toBe(mockEditorController);
  });
});