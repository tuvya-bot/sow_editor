/**
 * PreviewKeyboardHandler - Service for managing keyboard shortcuts and navigation for previews
 * Handles keyboard interactions including accept/reject shortcuts and Tab navigation between previews
 */

export class PreviewKeyboardHandler {
  constructor(previewController, editorElement) {
    this.previewController = previewController;
    this.editorElement = editorElement;
    this.isEnabled = true;
    this.focusedPreviewIndex = -1;
    this.previewElements = [];
    
    // Bind methods to preserve context
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.updatePreviewElements = this.updatePreviewElements.bind(this);
    
    // Initialize keyboard handling
    this.initialize();
  }

  /**
   * Initialize keyboard event listeners and preview tracking
   */
  initialize() {
    if (this.editorElement) {
      this.editorElement.addEventListener('keydown', this.handleKeyDown, true);
      this.editorElement.addEventListener('keyup', this.handleKeyUp, true);
    }
    
    // Listen for preview changes to update navigation
    this.previewController.addEventListener('preview:created', this.updatePreviewElements);
    this.previewController.addEventListener('preview:accepted', this.updatePreviewElements);
    this.previewController.addEventListener('preview:rejected', this.updatePreviewElements);
    
    // Initial update of preview elements
    this.updatePreviewElements();
  }

  /**
   * Update the list of preview elements for navigation
   */
  updatePreviewElements() {
    if (!this.editorElement) return;
    
    // Find all preview elements in the editor
    this.previewElements = Array.from(
      this.editorElement.querySelectorAll('[data-preview-id]')
    );
    
    // Group by preview ID to get unique previews
    const previewGroups = new Map();
    this.previewElements.forEach(element => {
      const previewId = element.getAttribute('data-preview-id');
      if (!previewGroups.has(previewId)) {
        previewGroups.set(previewId, []);
      }
      previewGroups.get(previewId).push(element);
    });
    
    // Store unique preview groups for navigation
    this.previewGroups = previewGroups;
    this.previewIds = Array.from(previewGroups.keys());
    
    // Reset focus index if it's out of bounds
    if (this.focusedPreviewIndex >= this.previewIds.length) {
      this.focusedPreviewIndex = -1;
    }
  }

  /**
   * Handle keydown events for preview shortcuts
   */
  handleKeyDown(event) {
    if (!this.isEnabled || this.previewIds.length === 0) return;
    
    const { key, ctrlKey, metaKey, shiftKey, altKey } = event;
    const isModifierPressed = ctrlKey || metaKey;
    
    // Handle Tab navigation between previews
    if (key === 'Tab' && !isModifierPressed) {
      this.handleTabNavigation(event, shiftKey);
      return;
    }
    
    // Handle preview-specific shortcuts when a preview is focused
    if (this.focusedPreviewIndex >= 0) {
      const focusedPreviewId = this.previewIds[this.focusedPreviewIndex];
      
      switch (key) {
        case 'Enter':
          if (isModifierPressed) {
            event.preventDefault();
            event.stopPropagation();
            this.acceptPreview(focusedPreviewId);
          }
          break;
          
        case 'Backspace':
          if (isModifierPressed) {
            event.preventDefault();
            event.stopPropagation();
            this.rejectPreview(focusedPreviewId);
          }
          break;
          
        case 'Escape':
          event.preventDefault();
          event.stopPropagation();
          this.clearFocus();
          break;
          
        case 'ArrowUp':
        case 'ArrowLeft':
          if (!isModifierPressed) {
            event.preventDefault();
            this.focusPreviousPreview();
          }
          break;
          
        case 'ArrowDown':
        case 'ArrowRight':
          if (!isModifierPressed) {
            event.preventDefault();
            this.focusNextPreview();
          }
          break;
          
        default:
          break;
      }
    }
    
    // Global shortcuts (work even when no preview is focused)
    if (isModifierPressed && shiftKey) {
      switch (key.toLowerCase()) {
        case 'a':
          // Ctrl+Shift+A: Accept all previews
          event.preventDefault();
          event.stopPropagation();
          this.acceptAllPreviews();
          break;
          
        case 'r':
          // Ctrl+Shift+R: Reject all previews
          event.preventDefault();
          event.stopPropagation();
          this.rejectAllPreviews();
          break;
          
        default:
          break;
      }
    }
  }

  /**
   * Handle keyup events (for future use)
   */
  handleKeyUp(event) {
    // Currently not used, but available for future enhancements
  }

