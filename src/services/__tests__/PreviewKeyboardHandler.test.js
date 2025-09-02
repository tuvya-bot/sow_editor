/**
 * @jest-environment jsdom
 */

import { PreviewKeyboardHandler } from '../PreviewKeyboardHandler';
import { PreviewController } from '../PreviewController';

// Mock the PreviewController
jest.mock('../PreviewController');

describe('PreviewKeyboardHandler', () => {
  let mockPreviewController;
  let mockEditorElement;
  let keyboardHandler;

  beforeEach(() => {
    // Create mock editor element
    mockEditorElement = document.createElement('div');
    mockEditorElement.className = 'slate-editor';
    document.body.appendChild(mockEditorElement);

    // Create mock preview controller
    mockPreviewController = {
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      acceptPreview: jest.fn(),
      rejectPreview: jest.fn(),
      acceptAllPreviews: jest.fn(),
      rejectAllPreviews: jest.fn(),
      setActivePreview: jest.fn()
    };

    // Create keyboard handler
    keyboardHandler = new PreviewKeyboardHandler(mockPreviewController, mockEditorElement);
  });

  afterEach(() => {
    if (keyboardHandler) {
      keyboardHandler.destroy();
    }
    document.body.removeChild(mockEditorElement);
    jest.clearAllMocks();
  });

  describe('Initialization', () => {
    test('should initialize with correct properties', () => {
      expect(keyboardHandler.previewController).toBe(mockPreviewController);
      expect(keyboardHandler.editorElement).toBe(mockEditorElement);
      expect(keyboardHandler.isEnabled).toBe(true);
      expect(keyboardHandler.focusedPreviewIndex).toBe(-1);
      expect(keyboardHandler.previewElements).toEqual([]);
    });

    test('should add event listeners to editor element', () => {
      const addEventListenerSpy = jest.spyOn(mockEditorElement, 'addEventListener');
      
      // Create new handler to test initialization
      const newHandler = new PreviewKeyboardHandler(mockPreviewController, mockEditorElement);
      
      expect(addEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function), true);
      expect(addEventListenerSpy).toHaveBeenCalledWith('keyup', expect.any(Function), true);
      
      newHandler.destroy();
    });

    test('should register preview controller event listeners', () => {
      expect(mockPreviewController.addEventListener).toHaveBeenCalledWith('preview:created', expect.any(Function));
      expect(mockPreviewController.addEventListener).toHaveBeenCalledWith('preview:accepted', expect.any(Function));
      expect(mockPreviewController.addEventListener).toHaveBeenCalledWith('preview:rejected', expect.any(Function));
    });
  });

  describe('Preview Element Management', () => {
    beforeEach(() => {
      // Add some mock preview elements
      const preview1 = document.createElement('span');
      preview1.setAttribute('data-preview-id', 'preview-1');
      preview1.className = 'preview-suggestion';
      mockEditorElement.appendChild(preview1);

      const preview2 = document.createElement('span');
      preview2.setAttribute('data-preview-id', 'preview-2');
      preview2.className = 'preview-clarification';
      mockEditorElement.appendChild(preview2);

      const preview3 = document.createElement('span');
      preview3.setAttribute('data-preview-id', 'preview-1'); // Same ID as first
      preview3.className = 'preview-suggestion';
      mockEditorElement.appendChild(preview3);
    });

    test('should update preview elements correctly', () => {
      keyboardHandler.updatePreviewElements();

      expect(keyboardHandler.previewElements).toHaveLength(3);
      expect(keyboardHandler.previewIds).toEqual(['preview-1', 'preview-2']);
      expect(keyboardHandler.previewGroups.size).toBe(2);
      expect(keyboardHandler.previewGroups.get('preview-1')).toHaveLength(2);
      expect(keyboardHandler.previewGroups.get('preview-2')).toHaveLength(1);
    });

    test('should reset focus index when out of bounds', () => {
      keyboardHandler.focusedPreviewIndex = 5;
      keyboardHandler.updatePreviewElements();

      expect(keyboardHandler.focusedPreviewIndex).toBe(-1);
    });
  });

  describe('Keyboard Navigation', () => {
    beforeEach(() => {
      // Setup preview elements
      const preview1 = document.createElement('span');
      preview1.setAttribute('data-preview-id', 'preview-1');
      mockEditorElement.appendChild(preview1);

      const preview2 = document.createElement('span');
      preview2.setAttribute('data-preview-id', 'preview-2');
      mockEditorElement.appendChild(preview2);

      keyboardHandler.updatePreviewElements();
    });

    test('should focus next preview', () => {
      keyboardHandler.focusNextPreview();

      expect(keyboardHandler.focusedPreviewIndex).toBe(0);
      expect(mockPreviewController.setActivePreview).toHaveBeenCalledWith('preview-1');
    });

    test('should wrap around when focusing next preview at end', () => {
      keyboardHandler.focusedPreviewIndex = 1;
      keyboardHandler.focusNextPreview();

      expect(keyboardHandler.focusedPreviewIndex).toBe(0);
      expect(mockPreviewController.setActivePreview).toHaveBeenCalledWith('preview-1');
    });

    test('should focus previous preview', () => {
      keyboardHandler.focusedPreviewIndex = 1;
      keyboardHandler.focusPreviousPreview();

      expect(keyboardHandler.focusedPreviewIndex).toBe(0);
      expect(mockPreviewController.setActivePreview).toHaveBeenCalledWith('preview-1');
    });

    test('should wrap around when focusing previous preview at start', () => {
      keyboardHandler.focusedPreviewIndex = 0;
      keyboardHandler.focusPreviousPreview();

      expect(keyboardHandler.focusedPreviewIndex).toBe(1);
      expect(mockPreviewController.setActivePreview).toHaveBeenCalledWith('preview-2');
    });

    test('should focus specific preview by ID', () => {
      keyboardHandler.focusPreview('preview-2');

      expect(keyboardHandler.focusedPreviewIndex).toBe(1);
      expect(mockPreviewController.setActivePreview).toHaveBeenCalledWith('preview-2');
    });

    test('should not focus non-existent preview', () => {
      keyboardHandler.focusPreview('non-existent');

      expect(keyboardHandler.focusedPreviewIndex).toBe(-1);
      expect(mockPreviewController.setActivePreview).not.toHaveBeenCalled();
    });
  });

  describe('Keyboard Shortcuts', () => {
    beforeEach(() => {
      // Setup preview elements
      const preview1 = document.createElement('span');
      preview1.setAttribute('data-preview-id', 'preview-1');
      mockEditorElement.appendChild(preview1);

      keyboardHandler.updatePreviewElements();
      keyboardHandler.focusedPreviewIndex = 0;
    });

    test('should handle Ctrl+Enter to accept preview', () => {
      mockPreviewController.acceptPreview.mockReturnValue({ success: true });

      const event = new KeyboardEvent('keydown', {
        key: 'Enter',
        ctrlKey: true,
        bubbles: true
      });

      const preventDefaultSpy = jest.spyOn(event, 'preventDefault');
      const stopPropagationSpy = jest.spyOn(event, 'stopPropagation');

      mockEditorElement.dispatchEvent(event);

      expect(preventDefaultSpy).toHaveBeenCalled();
      expect(stopPropagationSpy).toHaveBeenCalled();
      expect(mockPreviewController.acceptPreview).toHaveBeenCalledWith('preview-1');
    });

    test('should handle Cmd+Enter to accept preview on Mac', () => {
      mockPreviewController.acceptPreview.mockReturnValue({ success: true });

      const event = new KeyboardEvent('keydown', {
        key: 'Enter',
        metaKey: true,
        bubbles: true
      });

      const preventDefaultSpy = jest.spyOn(event, 'preventDefault');
      mockEditorElement.dispatchEvent(event);

      expect(preventDefaultSpy).toHaveBeenCalled();
      expect(mockPreviewController.acceptPreview).toHaveBeenCalledWith('preview-1');
    });

    test('should handle Ctrl+Backspace to reject preview', () => {
      mockPreviewController.rejectPreview.mockReturnValue({ success: true });

      const event = new KeyboardEvent('keydown', {
        key: 'Backspace',
        ctrlKey: true,
        bubbles: true
      });

      const preventDefaultSpy = jest.spyOn(event, 'preventDefault');
      mockEditorElement.dispatchEvent(event);

      expect(preventDefaultSpy).toHaveBeenCalled();
      expect(mockPreviewController.rejectPreview).toHaveBeenCalledWith('preview-1');
    });

    test('should handle Tab navigation', () => {
      const event = new KeyboardEvent('keydown', {
        key: 'Tab',
        bubbles: true
      });

      const preventDefaultSpy = jest.spyOn(event, 'preventDefault');
      const focusNextSpy = jest.spyOn(keyboardHandler, 'focusNextPreview');

      mockEditorElement.dispatchEvent(event);

      expect(preventDefaultSpy).toHaveBeenCalled();
      expect(focusNextSpy).toHaveBeenCalled();
    });

    test('should handle Shift+Tab navigation', () => {
      const event = new KeyboardEvent('keydown', {
        key: 'Tab',
        shiftKey: true,
        bubbles: true
      });

      const preventDefaultSpy = jest.spyOn(event, 'preventDefault');
      const focusPreviousSpy = jest.spyOn(keyboardHandler, 'focusPreviousPreview');

      mockEditorElement.dispatchEvent(event);

      expect(preventDefaultSpy).toHaveBeenCalled();
      expect(focusPreviousSpy).toHaveBeenCalled();
    });

    test('should handle Escape to clear focus', () => {
      const event = new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true
      });

      const preventDefaultSpy = jest.spyOn(event, 'preventDefault');
      const clearFocusSpy = jest.spyOn(keyboardHandler, 'clearFocus');

      mockEditorElement.dispatchEvent(event);

      expect(preventDefaultSpy).toHaveBeenCalled();
      expect(clearFocusSpy).toHaveBeenCalled();
    });

    test('should handle arrow key navigation', () => {
      const rightEvent = new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        bubbles: true
      });

      const focusNextSpy = jest.spyOn(keyboardHandler, 'focusNextPreview');
      mockEditorElement.dispatchEvent(rightEvent);

      expect(focusNextSpy).toHaveBeenCalled();

      const leftEvent = new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        bubbles: true
      });

      const focusPreviousSpy = jest.spyOn(keyboardHandler, 'focusPreviousPreview');
      mockEditorElement.dispatchEvent(leftEvent);

      expect(focusPreviousSpy).toHaveBeenCalled();
    });
  });

  describe('Global Shortcuts', () => {
    beforeEach(() => {
      // Setup preview elements for global shortcuts to work
      const preview1 = document.createElement('span');
      preview1.setAttribute('data-preview-id', 'preview-1');
      mockEditorElement.appendChild(preview1);

      keyboardHandler.updatePreviewElements();
    });

    test('should handle Ctrl+Shift+A to accept all previews', () => {
      mockPreviewController.acceptAllPreviews.mockReturnValue({ success: true, successCount: 2 });

      const event = new KeyboardEvent('keydown', {
        key: 'a',
        ctrlKey: true,
        shiftKey: true,
        bubbles: true
      });

      const preventDefaultSpy = jest.spyOn(event, 'preventDefault');
      mockEditorElement.dispatchEvent(event);

      expect(preventDefaultSpy).toHaveBeenCalled();
      expect(mockPreviewController.acceptAllPreviews).toHaveBeenCalled();
    });

    test('should handle Ctrl+Shift+R to reject all previews', () => {
      mockPreviewController.rejectAllPreviews.mockReturnValue({ success: true, successCount: 2 });

      const event = new KeyboardEvent('keydown', {
        key: 'r',
        ctrlKey: true,
        shiftKey: true,
        bubbles: true
      });

      const preventDefaultSpy = jest.spyOn(event, 'preventDefault');
      mockEditorElement.dispatchEvent(event);

      expect(preventDefaultSpy).toHaveBeenCalled();
      expect(mockPreviewController.rejectAllPreviews).toHaveBeenCalled();
    });
  });

  describe('Focus Management', () => {
    beforeEach(() => {
      // Setup preview elements
      const preview1 = document.createElement('span');
      preview1.setAttribute('data-preview-id', 'preview-1');
      preview1.classList.add('preview-suggestion');
      mockEditorElement.appendChild(preview1);

      keyboardHandler.updatePreviewElements();
    });

    test('should apply focus to preview', () => {
      keyboardHandler.applyFocusToPreview('preview-1');

      const previewElement = mockEditorElement.querySelector('[data-preview-id="preview-1"]');
      expect(previewElement.classList.contains('preview-focused')).toBe(true);
      expect(previewElement.getAttribute('aria-selected')).toBe('true');
    });

    test('should clear all preview focus', () => {
      // First apply focus
      keyboardHandler.applyFocusToPreview('preview-1');
      
      // Then clear it
      keyboardHandler.clearAllPreviewFocus();

      const previewElement = mockEditorElement.querySelector('[data-preview-id="preview-1"]');
      expect(previewElement.classList.contains('preview-focused')).toBe(false);
      expect(previewElement.getAttribute('aria-selected')).toBe('false');
    });

    test('should clear focus and reset state', () => {
      keyboardHandler.focusedPreviewIndex = 0;
      keyboardHandler.clearFocus();

      expect(keyboardHandler.focusedPreviewIndex).toBe(-1);
      expect(mockPreviewController.setActivePreview).toHaveBeenCalledWith(null);
    });
  });

  describe('Focus Information', () => {
    beforeEach(() => {
      // Setup preview elements
      const preview1 = document.createElement('span');
      preview1.setAttribute('data-preview-id', 'preview-1');
      mockEditorElement.appendChild(preview1);

      const preview2 = document.createElement('span');
      preview2.setAttribute('data-preview-id', 'preview-2');
      mockEditorElement.appendChild(preview2);

      keyboardHandler.updatePreviewElements();
    });

    test('should return correct focus info', () => {
      keyboardHandler.focusedPreviewIndex = 0;

      const focusInfo = keyboardHandler.getFocusInfo();

      expect(focusInfo).toEqual({
        focusedPreviewId: 'preview-1',
        focusedIndex: 0,
        totalPreviews: 2,
        hasNext: true,
        hasPrevious: false
      });
    });

    test('should return null for focused preview ID when no focus', () => {
      expect(keyboardHandler.getFocusedPreviewId()).toBeNull();
    });

    test('should check if specific preview is focused', () => {
      keyboardHandler.focusedPreviewIndex = 1;

      expect(keyboardHandler.isPreviewFocused('preview-2')).toBe(true);
      expect(keyboardHandler.isPreviewFocused('preview-1')).toBe(false);
    });
  });

  describe('Enable/Disable', () => {
    test('should enable keyboard handling', () => {
      keyboardHandler.disable();
      expect(keyboardHandler.isEnabled).toBe(false);

      keyboardHandler.enable();
      expect(keyboardHandler.isEnabled).toBe(true);
    });

    test('should disable keyboard handling and clear focus', () => {
      keyboardHandler.focusedPreviewIndex = 0;
      const clearFocusSpy = jest.spyOn(keyboardHandler, 'clearFocus');

      keyboardHandler.disable();

      expect(keyboardHandler.isEnabled).toBe(false);
      expect(clearFocusSpy).toHaveBeenCalled();
    });

    test('should not handle events when disabled', () => {
      keyboardHandler.disable();

      const event = new KeyboardEvent('keydown', {
        key: 'Tab',
        bubbles: true
      });

      const preventDefaultSpy = jest.spyOn(event, 'preventDefault');
      mockEditorElement.dispatchEvent(event);

      expect(preventDefaultSpy).not.toHaveBeenCalled();
    });
  });

  describe('Screen Reader Announcements', () => {
    test('should create live region for announcements', () => {
      keyboardHandler.announceToScreenReader('Test message');

      const liveRegion = document.getElementById('preview-announcements');
      expect(liveRegion).toBeTruthy();
      expect(liveRegion.getAttribute('aria-live')).toBe('polite');
      expect(liveRegion.getAttribute('aria-atomic')).toBe('true');
    });

    test('should announce messages to screen reader', (done) => {
      keyboardHandler.announceToScreenReader('Test announcement');

      setTimeout(() => {
        const liveRegion = document.getElementById('preview-announcements');
        expect(liveRegion.textContent).toBe('Test announcement');
        done();
      }, 150);
    });
  });

  describe('Cleanup', () => {
    test('should remove event listeners on destroy', () => {
      const removeEventListenerSpy = jest.spyOn(mockEditorElement, 'removeEventListener');

      keyboardHandler.destroy();

      expect(removeEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function), true);
      expect(removeEventListenerSpy).toHaveBeenCalledWith('keyup', expect.any(Function), true);
      expect(mockPreviewController.removeEventListener).toHaveBeenCalledTimes(3);
    });

    test('should reset state on destroy', () => {
      keyboardHandler.focusedPreviewIndex = 1;
      keyboardHandler.destroy();

      expect(keyboardHandler.previewElements).toEqual([]);
      expect(keyboardHandler.previewIds).toEqual([]);
      expect(keyboardHandler.focusedPreviewIndex).toBe(-1);
    });

    test('should remove live region on destroy', () => {
      keyboardHandler.announceToScreenReader('Test');
      keyboardHandler.destroy();

      const liveRegion = document.getElementById('preview-announcements');
      expect(liveRegion).toBeNull();
    });
  });
});