  /**
   * Handle Tab navigation between previews
   */
  handleTabNavigation(event, isShiftPressed) {
    if (this.previewIds.length === 0) return;
    
    event.preventDefault();
    event.stopPropagation();
    
    if (isShiftPressed) {
      // Shift+Tab: Navigate to previous preview
      this.focusPreviousPreview();
    } else {
      // Tab: Navigate to next preview
      this.focusNextPreview();
    }
  }

  /**
   * Focus the next preview in sequence
   */
  focusNextPreview() {
    if (this.previewIds.length === 0) return;
    
    this.focusedPreviewIndex = (this.focusedPreviewIndex + 1) % this.previewIds.length;
    this.applyFocusToPreview(this.previewIds[this.focusedPreviewIndex]);
  }

  /**
   * Focus the previous preview in sequence
   */
  focusPreviousPreview() {
    if (this.previewIds.length === 0) return;
    
    this.focusedPreviewIndex = this.focusedPreviewIndex <= 0 
      ? this.previewIds.length - 1 
      : this.focusedPreviewIndex - 1;
    this.applyFocusToPreview(this.previewIds[this.focusedPreviewIndex]);
  }

  /**
   * Focus a specific preview by ID
   */
  focusPreview(previewId) {
    const index = this.previewIds.indexOf(previewId);
    if (index >= 0) {
      this.focusedPreviewIndex = index;
      this.applyFocusToPreview(previewId);
    }
  }

  /**
   * Apply visual focus to a preview
   */
  applyFocusToPreview(previewId) {
    // Remove focus from all previews
    this.clearAllPreviewFocus();
    
    // Add focus to the specified preview
    const previewElements = this.previewGroups.get(previewId) || [];
    previewElements.forEach(element => {
      element.classList.add('preview-focused');
      element.setAttribute('aria-selected', 'true');
    });
    
    // Scroll the first element into view
    if (previewElements.length > 0) {
      // Check if scrollIntoView is available (not in test environment)
      if (typeof previewElements[0].scrollIntoView === 'function') {
        previewElements[0].scrollIntoView({
          behavior: 'smooth',
          block: 'center',
          inline: 'nearest'
        });
      }
      
      // Set focus for screen readers
      if (typeof previewElements[0].focus === 'function') {
        previewElements[0].focus({ preventScroll: true });
      }
    }
    
    // Update PreviewController's active preview
    this.previewController.setActivePreview(previewId);
    
    // Emit focus event
    this.emitFocusEvent(previewId);
  }

  /**
   * Clear focus from all previews
   */
  clearAllPreviewFocus() {
    this.previewElements.forEach(element => {
      element.classList.remove('preview-focused');
      element.setAttribute('aria-selected', 'false');
    });
  }

  /**
   * Clear current focus
   */
  clearFocus() {
    this.clearAllPreviewFocus();
    this.focusedPreviewIndex = -1;
    this.previewController.setActivePreview(null);
    
    // Return focus to editor
    if (this.editorElement) {
      const editableElement = this.editorElement.querySelector('[contenteditable="true"]');
      if (editableElement) {
        editableElement.focus();
      }
    }
  }

  /**
   * Accept the specified preview
   */
  acceptPreview(previewId) {
    const result = this.previewController.acceptPreview(previewId);
    
    if (result.success) {
      // Move focus to next preview if available
      this.updatePreviewElements();
      if (this.previewIds.length > 0) {
        // Adjust focus index if needed
        if (this.focusedPreviewIndex >= this.previewIds.length) {
          this.focusedPreviewIndex = Math.max(0, this.previewIds.length - 1);
        }
        
        if (this.focusedPreviewIndex >= 0) {
          this.applyFocusToPreview(this.previewIds[this.focusedPreviewIndex]);
        }
      } else {
        this.clearFocus();
      }
      
      // Announce to screen readers
      this.announceToScreenReader(`Preview accepted. ${this.previewIds.length} previews remaining.`);
    } else {
      this.announceToScreenReader(`Failed to accept preview: ${result.error}`);
    }
  }

  /**
   * Reject the specified preview
   */
  rejectPreview(previewId) {
    const result = this.previewController.rejectPreview(previewId);
    
    if (result.success) {
      // Move focus to next preview if available
      this.updatePreviewElements();
      if (this.previewIds.length > 0) {
        // Adjust focus index if needed
        if (this.focusedPreviewIndex >= this.previewIds.length) {
          this.focusedPreviewIndex = Math.max(0, this.previewIds.length - 1);
        }
        
        if (this.focusedPreviewIndex >= 0) {
          this.applyFocusToPreview(this.previewIds[this.focusedPreviewIndex]);
        }
      } else {
        this.clearFocus();
      }
      
      // Announce to screen readers
      this.announceToScreenReader(`Preview rejected. ${this.previewIds.length} previews remaining.`);
    } else {
      this.announceToScreenReader(`Failed to reject preview: ${result.error}`);
    }
  }

  /**
   * Accept all previews
   */
  acceptAllPreviews() {
    const result = this.previewController.acceptAllPreviews();
    
    if (result.success) {
      this.clearFocus();
      this.announceToScreenReader(`All ${result.successCount} previews accepted.`);
    } else {
      this.announceToScreenReader(`Failed to accept all previews. ${result.successCount} of ${result.totalProcessed} succeeded.`);
    }
  }

  /**
   * Reject all previews
   */
  rejectAllPreviews() {
    const result = this.previewController.rejectAllPreviews();
    
    if (result.success) {
      this.clearFocus();
      this.announceToScreenReader(`All ${result.successCount} previews rejected.`);
    } else {
      this.announceToScreenReader(`Failed to reject all previews. ${result.successCount} of ${result.totalProcessed} succeeded.`);
    }
  }

  /**
   * Get the currently focused preview ID
   */
  getFocusedPreviewId() {
    return this.focusedPreviewIndex >= 0 ? this.previewIds[this.focusedPreviewIndex] : null;
  }

  /**
   * Check if a specific preview is focused
   */
  isPreviewFocused(previewId) {
    return this.getFocusedPreviewId() === previewId;
  }

  /**
   * Get focus information
   */
  getFocusInfo() {
    return {
      focusedPreviewId: this.getFocusedPreviewId(),
      focusedIndex: this.focusedPreviewIndex,
      totalPreviews: this.previewIds.length,
      hasNext: this.focusedPreviewIndex < this.previewIds.length - 1,
      hasPrevious: this.focusedPreviewIndex > 0
    };
  }

  /**
   * Enable keyboard handling
   */
  enable() {
    this.isEnabled = true;
  }

  /**
   * Disable keyboard handling
   */
  disable() {
    this.isEnabled = false;
    this.clearFocus();
  }

  /**
   * Emit focus event for other components to listen to
   */
  emitFocusEvent(previewId) {
    const event = new CustomEvent('preview:keyboard-focused', {
      detail: {
        previewId,
        focusInfo: this.getFocusInfo()
      },
      bubbles: true
    });
    
    if (this.editorElement) {
      this.editorElement.dispatchEvent(event);
    }
  }

  /**
   * Announce messages to screen readers
   */
  announceToScreenReader(message) {
    // Create or update live region for screen reader announcements
    let liveRegion = document.getElementById('preview-announcements');
    
    if (!liveRegion) {
      liveRegion = document.createElement('div');
      liveRegion.id = 'preview-announcements';
      liveRegion.setAttribute('aria-live', 'polite');
      liveRegion.setAttribute('aria-atomic', 'true');
      liveRegion.style.position = 'absolute';
      liveRegion.style.left = '-10000px';
      liveRegion.style.width = '1px';
      liveRegion.style.height = '1px';
      liveRegion.style.overflow = 'hidden';
      document.body.appendChild(liveRegion);
    }
    
    // Clear and set new message
    liveRegion.textContent = '';
    setTimeout(() => {
      liveRegion.textContent = message;
    }, 100);
  }

  /**
   * Cleanup event listeners and resources
   */
  destroy() {
    if (this.editorElement) {
      this.editorElement.removeEventListener('keydown', this.handleKeyDown, true);
      this.editorElement.removeEventListener('keyup', this.handleKeyUp, true);
    }
    
    // Remove preview controller listeners
    this.previewController.removeEventListener('preview:created', this.updatePreviewElements);
    this.previewController.removeEventListener('preview:accepted', this.updatePreviewElements);
    this.previewController.removeEventListener('preview:rejected', this.updatePreviewElements);
    
    // Clear focus and reset state
    this.clearFocus();
    this.previewElements = [];
    this.previewGroups = new Map();
    this.previewIds = [];
    this.focusedPreviewIndex = -1;
    
    // Remove live region
    const liveRegion = document.getElementById('preview-announcements');
    if (liveRegion) {
      liveRegion.remove();
    }
  }
}

export default PreviewKeyboardHandler;