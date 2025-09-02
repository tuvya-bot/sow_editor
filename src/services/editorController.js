import { Transforms, Editor, Range, Point, Text } from 'slate';

/**
 * EditorController - Service for programmatic manipulation of Slate editor
 * Handles inserting, replacing, and highlighting text based on Claude's suggestions
 * Enhanced with comprehensive preview capabilities for the advanced SOW system
 */
export class EditorController {
  constructor(editor) {
    this.editor = editor;
    this.pendingChanges = [];
    this.cursorPositions = new Map(); // Store cursor positions for preview operations
    this.criticMarkupService = null; // Will be set externally for advanced previews
  }

  /**
   * Set the SimpleCriticMarkup service for demo functionality
   * @param {SimpleCriticMarkup} service - The SimpleCriticMarkup service instance
   */
  setSimpleCriticMarkup(service) {
    this.simpleCriticMarkup = service;
  }

  /**
   * Insert text at the current cursor position or end of document
   */
  insertText(text, options = {}) {
    const { at, preview = false } = options;
    
    if (preview) {
      return this.previewChange({
        type: 'insert',
        text,
        at: at || this.getInsertionPoint(),
        id: Date.now()
      });
    }

    try {
      // If no position specified, insert at end of document
      const insertAt = at || this.getInsertionPoint();
      
      // Focus the editor and set selection
      Transforms.select(this.editor, insertAt);
      
      // Insert the text
      Transforms.insertText(this.editor, text);
      
      return { success: true, position: insertAt };
    } catch (error) {
      console.error('Error inserting text:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Replace selected text or text at specified range
   */
  replaceText(newText, options = {}) {
    const { at, preview = false } = options;
    
    if (preview) {
      return this.previewChange({
        type: 'replace',
        text: newText,
        at: at || this.editor.selection,
        id: Date.now()
      });
    }

    try {
      const replaceAt = at || this.editor.selection;
      
      if (!replaceAt) {
        throw new Error('No selection or range specified for replacement');
      }

      // Select the range and replace with new text
      Transforms.select(this.editor, replaceAt);
      Transforms.delete(this.editor);
      Transforms.insertText(this.editor, newText);
      
      return { success: true, position: replaceAt };
    } catch (error) {
      console.error('Error replacing text:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Highlight text for user attention (e.g., ambiguous content)
   */
  highlightText(range, options = {}) {
    const { type = 'suggestion', className = 'claude-highlight' } = options;
    
    try {
      // Add highlight mark to the specified range
      Transforms.select(this.editor, range);
      Transforms.setNodes(
        this.editor,
        { [className]: true, highlightType: type },
        { match: n => Editor.isText(n), split: true }
      );
      
      return { success: true, range };
    } catch (error) {
      console.error('Error highlighting text:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Remove highlights from specified range or all highlights
   */
  removeHighlight(range = null, className = 'claude-highlight') {
    try {
      const targetRange = range || {
        anchor: Editor.start(this.editor, []),
        focus: Editor.end(this.editor, [])
      };

      Transforms.select(this.editor, targetRange);
      Transforms.unsetNodes(
        this.editor,
        [className, 'highlightType'],
        { match: n => Editor.isText(n), split: true }
      );
      
      return { success: true };
    } catch (error) {
      console.error('Error removing highlight:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get the appropriate insertion point (end of document or current selection)
   */
  getInsertionPoint() {
    // If there's a current selection, use it
    if (this.editor.selection && this.editor.selection.anchor && this.editor.selection.focus) {
      return this.editor.selection;
    }
    
    // Default to end of document
    try {
      const endPoint = Editor.end(this.editor, []);
      return { anchor: endPoint, focus: endPoint };
    } catch (error) {
      // Fallback: create a selection at the start of the first node
      console.warn('Could not get end point, using fallback selection');
      return { 
        anchor: { path: [0], offset: 0 }, 
        focus: { path: [0], offset: 0 } 
      };
    }
  }

  /**
   * Preview a change by inserting it directly in the editor with special formatting
   */
  previewChange(change) {
    const changeId = change.id || Date.now();
    
    try {
      // Get insertion point
      const insertAt = change.at || this.getInsertionPoint();
      
      // Store the original state for potential rollback
      const originalSelection = this.editor.selection;
      
      // Insert the preview text with special formatting
      Transforms.select(this.editor, insertAt);
      
      // Insert the text with preview formatting
      Transforms.insertText(this.editor, change.text);
      
      // Get the range of the inserted text
      const insertedRange = {
        anchor: insertAt.anchor,
        focus: Editor.after(this.editor, insertAt.anchor, { distance: change.text.length })
      };
      
      // Apply preview styling to the inserted text
      Transforms.select(this.editor, insertedRange);
      Transforms.setNodes(
        this.editor,
        { 
          'claude-preview': true, 
          'preview-id': changeId,
          highlightType: 'preview' 
        },
        { match: n => Editor.isText(n), split: true }
      );
      
      // Store the change with the range information
      this.pendingChanges.push({
        ...change,
        id: changeId,
        range: insertedRange,
        originalSelection,
        timestamp: new Date().toISOString()
      });

      // Restore original selection or move cursor to end of inserted text
      if (originalSelection) {
        Transforms.select(this.editor, Editor.after(this.editor, insertedRange.focus) || insertedRange.focus);
      }

      // Scroll to the newly inserted content
      this.scrollToRange(insertedRange);

      return {
        success: true,
        changeId,
        preview: true,
        range: insertedRange
      };
    } catch (error) {
      console.error('Error creating preview:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Apply a pending change by ID (convert preview to permanent)
   * @deprecated Use applyPreviewPermanently instead
   */
  applyPendingChange(changeId) {
    // Delegate to the enhanced method for backward compatibility
    return this.applyPreviewPermanently(changeId);
  }

  /**
   * Reject a pending change by ID (remove preview text)
   * @deprecated Use removePreview instead
   */
  rejectPendingChange(changeId) {
    // Delegate to the enhanced method for backward compatibility
    return this.removePreview(changeId);
  }

  /**
   * Get all pending changes
   */
  getPendingChanges() {
    return [...this.pendingChanges];
  }

  /**
   * Clear all pending changes (remove all preview text)
   */
  clearPendingChanges() {
    // Remove all preview text in reverse order to avoid range issues
    const sortedChanges = [...this.pendingChanges].sort((a, b) => {
      if (!a.range || !b.range) return 0;
      // Sort by position in document (later positions first)
      return Editor.compare(this.editor, b.range.anchor, a.range.anchor);
    });

    sortedChanges.forEach(change => {
      if (change.range) {
        try {
          // Use the enhanced removePreview method for proper cleanup
          this.removePreview(change.id);
        } catch (error) {
          console.warn('Error removing preview text:', error);
          // Fallback to simple deletion
          try {
            Transforms.select(this.editor, change.range);
            Transforms.delete(this.editor);
          } catch (fallbackError) {
            console.warn('Fallback deletion also failed:', fallbackError);
          }
        }
      }
    });
    
    // Clear all remaining state
    this.pendingChanges = [];
    this.cursorPositions.clear();
    
    return { success: true };
  }

  /**
   * Get current editor content as plain text
   */
  getPlainText() {
    try {
      // Ensure document structure exists
      if (!this.editor.children || this.editor.children.length === 0) {
        return '';
      }
      
      // Try to get the full text content
      return Editor.string(this.editor, []);
      
    } catch (error) {
      console.warn('Could not get plain text, document may be empty:', error);
      
      // Fallback: manually extract text from nodes
      try {
        let text = '';
        for (const [node] of Editor.nodes(this.editor, { match: n => Text.isText(n) })) {
          text += node.text || '';
        }
        return text;
      } catch (fallbackError) {
        console.warn('Fallback text extraction also failed:', fallbackError);
        return '';
      }
    }
  }

  /**
   * Get current selection as plain text
   */
  getSelectedText() {
    if (!this.editor.selection) {
      return '';
    }
    
    return Editor.string(this.editor, this.editor.selection);
  }

  /**
   * Focus the editor
   */
  focus() {
    try {
      // Focus the editor element
      const editorElement = document.querySelector('[data-slate-editor="true"]');
      if (editorElement) {
        editorElement.focus();
      }
      return { success: true };
    } catch (error) {
      console.error('Error focusing editor:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Scroll to a specific range in the editor
   */
  scrollToRange(range) {
    try {
      // Skip scrolling in test environment or if DOM APIs are not available
      if (typeof window === 'undefined' || !window.getSelection) {
        return { success: true };
      }

      // Get the DOM element for the range
      const domRange = window.getSelection();
      if (!domRange || domRange.rangeCount > 0) {
        domRange?.removeAllRanges();
      }
      
      // Create a temporary selection to get the DOM position
      Transforms.select(this.editor, range);
      
      // Get the selected element and scroll it into view
      setTimeout(() => {
        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0) {
          const domRange = selection.getRangeAt(0);
          const rect = domRange.getBoundingClientRect();
          
          // Scroll the editor container to show the new content
          const editorContainer = document.querySelector('.slate-editor');
          if (editorContainer && rect.top > window.innerHeight * 0.8) {
            const element = domRange.startContainer.nodeType === Node.TEXT_NODE 
              ? domRange.startContainer.parentElement 
              : domRange.startContainer;
            
            element.scrollIntoView({ 
              behavior: 'smooth', 
              block: 'center',
              inline: 'nearest'
            });
          }
        }
      }, 100);
      
      return { success: true };
    } catch (error) {
      // Don't log errors in test environment
      if (typeof jest === 'undefined') {
        console.error('Error scrolling to range:', error);
      }
      return { success: false, error: error.message };
    }
  }

  // ===== ENHANCED PREVIEW CAPABILITIES =====

  /**
   * Insert text as a preview with immediate application and highlighting
   * @param {string} text - Text to insert as preview
   * @param {string} type - Preview type (suggestion, clarification, template, replacement)
   * @param {Object} options - Additional options
   * @returns {Object} Result object with preview information
   */
  insertTextAsPreview(text, type = 'suggestion', options = {}) {
    // Use CriticMarkup service if available for better preview experience
    if (this.criticMarkupService) {
      console.log('🎨 Using CriticMarkup service for preview');
      const change = this.criticMarkupService.addInsertion(text, options.at, options.metadata);
      
      if (change) {
        return {
          success: true,
          previewId: change.id,
          range: change.range,
          type: 'insert',
          previewType: type,
          applied: true,
          criticMarkup: true
        };
      }
    }

    // Fallback to legacy preview system
    console.log('📝 Using legacy preview system');
    return this.insertTextAsPreviewLegacy(text, type, options);
  }

  /**
   * Legacy preview system (kept for backward compatibility)
   */
  insertTextAsPreviewLegacy(text, type = 'suggestion', options = {}) {
    const { at, previewId, metadata = {} } = options;
    
    try {
      // Validate input
      if (!text || typeof text !== 'string') {
        throw new Error('Text must be a non-empty string');
      }

      // Generate preview ID if not provided
      const changeId = previewId || `preview_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Store current cursor position for restoration
      const originalSelection = this.editor.selection;
      this.storeCursorPosition(changeId, originalSelection);
      
      // Determine insertion point
      let insertAt = at || this.getInsertionPoint();
      
      // Validate and fix the insertion point if needed
      if (!insertAt || !insertAt.anchor || !insertAt.focus) {
        try {
          const endPoint = Editor.end(this.editor, []);
          insertAt = { anchor: endPoint, focus: endPoint };
        } catch (error) {
          insertAt = { 
            anchor: { path: [0], offset: 0 }, 
            focus: { path: [0], offset: 0 } 
          };
        }
      }
      
      // Insert the text immediately (not as preview)
      try {
        console.log('🎯 Inserting text at position:', insertAt);
        Transforms.select(this.editor, insertAt);
        
        const needsSpacing = this.editor.selection && 
          this.editor.selection.anchor.offset > 0;
        
        const textToInsert = needsSpacing ? '\n\n' + text : text;
        console.log('📝 Text to insert:', textToInsert);
        
        Transforms.insertText(this.editor, textToInsert);
        
        // Calculate the range of the inserted text
        const insertedRange = {
          anchor: insertAt.anchor,
          focus: Editor.after(this.editor, insertAt.anchor, { distance: textToInsert.length })
        };
        
        console.log('📍 Inserted range:', insertedRange);
        
        // Apply highlighting to show this is a recent change
        this.applyChangeHighlighting(insertedRange, type, changeId);
        
        // Store the change for potential undo
        const changeRecord = {
          id: changeId,
          type: 'insert',
          previewType: type,
          text: textToInsert,
          range: insertedRange,
          originalSelection,
          timestamp: new Date().toISOString(),
          metadata,
          applied: true // Change is already applied
        };
        
        this.pendingChanges.push(changeRecord);
        console.log('📊 Stored change record:', changeRecord);
        
        // Auto-scroll to show the change
        this.scrollToRange(insertedRange);
        
        // Position cursor after the inserted text - with error handling
        try {
          const afterPosition = Editor.after(this.editor, insertedRange.focus);
          if (afterPosition) {
            // Validate the position before setting selection
            const node = Editor.node(this.editor, afterPosition.path);
            if (node) {
              Transforms.select(this.editor, { anchor: afterPosition, focus: afterPosition });
            }
          }
        } catch (cursorError) {
          console.warn('Could not position cursor after insert, using safe fallback:', cursorError);
          // Fallback: position at end of document
          try {
            const endPoint = Editor.end(this.editor, []);
            Transforms.select(this.editor, { anchor: endPoint, focus: endPoint });
          } catch (fallbackError) {
            console.warn('Could not set fallback cursor position:', fallbackError);
          }
        }
        
        console.log('✅ Text inserted with highlighting:', changeId);
        
        return {
          success: true,
          previewId: changeId,
          range: insertedRange,
          type: 'insert',
          previewType: type,
          applied: true
        };
        
      } catch (innerError) {
        console.error('Error during text insertion:', innerError);
        throw innerError;
      }
    } catch (error) {
      console.error('Error inserting text as preview:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get all pending changes
   * @returns {Array} Array of pending changes
   */
  getPendingChanges() {
    return this.pendingChanges || [];
  }

  /**
   * Clear all pending changes
   */
  clearPendingChanges() {
    this.pendingChanges = [];
  }

  /**
   * Apply highlighting to show recent changes
   * @param {Object} range - Range to highlight
   * @param {string} type - Change type
   * @param {string} changeId - Change ID
   * @param {string} variant - Styling variant (optional)
   */
  applyChangeHighlighting(range, type, changeId, variant = null) {
    try {
      const styleProps = {
        aiChange: true,
        changeId: changeId,
        changeType: type,
        changeHighlight: variant || type
      };

      Transforms.select(this.editor, range);
      Transforms.setNodes(
        this.editor,
        styleProps,
        { 
          match: n => Text.isText(n),
          split: true 
        }
      );
      
      console.log('✅ Applied highlighting to change:', changeId, styleProps);
    } catch (error) {
      console.error('Error applying change highlighting:', error);
    }
  }

  /**
   * Get all pending changes
   * @returns {Array} Array of pending changes
   */
  getPendingChanges() {
    return this.pendingChanges || [];
  }

  /**
   * Clear all pending changes
   */
  clearPendingChanges() {
    this.pendingChanges = [];
  }

  /**
   * Find a specific section in the document text with improved matching
   * @param {string} sectionTitle - The section title to find (e.g., "Project Overview", "1. Project Overview", "Revision History")
   * @returns {Object|null} Range object with start and end positions, or null if not found
   */
  findSection(sectionTitle) {
    try {
      const fullText = this.getPlainText();
      if (!fullText) return null;

      console.log(`🔍 Enhanced search for: "${sectionTitle}"`);
      console.log(`📄 Document content preview:`, fullText.substring(0, 500) + '...');

      // Normalize the search text for matching
      const normalizedSearch = sectionTitle.toLowerCase().trim();
      
      // Try multiple search strategies
      
      // 1. Exact match search (case-insensitive)
      const exactMatch = this.findExactTextMatch(fullText, normalizedSearch);
      if (exactMatch) {
        console.log('✅ Found exact match');
        return exactMatch;
      }
      
      // 2. Table field search (look for patterns like "Field:" or "Field |")
      const tableMatch = this.findTableField(fullText, normalizedSearch);
      if (tableMatch) {
        console.log('✅ Found in table');
        return tableMatch;
      }
      
      // 3. Section header search (original logic)
      const sectionMatch = this.findSectionHeader(fullText, normalizedSearch);
      if (sectionMatch) {
        console.log('✅ Found as section header');
        return sectionMatch;
      }
      
      // 4. Partial match search
      const partialMatch = this.findPartialMatch(fullText, normalizedSearch);
      if (partialMatch) {
        console.log('✅ Found partial match');
        return partialMatch;
      }
      
      console.log('❌ No match found for:', sectionTitle);
      return null;
      
    } catch (error) {
      console.error('Error in enhanced findSection:', error);
      return null;
    }
  }

  /**
   * Find exact text match in document
   */
  findExactTextMatch(fullText, searchText) {
    const index = fullText.toLowerCase().indexOf(searchText);
    if (index !== -1) {
      return this.stringIndicesToSlateRange(index, index + searchText.length);
    }
    return null;
  }

  /**
   * Find text within table structures - enhanced for common SOW patterns
   */
  findTableField(fullText, searchText) {
    const lines = fullText.split('\n');
    
    // Enhanced patterns for SOW documents
    const searchPatterns = [
      searchText,
      searchText.replace(/^\d+\.\d+\s*/, ''), // Remove numbering like "1.1 "
      searchText.replace(/^\d+\.\s*/, ''), // Remove numbering like "1. "
      searchText.split(' ').pop(), // Just the last word (e.g., "Duration")
      'duration',
      'project duration',
      'timeline',
      'schedule'
    ];
    
    console.log('🔍 Searching for table patterns:', searchPatterns);
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lowerLine = line.toLowerCase();
      
      // Check for various table and structured content patterns
      const isTableLike = 
        lowerLine.includes('|') ||           // Markdown tables
        lowerLine.includes(':') ||           // Field: Value pairs
        lowerLine.includes('duration') ||    // Duration-related content
        lowerLine.includes('timeline') ||    // Timeline content
        lowerLine.includes('schedule') ||    // Schedule content
        /^\s*\d+\.\d+/.test(line) ||        // Numbered items like "1.1"
        /^\s*-\s+/.test(line) ||            // Bullet points
        /^\s*\*\s+/.test(line);             // Asterisk bullets
      
      if (isTableLike) {
        // Check if any of our search patterns match this line
        for (const pattern of searchPatterns) {
          if (lowerLine.includes(pattern.toLowerCase())) {
            console.log(`📊 Found table match on line ${i}: "${line}"`);
            console.log(`🎯 Matched pattern: "${pattern}"`);
            
            // Find the position of this line in the full text
            let lineStart = 0;
            for (let j = 0; j < i; j++) {
              lineStart += lines[j].length + 1; // +1 for newline
            }
            
            // Try to find the specific field within the line
            const fieldMatch = this.findFieldInLine(line, pattern);
            if (fieldMatch) {
              console.log(`🎯 Found field within line:`, fieldMatch);
              return this.stringIndicesToSlateRange(
                lineStart + fieldMatch.start,
                lineStart + fieldMatch.end
              );
            }
            
            // Fallback: return the entire line
            console.log(`📝 Using entire line as fallback`);
            return this.stringIndicesToSlateRange(lineStart, lineStart + line.length);
          }
        }
      }
    }
    
    console.log('❌ No table patterns found');
    return null;
  }

  /**
   * Enhanced field detection within a line
   */
  findFieldInLine(line, searchText) {
    const lowerLine = line.toLowerCase();
    const lowerSearch = searchText.toLowerCase();
    
    console.log(`🔍 Searching within line: "${line}"`);
    console.log(`🎯 Looking for: "${searchText}"`);
    
    // Look for patterns like "Duration:" or "Project Duration" or "1.1 Duration"
    const patterns = [
      lowerSearch,
      lowerSearch.replace(/^\d+\.\d+\s*/, ''), // Remove "1.1 "
      lowerSearch.replace(/^\d+\.\s*/, ''),    // Remove "1. "
      lowerSearch.split(' ').pop(),            // Just last word
      'duration',
      'project duration',
      'timeline',
      'schedule'
    ];
    
    for (const pattern of patterns) {
      const index = lowerLine.indexOf(pattern);
      if (index !== -1) {
        console.log(`✅ Found pattern "${pattern}" at index ${index}`);
        
        // Look for the value after the field name
        let start = index;
        let end = start + pattern.length;
        
        // Extend to include the value if there's a colon, pipe, or similar
        const afterField = lowerLine.substring(end);
        
        // Look for common separators
        const separators = [':', '|', '-', '=', '\t'];
        let bestSeparator = -1;
        let bestDistance = Infinity;
        
        for (const sep of separators) {
          const sepIndex = afterField.indexOf(sep);
          if (sepIndex !== -1 && sepIndex < bestDistance && sepIndex < 20) {
            bestSeparator = sepIndex;
            bestDistance = sepIndex;
          }
        }
        
        if (bestSeparator !== -1) {
          // Include content after the separator
          const valueStart = end + bestSeparator + 1;
          const restOfLine = line.substring(valueStart);
          
          // Find the end of the value (next separator or reasonable length)
          let valueEnd = restOfLine.length;
          for (const sep of ['|', '\t']) {
            const nextSep = restOfLine.indexOf(sep);
            if (nextSep !== -1 && nextSep < valueEnd) {
              valueEnd = nextSep;
            }
          }
          
          end = Math.min(valueStart + valueEnd, line.length);
          console.log(`📝 Extended to include value: "${line.substring(start, end)}"`);
        }
        
        return { 
          start, 
          end: Math.min(end, line.length),
          pattern: pattern,
          fullMatch: line.substring(start, Math.min(end, line.length))
        };
      }
    }
    
    console.log('❌ No field patterns found in line');
    return null;
  }

  /**
   * Find section headers (original logic enhanced)
   */
  findSectionHeader(fullText, searchText) {
    // Try different patterns to match section headers with improved flexibility
    const patterns = [
      // Exact match with optional numbering and formatting
      new RegExp(`^\\s*(\\d+\\.?\\s*)?${this.escapeRegex(searchText)}\\s*:?\\s*$`, 'mi'),
      // Partial match for common section names
      new RegExp(`^\\s*(\\d+\\.?\\s*)?.*${this.escapeRegex(searchText)}.*\\s*:?\\s*$`, 'mi'),
      // Handle "Revision History" variations
      new RegExp(`^\\s*(\\d+\\.?\\s*)?(revision|document)\\s+(history|versions?)\\s*:?\\s*$`, 'mi'),
      // Handle "Project Overview" variations  
      new RegExp(`^\\s*(\\d+\\.?\\s*)?(project|work)\\s+(overview|summary|description)\\s*:?\\s*$`, 'mi'),
      // Generic header pattern (# Header or ## Header)
      new RegExp(`^\\s*#{1,6}\\s+.*${this.escapeRegex(searchText)}.*\\s*$`, 'mi')
    ];

    for (const pattern of patterns) {
      const match = fullText.match(pattern);
      if (match) {
        const startIndex = match.index;
        
        // Find the end of this section (start of next main section or end of document)
        const afterMatch = fullText.substring(startIndex + match[0].length);
        
        // Look for next section header patterns
        const nextSectionPatterns = [
          /^\s*\d+\.\s+[A-Z]/m,  // Numbered sections
          /^\s*#{1,6}\s+/m,       // Markdown headers
          /^\s*[A-Z][^.]*:\s*$/m, // Colon-terminated headers
          /^\s*[A-Z\s]{3,}$/m     // All-caps headers
        ];
        
        let endIndex = fullText.length;
        for (const nextPattern of nextSectionPatterns) {
          const nextMatch = afterMatch.match(nextPattern);
          if (nextMatch && nextMatch.index > 10) { // Ensure it's not too close
            endIndex = startIndex + match[0].length + nextMatch.index;
            break;
          }
        }

        // Convert string indices to Slate ranges
        const range = this.stringIndicesToSlateRange(startIndex, endIndex);
        if (range) {
          console.log(`✅ Found section header "${searchText}" at range:`, range);
          return range;
        }
      }
    }
    
    return null;
  }

  /**
   * Find partial matches
   */
  findPartialMatch(fullText, searchText) {
    const words = searchText.split(' ');
    const lastWord = words[words.length - 1];
    
    // Try to find just the key word (e.g., "duration" from "project duration")
    if (lastWord.length > 3) {
      const index = fullText.toLowerCase().indexOf(lastWord);
      if (index !== -1) {
        console.log(`🎯 Found partial match for "${lastWord}"`);
        return this.stringIndicesToSlateRange(index, index + lastWord.length);
      }
    }
    
    return null;
  }

  /**
   * Aggressively clean up malformed markup syntax in the document
   * This handles corrupted markup that normal cleanup can't fix
   */
  aggressiveCleanupMarkup() {
    try {
      console.log('🔥 Starting aggressive cleanup of malformed markup...');
      
      const fullText = this.getPlainText();
      if (!fullText) return { success: false, error: 'No document content' };
      
      console.log('📄 Original text:', fullText.substring(0, 200) + '...');
      
      // Remove various malformed markup patterns aggressively
      let cleanedText = fullText
        // Remove CriticMarkup patterns
        .replace(/\{\+\+(.+?)\+\+\}/g, '$1')           // {++text++} -> text
        .replace(/\{--(.+?)--\}/g, '')                 // {--text--} -> (remove)
        .replace(/\{~~(.+?)~>(.+?)~~\}/g, '$2')        // {~~old~>new~~} -> new
        .replace(/\{>>(.+?)<<\}/g, '')                 // {>>comment<<} -> (remove)
        
        // Remove malformed bold/markdown patterns
        .replace(/\[\*\*\d+\\\.\s*[^*]*?\*\*\]/g, '')  // [**1\. Project...**]
        .replace(/\[\*\*[^*]*?\*\*\]/g, '')            // [**anything**]
        .replace(/\*\*[^*]*?\*\*/g, '')                // **anything**
        
        // Remove anchor links and references
        .replace(/\(#[^)]+\)/g, '')                    // (#project-overview)
        .replace(/\[#[^\]]+\]/g, '')                   // [#anything]
        
        // Remove malformed substitution patterns
        .replace(/\]\{~~[^}]*?~~\}/g, '')              // ]{~~anything~~}
        .replace(/\{~~[^}]*?~~\}/g, '')                // {~~anything~~}
        
        // Remove escaped characters and malformed syntax
        .replace(/\\\./g, '.')                         // \. -> .
        .replace(/\\#/g, '#')                          // \# -> #
        .replace(/\\\*/g, '*')                         // \* -> *
        
        // Clean up whitespace and formatting
        .replace(/\n{3,}/g, '\n\n')                    // Multiple newlines -> double
        .replace(/\s{3,}/g, ' ')                       // Multiple spaces -> single
        .replace(/^\s+|\s+$/gm, '')                    // Trim lines
        .trim();
      
      console.log('🧹 Cleaned text:', cleanedText.substring(0, 200) + '...');
      
      if (cleanedText !== fullText) {
        console.log('🔧 Malformed markup detected, replacing document content...');
        
        // Replace the entire document content with cleaned version
        try {
          // Select all content
          const fullRange = Editor.range(this.editor, []);
          Transforms.select(this.editor, fullRange);
          
          // Delete all content
          Transforms.delete(this.editor);
          
          // Insert cleaned content
          const newNodes = this.convertTextToSlateNodes(cleanedText);
          Transforms.insertNodes(this.editor, newNodes);
          
          // Position cursor at start
          const startPoint = { path: [0, 0], offset: 0 };
          Transforms.select(this.editor, { anchor: startPoint, focus: startPoint });
          
          console.log('✅ Document aggressively cleaned and rebuilt');
          return { success: true, cleaned: true, originalLength: fullText.length, cleanedLength: cleanedText.length };
          
        } catch (replaceError) {
          console.error('Error replacing document content:', replaceError);
          return { success: false, error: replaceError.message };
        }
        
      } else {
        console.log('✅ No malformed markup found');
        return { success: true, cleaned: false };
      }
      
    } catch (error) {
      console.error('Error in aggressive cleanup:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Convert plain text to Slate nodes
   */
  convertTextToSlateNodes(text) {
    const lines = text.split('\n');
    const nodes = [];
    
    for (const line of lines) {
      if (line.trim()) {
        nodes.push({
          type: 'paragraph',
          children: [{ text: line }]
        });
      } else {
        nodes.push({
          type: 'paragraph',
          children: [{ text: '' }]
        });
      }
    }
    
    return nodes.length > 0 ? nodes : [{
      type: 'paragraph',
      children: [{ text: '' }]
    }];
  }

  /**
   * Fuzzy matching for similar text
   */
  fuzzyMatch(text, search) {
    const textWords = text.split(/\s+/);
    const searchWords = search.split(/\s+/);
    
    let matches = 0;
    for (const searchWord of searchWords) {
      for (const textWord of textWords) {
        if (textWord.includes(searchWord) || searchWord.includes(textWord)) {
          matches++;
          break;
        }
      }
    }
    
    return matches >= Math.min(2, searchWords.length);
  }

  /**
   * Escape special regex characters
   */
  escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Convert string indices to Slate range
   */
  stringIndicesToSlateRange(startIndex, endIndex) {
    try {
      const fullText = this.getPlainText();
      let currentIndex = 0;
      let startPoint = null;
      let endPoint = null;

      // Walk through the document to find the corresponding Slate positions
      for (let nodeIndex = 0; nodeIndex < this.editor.children.length; nodeIndex++) {
        const node = this.editor.children[nodeIndex];
        const nodeText = this.getNodeText(node);
        const nodeLength = nodeText.length + 1; // +1 for newline

        if (!startPoint && currentIndex + nodeLength > startIndex) {
          const offset = Math.max(0, startIndex - currentIndex);
          // Point to the text node inside the element, not the element itself
          startPoint = { path: [nodeIndex, 0], offset };
        }

        if (!endPoint && currentIndex + nodeLength >= endIndex) {
          const offset = Math.min(nodeText.length, endIndex - currentIndex);
          // Point to the text node inside the element, not the element itself
          endPoint = { path: [nodeIndex, 0], offset };
          break;
        }

        currentIndex += nodeLength;
      }

      if (startPoint && endPoint) {
        return { anchor: startPoint, focus: endPoint };
      }

      return null;
    } catch (error) {
      console.error('Error converting indices to Slate range:', error);
      return null;
    }
  }

  /**
   * Get text content from a Slate node
   */
  getNodeText(node) {
    if (node.children) {
      return node.children.map(child => child.text || '').join('');
    }
    return node.text || '';
  }

  /**
   * Replace a specific section with new content
   * @param {string} sectionTitle - The section to find and replace
   * @param {string} newContent - The new content for the section
   * @param {string} type - Preview type
   * @param {Object} options - Additional options
   * @returns {Object} Result object
   */
  replaceSectionAsPreview(sectionTitle, newContent, type = 'suggestion', options = {}) {
    try {
      console.log(`🔍 Looking for section: "${sectionTitle}"`);
      console.log(`📄 Current document content preview:`, this.getPlainText().substring(0, 500) + '...');
      
      // Handle special case for new sections
      if (sectionTitle === 'NEW_SECTION') {
        console.log('📝 Creating new section at end of document');
        return this.insertTextAsPreview('\n\n' + newContent, type, options);
      }

      // Find the section to replace with improved matching
      const sectionRange = this.findSection(sectionTitle);
      
      if (sectionRange) {
        console.log('✅ Section found, replacing with new content');
        console.log('📍 Section range:', sectionRange);
        
        // Get the current section content for debugging
        const currentSectionContent = this.editor.string ? 
          this.editor.string(sectionRange) : 
          'Unable to get current content';
        console.log('📖 Current section content:', currentSectionContent.substring(0, 200) + '...');
        
        // Replace the found section
        return this.replaceTextAsPreview(newContent, sectionRange, type, options);
      } else {
        // Section not found - try alternative approaches
        console.warn(`⚠️ Section "${sectionTitle}" not found, trying alternative approaches...`);
        
        // Try to find similar section names
        const fullText = this.getPlainText();
        const lines = fullText.split('\n');
        
        // Look for lines that might be the section we want
        const possibleMatches = lines.filter(line => {
          const normalizedLine = line.toLowerCase().trim();
          const normalizedSearch = sectionTitle.toLowerCase().trim();
          
          return normalizedLine.includes(normalizedSearch) || 
                 normalizedLine.includes('revision') ||
                 normalizedLine.includes('history') ||
                 normalizedLine.includes('version');
        });
        
        if (possibleMatches.length > 0) {
          console.log('🔍 Found possible section matches:', possibleMatches);
          
          // Try to replace the first match
          const targetLine = possibleMatches[0];
          const targetIndex = fullText.indexOf(targetLine);
          
          if (targetIndex !== -1) {
            console.log('🎯 Attempting to replace similar section:', targetLine);
            
            // Find the end of this line/section
            const lineEnd = fullText.indexOf('\n', targetIndex);
            const endIndex = lineEnd !== -1 ? lineEnd : targetIndex + targetLine.length;
            
            const range = this.stringIndicesToSlateRange(targetIndex, endIndex);
            if (range) {
              return this.replaceTextAsPreview(newContent, range, type, options);
            }
          }
        }
        
        // Still not found, append at the end with clear indication
        console.warn(`❌ Could not find section "${sectionTitle}", appending new content`);
        const appendContent = `\n\n## ${sectionTitle}\n${newContent}`;
        return this.insertTextAsPreview(appendContent, type, options);
      }
    } catch (error) {
      console.error('❌ Error replacing section:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Execute editing commands from Claude with improved field-level targeting
   * @param {string} command - The editing command (REPLACE_SECTION, INSERT_AFTER, etc.)
   * @param {string} targetText - The text to find/target
   * @param {string} newContent - The content to insert/replace with
   * @returns {Object} Result object
   */
  executeEditCommand(command, targetText, newContent) {
    try {
      console.log(`🎯 Executing command: ${command} | Target: "${targetText?.substring(0, 50)}..."`);
      
      // Ensure document has proper structure before any operations
      this.ensureDocumentStructure();
      
      const currentText = this.getPlainText();
      
      // If we have SimpleCriticMarkup service, use it for all operations
      if (this.simpleCriticMarkup) {
        console.log('🎨 Using SimpleCriticMarkup for edit command');
        return this.executeEditCommandWithSimpleCriticMarkup(command, targetText, newContent);
      }
      
      // Fallback to legacy system
      switch (command) {
        case 'REPLACE_SECTION':
          return this.replaceSection(targetText, newContent, currentText);
          
        case 'REPLACE_FIELD':
          // New command for replacing specific fields within sections
          return this.replaceFieldInSection(targetText, newContent, currentText);
          
        case 'INSERT_AFTER':
          return this.insertAfterText(targetText, newContent, currentText);
          
        case 'INSERT_BEFORE':
          return this.insertBeforeText(targetText, newContent, currentText);
          
        case 'APPEND':
          return this.insertText('\n\n' + newContent);
          
        case 'DELETE_SECTION':
          return this.deleteSection(targetText, currentText);
          
        default:
          console.warn(`Unknown command: ${command}, falling back to append`);
          return this.insertText('\n\n' + newContent);
      }
    } catch (error) {
      console.error('Error executing edit command:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Execute edit commands using CriticMarkup system
   */
  executeEditCommandWithCriticMarkup(command, targetText, newContent) {
    try {
      console.log('🎨 Executing with CriticMarkup:', command);
      
      let change = null;
      
      switch (command) {
        case 'REPLACE_SECTION':
        case 'REPLACE_FIELD':
          // Try to find the target for substitution
          if (targetText) {
            const targetRange = this.findSection(targetText);
            if (targetRange) {
              console.log('✅ Found target for substitution');
              change = this.criticMarkupService.addSubstitution(
                targetRange,
                newContent,
                { command, targetText, source: 'agent' }
              );
            } else {
              console.log('⚠️ Target not found, using insertion fallback');
              change = this.criticMarkupService.addInsertion(
                `\n\n${targetText}: ${newContent}`,
                null,
                { command, targetText, source: 'agent', fallback: true }
              );
            }
          } else {
            // No target specified, just insert
            change = this.criticMarkupService.addInsertion(
              newContent,
              null,
              { command, source: 'agent' }
            );
          }
          break;
          
        case 'INSERT_AFTER':
          if (targetText) {
            const targetRange = this.findSection(targetText);
            if (targetRange) {
              // Insert after the found section
              const afterPosition = targetRange.focus;
              change = this.criticMarkupService.addInsertion(
                '\n\n' + newContent,
                afterPosition,
                { command, targetText, source: 'agent' }
              );
            } else {
              // Fallback: append at end
              change = this.criticMarkupService.addInsertion(
                `\n\n[After ${targetText}]\n${newContent}`,
                null,
                { command, targetText, source: 'agent', fallback: true }
              );
            }
          } else {
            change = this.criticMarkupService.addInsertion(
              newContent,
              null,
              { command, source: 'agent' }
            );
          }
          break;
          
        case 'INSERT_BEFORE':
          if (targetText) {
            const targetRange = this.findSection(targetText);
            if (targetRange) {
              // Insert before the found section
              change = this.criticMarkupService.addInsertion(
                newContent + '\n\n',
                targetRange.anchor,
                { command, targetText, source: 'agent' }
              );
            } else {
              // Fallback: append at end
              change = this.criticMarkupService.addInsertion(
                `\n\n[Before ${targetText}]\n${newContent}`,
                null,
                { command, targetText, source: 'agent', fallback: true }
              );
            }
          } else {
            change = this.criticMarkupService.addInsertion(
              newContent,
              null,
              { command, source: 'agent' }
            );
          }
          break;
          
        case 'APPEND':
          change = this.criticMarkupService.addInsertion(
            '\n\n' + newContent,
            null,
            { command, source: 'agent' }
          );
          break;
          
        case 'DELETE_SECTION':
          if (targetText) {
            const targetRange = this.findSection(targetText);
            if (targetRange) {
              change = this.criticMarkupService.addDeletion(
                targetRange,
                { command, targetText, source: 'agent' }
              );
            } else {
              console.log('⚠️ Cannot delete - target not found:', targetText);
              return { success: false, error: `Target "${targetText}" not found for deletion` };
            }
          } else {
            return { success: false, error: 'No target specified for deletion' };
          }
          break;
          
        default:
          console.warn(`Unknown command: ${command}, using insertion fallback`);
          change = this.criticMarkupService.addInsertion(
            '\n\n' + newContent,
            null,
            { command, source: 'agent', fallback: true }
          );
      }
      
      if (change) {
        console.log('✅ CriticMarkup change created:', change.id);
        return { 
          success: true, 
          operation: command,
          changeId: change.id,
          usedCriticMarkup: true
        };
      } else {
        console.error('❌ Failed to create CriticMarkup change');
        return { success: false, error: 'Failed to create CriticMarkup change' };
      }
      
    } catch (error) {
      console.error('Error in CriticMarkup execution:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Execute edit commands using SimpleCriticMarkup system
   */
  executeEditCommandWithSimpleCriticMarkup(command, targetText, newContent) {
    try {
      console.log('🎨 Executing with SimpleCriticMarkup:', command);
      
      let change = null;
      
      switch (command) {
        case 'REPLACE_SECTION':
        case 'REPLACE_FIELD':
          // Try to find the target for substitution
          if (targetText) {
            const targetRange = this.findSection(targetText);
            if (targetRange) {
              console.log('✅ Found target for substitution');
              const oldText = Editor.string(this.editor, targetRange);
              change = this.simpleCriticMarkup.addSubstitution(oldText, newContent, targetRange);
            } else {
              console.log('⚠️ Target not found, using insertion fallback');
              // Fallback: insert at end
              try {
                const endPoint = Editor.end(this.editor, []);
                const insertRange = { anchor: endPoint, focus: endPoint };
                change = this.simpleCriticMarkup.addSubstitution('', `\n\n${targetText}: ${newContent}`, insertRange);
              } catch (endError) {
                // Document might be empty
                const startPoint = { path: [0, 0], offset: 0 };
                const insertRange = { anchor: startPoint, focus: startPoint };
                change = this.simpleCriticMarkup.addSubstitution('', `${targetText}: ${newContent}`, insertRange);
              }
            }
          } else {
            // No target specified, just insert
            try {
              const endPoint = Editor.end(this.editor, []);
              const insertRange = { anchor: endPoint, focus: endPoint };
              change = this.simpleCriticMarkup.addSubstitution('', newContent, insertRange);
            } catch (endError) {
              const startPoint = { path: [0, 0], offset: 0 };
              const insertRange = { anchor: startPoint, focus: startPoint };
              change = this.simpleCriticMarkup.addSubstitution('', newContent, insertRange);
            }
          }
          break;
          
        default:
          console.warn(`Command ${command} not yet implemented for SimpleCriticMarkup, using insertion`);
          try {
            const endPoint = Editor.end(this.editor, []);
            const insertRange = { anchor: endPoint, focus: endPoint };
            change = this.simpleCriticMarkup.addSubstitution('', '\n\n' + newContent, insertRange);
          } catch (endError) {
            const startPoint = { path: [0, 0], offset: 0 };
            const insertRange = { anchor: startPoint, focus: startPoint };
            change = this.simpleCriticMarkup.addSubstitution('', newContent, insertRange);
          }
      }
      
      if (change) {
        console.log('✅ SimpleCriticMarkup change created:', change.id);
        return { 
          success: true, 
          operation: command,
          changeId: change.id,
          usedSimpleCriticMarkup: true
        };
      } else {
        console.error('❌ Failed to create SimpleCriticMarkup change');
        return { success: false, error: 'Failed to create SimpleCriticMarkup change' };
      }
      
    } catch (error) {
      console.error('Error in SimpleCriticMarkup execution:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Ensure the document has proper structure for operations
   */
  ensureDocumentStructure() {
    try {
      // Check if document is empty or malformed
      if (!this.editor.children || this.editor.children.length === 0) {
        console.log('📝 Document is empty, creating initial structure');
        
        // Insert a basic paragraph structure
        Transforms.insertNodes(this.editor, {
          type: 'paragraph',
          children: [{ text: '' }]
        });
        
        // Set selection to the beginning
        const startPoint = { path: [0, 0], offset: 0 };
        Transforms.select(this.editor, { anchor: startPoint, focus: startPoint });
        
        console.log('✅ Document structure created');
        return;
      }
      
      // Check if any nodes are malformed
      let hasValidTextNode = false;
      for (const [node, path] of Editor.nodes(this.editor, { match: n => Text.isText(n) })) {
        hasValidTextNode = true;
        break;
      }
      
      if (!hasValidTextNode) {
        console.log('📝 No valid text nodes found, fixing structure');
        
        // Ensure first node has text content
        const firstNode = this.editor.children[0];
        if (firstNode && (!firstNode.children || firstNode.children.length === 0)) {
          Transforms.insertNodes(
            this.editor,
            { text: '' },
            { at: [0, 0] }
          );
        }
        
        console.log('✅ Document structure fixed');
      }
      
    } catch (structureError) {
      console.warn('Could not ensure document structure:', structureError);
      
      // Last resort: completely rebuild document
      try {
        this.editor.children = [{
          type: 'paragraph',
          children: [{ text: '' }]
        }];
        
        const startPoint = { path: [0, 0], offset: 0 };
        Transforms.select(this.editor, { anchor: startPoint, focus: startPoint });
        
        console.log('🔄 Document structure rebuilt');
      } catch (rebuildError) {
        console.error('Failed to rebuild document structure:', rebuildError);
      }
    }
  }

  /**
   * Replace a specific field within a section (e.g., author name in revision history)
   */
  replaceFieldInSection(targetText, newContent, currentText) {
    try {
      console.log(`🔍 Looking for field to replace: "${targetText}"`);
      
      // Look for specific patterns in revision history tables
      if (targetText.toLowerCase().includes('revision history')) {
        // Find table rows and replace specific cells
        const tableRowPattern = /\|\s*([^|]+)\s*\|\s*([^|]+)\s*\|\s*([^|]+)\s*\|\s*([^|]+)\s*\|/g;
        let match;
        let replacements = [];
        
        while ((match = tableRowPattern.exec(currentText)) !== null) {
          const [fullMatch, version, date, description, author] = match;
          
          // Check if this row contains the target we want to replace
          if (fullMatch.toLowerCase().includes('senior sa project manager') || 
              fullMatch.toLowerCase().includes('reviewer')) {
            
            // Replace the author field with new content
            const newRow = fullMatch.replace(author.trim(), newContent.trim());
            replacements.push({
              original: fullMatch,
              replacement: newRow,
              index: match.index
            });
          }
        }
        
        if (replacements.length > 0) {
          // Apply the first replacement found
          const replacement = replacements[0];
          return this.replaceTextAtLocation(
            replacement.index, 
            replacement.index + replacement.original.length, 
            replacement.replacement
          );
        }
      }
      
      // Fallback to general text replacement
      const targetIndex = currentText.toLowerCase().indexOf(targetText.toLowerCase());
      if (targetIndex !== -1) {
        return this.replaceTextAtLocation(targetIndex, targetIndex + targetText.length, newContent);
      } else {
        console.log('⚠️ Target field not found, appending instead');
        return this.insertText('\n\n' + newContent);
      }
    } catch (error) {
      console.error('Error replacing field in section:', error);
      return this.insertText('\n\n' + newContent);
    }
  }

  /**
   * Replace a section with new content
   */
  replaceSection(targetText, newContent, currentText) {
    try {
      console.log(`🔍 Looking for section: "${targetText}"`);
      
      // Try different patterns to find the section
      const patterns = [
        // Exact match with optional numbering
        new RegExp(`^\\s*(\\d+\\.?\\s*)?${this.escapeRegex(targetText)}\\s*$`, 'mi'),
        // Partial match
        new RegExp(`${this.escapeRegex(targetText)}`, 'mi')
      ];

      for (const pattern of patterns) {
        const match = currentText.match(pattern);
        if (match) {
          const startIndex = match.index;
          
          // Find the end of this section (start of next main section or end of document)
          const afterMatch = currentText.substring(startIndex + match[0].length);
          const nextSectionMatch = afterMatch.match(/^\s*\d+\.\s+[A-Z]/m);
          
          const endIndex = nextSectionMatch 
            ? startIndex + match[0].length + nextSectionMatch.index
            : currentText.length;

          // Replace just this section while preserving formatting
          return this.replaceTextAtLocation(startIndex, endIndex, newContent);
        }
      }
      
      console.log('⚠️ Section not found, appending instead');
      return this.insertText('\n\n' + newContent);
    } catch (error) {
      console.error('Error replacing section:', error);
      return this.insertText('\n\n' + newContent);
    }
  }

  /**
   * Insert content after specific text
   */
  insertAfterText(targetText, newContent, currentText) {
    try {
      console.log(`🔍 Looking for target text: "${targetText}"`);
      
      // Try to find the target text (case insensitive)
      const targetIndex = currentText.toLowerCase().indexOf(targetText.toLowerCase());
      if (targetIndex !== -1) {
        // Find the actual end of the line/section containing the target
        const lineEnd = currentText.indexOf('\n', targetIndex);
        const insertIndex = lineEnd !== -1 ? lineEnd : targetIndex + targetText.length;
        
        // Insert while preserving formatting
        return this.insertTextAtLocation(insertIndex, '\n\n' + newContent);
      } else {
        console.log('⚠️ Target text not found, appending instead');
        return this.insertText('\n\n' + newContent);
      }
    } catch (error) {
      console.error('Error inserting after text:', error);
      return this.insertText('\n\n' + newContent);
    }
  }

  /**
   * Insert content before specific text
   */
  insertBeforeText(targetText, newContent, currentText) {
    try {
      console.log(`🔍 Looking for target text: "${targetText}"`);
      
      const targetIndex = currentText.toLowerCase().indexOf(targetText.toLowerCase());
      if (targetIndex !== -1) {
        // Insert while preserving formatting
        return this.insertTextAtLocation(targetIndex, newContent + '\n\n');
      } else {
        console.log('⚠️ Target text not found, appending instead');
        return this.insertText('\n\n' + newContent);
      }
    } catch (error) {
      console.error('Error inserting before text:', error);
      return this.insertText('\n\n' + newContent);
    }
  }

  /**
   * Delete a section
   */
  deleteSection(targetText, currentText) {
    try {
      console.log(`🔍 Looking for section to delete: "${targetText}"`);
      
      const sectionRegex = new RegExp(`^\\s*(\\d+\\.?\\s*)?${this.escapeRegex(targetText)}.*?(?=^\\s*\\d+\\.|$)`, 'mis');
      const match = currentText.match(sectionRegex);
      
      if (match) {
        const startIndex = match.index;
        const endIndex = startIndex + match[0].length;
        
        // Delete the section while preserving formatting
        return this.replaceTextAtLocation(startIndex, endIndex, '');
      } else {
        console.log('⚠️ Section not found for deletion');
        return { success: false, error: 'Section not found' };
      }
    } catch (error) {
      console.error('Error deleting section:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Replace text at a specific location while preserving formatting
   */
  replaceTextAtLocation(startIndex, endIndex, newText) {
    try {
      // Convert string indices to Slate points
      const range = this.stringIndicesToSlateRange(startIndex, endIndex);
      
      if (range) {
        // Select the range and replace with new text
        Transforms.select(this.editor, range);
        Transforms.delete(this.editor);
        Transforms.insertText(this.editor, newText);
        
        console.log('✅ Text replaced while preserving formatting');
        return { success: true };
      } else {
        // Fallback to append if range calculation fails
        console.warn('Could not calculate range, appending instead');
        return this.insertText('\n\n' + newText);
      }
    } catch (error) {
      console.error('Error replacing text at location:', error);
      return this.insertText('\n\n' + newText);
    }
  }

  /**
   * Insert text at a specific location while preserving formatting
   */
  insertTextAtLocation(index, newText) {
    try {
      // Convert string index to Slate point
      const point = this.stringIndexToSlatePoint(index);
      
      if (point) {
        // Select the point and insert new text
        Transforms.select(this.editor, { anchor: point, focus: point });
        Transforms.insertText(this.editor, newText);
        
        console.log('✅ Text inserted while preserving formatting');
        return { success: true };
      } else {
        // Fallback to append if point calculation fails
        console.warn('Could not calculate insertion point, appending instead');
        return this.insertText('\n\n' + newText);
      }
    } catch (error) {
      console.error('Error inserting text at location:', error);
      return this.insertText('\n\n' + newText);
    }
  }

  /**
   * Find a safe insertion point that respects word boundaries
   */
  findSafeInsertionPoint(targetIndex, currentText) {
    // If we're in the middle of a word, find the nearest word boundary
    let safeIndex = targetIndex;
    
    // Check if we're in the middle of a word
    if (targetIndex > 0 && targetIndex < currentText.length) {
      const charBefore = currentText[targetIndex - 1];
      const charAt = currentText[targetIndex];
      
      // If both characters are letters/numbers, we're in the middle of a word
      if (/\w/.test(charBefore) && /\w/.test(charAt)) {
        // Find the end of the current word
        while (safeIndex < currentText.length && /\w/.test(currentText[safeIndex])) {
          safeIndex++;
        }
        console.log(`📍 Moved insertion point from ${targetIndex} to ${safeIndex} to avoid splitting word`);
      }
    }
    
    return safeIndex;
  }

  /**
   * Convert a single string index to a Slate point with smart positioning
   */
  stringIndexToSlatePoint(targetIndex) {
    try {
      const fullText = this.getPlainText();
      const safeIndex = this.findSafeInsertionPoint(targetIndex, fullText);
      let currentIndex = 0;

      // Walk through the document to find the corresponding Slate position
      for (let nodeIndex = 0; nodeIndex < this.editor.children.length; nodeIndex++) {
        const node = this.editor.children[nodeIndex];
        const nodeText = this.getNodeText(node);
        const nodeLength = nodeText.length + 1; // +1 for newline

        if (currentIndex + nodeLength > safeIndex) {
          const offset = Math.max(0, safeIndex - currentIndex);
          
          // Ensure we don't go beyond the text length
          const maxOffset = nodeText.length;
          const finalOffset = Math.min(offset, maxOffset);
          
          // Point to the text node inside the element
          return { path: [nodeIndex, 0], offset: finalOffset };
        }

        currentIndex += nodeLength;
      }

      // If we reach here, point to the end of the document
      const lastNodeIndex = this.editor.children.length - 1;
      const lastNode = this.editor.children[lastNodeIndex];
      const lastNodeText = this.getNodeText(lastNode);
      return { path: [lastNodeIndex, 0], offset: lastNodeText.length };
    } catch (error) {
      console.error('Error converting string index to Slate point:', error);
      return null;
    }
  }

  /**
   * Replace all text in the editor (fallback method)
   */
  replaceAllText(newText) {
    try {
      // Clear the editor
      Transforms.select(this.editor, {
        anchor: Editor.start(this.editor, []),
        focus: Editor.end(this.editor, [])
      });
      Transforms.delete(this.editor);
      
      // Insert new text
      Transforms.insertText(this.editor, newText);
      
      return { success: true };
    } catch (error) {
      console.error('Error replacing all text:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Replace text with a preview showing both original and new text
   * @param {string} newText - New text to show as preview
   * @param {Object} range - Range to replace (optional, uses current selection if not provided)
   * @param {string} type - Preview type
   * @param {Object} options - Additional options
   * @returns {Object} Result object with preview information
   */
  replaceTextAsPreview(newText, range = null, type = 'suggestion', options = {}) {
    const { previewId, metadata = {} } = options;
    
    try {
      // Validate input
      if (!newText || typeof newText !== 'string') {
        throw new Error('New text must be a non-empty string');
      }

      // Generate preview ID if not provided
      const changeId = previewId || `preview_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Store current cursor position
      const originalSelection = this.editor.selection;
      this.storeCursorPosition(changeId, originalSelection);
      
      // Determine replacement range
      const replaceRange = range || this.editor.selection;
      if (!replaceRange) {
        throw new Error('No selection or range specified for replacement');
      }

      // Get the original text being replaced
      const originalText = Editor.string(this.editor, replaceRange);
      
      // For replacement previews, we show both original (struck through) and new text
      // First, apply strikethrough styling to the original text
      Transforms.select(this.editor, replaceRange);
      Transforms.setNodes(
        this.editor,
        { 
          'claude-preview': true,
          'preview-id': changeId,
          'preview-original': true,
          'preview-type': type,
          highlightType: 'replacement-original'
        },
        { match: n => Text.isText(n), split: true }
      );
      
      // Insert the new text after the original text
      const afterOriginal = Editor.after(this.editor, replaceRange.focus);
      Transforms.select(this.editor, { anchor: afterOriginal, focus: afterOriginal });
      Transforms.insertText(this.editor, newText);
      
      // Calculate the range of the new text
      const newTextRange = {
        anchor: afterOriginal,
        focus: Editor.after(this.editor, afterOriginal, { distance: newText.length })
      };
      
      // Apply preview styling to the new text
      this.applyPreviewStyling(newTextRange, type, changeId, 'replacement-new');
      
      // Calculate the complete preview range (original + new text)
      const completeRange = {
        anchor: replaceRange.anchor,
        focus: newTextRange.focus
      };
      
      // Store the preview change
      const previewChange = {
        id: changeId,
        type: 'replace',
        previewType: type,
        text: newText,
        originalText,
        originalRange: replaceRange,
        newTextRange,
        range: completeRange,
        originalSelection,
        timestamp: new Date().toISOString(),
        metadata
      };
      
      this.pendingChanges.push(previewChange);
      
      // Position cursor after the new text
      const afterPosition = Editor.after(this.editor, newTextRange.focus);
      if (afterPosition) {
        Transforms.select(this.editor, { anchor: afterPosition, focus: afterPosition });
      }
      
      // Scroll to show the preview
      this.scrollToRange(completeRange);
      
      return {
        success: true,
        previewId: changeId,
        range: completeRange,
        originalRange: replaceRange,
        newTextRange,
        type: 'replace',
        previewType: type,
        originalText
      };
    } catch (error) {
      console.error('Error replacing text as preview:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Mark text for deletion as a preview (strikethrough styling)
   * @param {Object} range - Range to mark for deletion
   * @param {string} type - Preview type
   * @param {Object} options - Additional options
   * @returns {Object} Result object with preview information
   */
  deleteTextAsPreview(range, type = 'suggestion', options = {}) {
    const { previewId, metadata = {} } = options;
    
    try {
      // Validate input
      if (!range) {
        throw new Error('Range must be specified for deletion preview');
      }

      // Generate preview ID if not provided
      const changeId = previewId || `preview_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Store current cursor position
      const originalSelection = this.editor.selection;
      this.storeCursorPosition(changeId, originalSelection);
      
      // Get the text being marked for deletion
      const textToDelete = Editor.string(this.editor, range);
      
      // Apply deletion preview styling (strikethrough)
      Transforms.select(this.editor, range);
      Transforms.setNodes(
        this.editor,
        { 
          'claude-preview': true,
          'preview-id': changeId,
          'preview-type': type,
          'preview-deletion': true,
          highlightType: 'deletion'
        },
        { match: n => Text.isText(n), split: true }
      );
      
      // Store the preview change
      const previewChange = {
        id: changeId,
        type: 'delete',
        previewType: type,
        text: textToDelete,
        range,
        originalSelection,
        timestamp: new Date().toISOString(),
        metadata
      };
      
      this.pendingChanges.push(previewChange);
      
      // Keep cursor at the start of the deletion range
      Transforms.select(this.editor, { anchor: range.anchor, focus: range.anchor });
      
      // Scroll to show the preview
      this.scrollToRange(range);
      
      return {
        success: true,
        previewId: changeId,
        range,
        type: 'delete',
        previewType: type,
        textToDelete
      };
    } catch (error) {
      console.error('Error marking text for deletion as preview:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Apply a preview permanently (convert preview to permanent content)
   * @param {string} previewId - The preview ID to apply permanently
   * @returns {Object} Result object with success status
   */
  applyPreviewPermanently(previewId) {
    try {
      const changeIndex = this.pendingChanges.findIndex(c => c.id === previewId);
      
      if (changeIndex === -1) {
        throw new Error(`Preview not found: ${previewId}`);
      }

      const change = this.pendingChanges[changeIndex];
      
      // Handle different preview types
      switch (change.type) {
        case 'insert':
          return this.applyInsertPreview(change, changeIndex);
        case 'replace':
          return this.applyReplacePreview(change, changeIndex);
        case 'delete':
          return this.applyDeletePreview(change, changeIndex);
        default:
          throw new Error(`Unknown preview type: ${change.type}`);
      }
    } catch (error) {
      console.error('Error applying preview permanently:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Remove a preview (reject the change)
   * @param {string} previewId - The preview ID to remove
   * @returns {Object} Result object with success status
   */
  removePreview(previewId) {
    try {
      const changeIndex = this.pendingChanges.findIndex(c => c.id === previewId);
      
      if (changeIndex === -1) {
        throw new Error(`Preview not found: ${previewId}`);
      }

      const change = this.pendingChanges[changeIndex];
      
      // Handle different preview types
      switch (change.type) {
        case 'insert':
          return this.removeInsertPreview(change, changeIndex);
        case 'replace':
          return this.removeReplacePreview(change, changeIndex);
        case 'delete':
          return this.removeDeletePreview(change, changeIndex);
        default:
          throw new Error(`Unknown preview type: ${change.type}`);
      }
    } catch (error) {
      console.error('Error removing preview:', error);
      return { success: false, error: error.message };
    }
  }

  // ===== PREVIEW HELPER METHODS =====

  /**
   * Store cursor position for later restoration
   * @param {string} previewId - Preview ID
   * @param {Object} selection - Current selection/cursor position
   */
  storeCursorPosition(previewId, selection) {
    if (selection) {
      this.cursorPositions.set(previewId, {
        selection: { ...selection },
        timestamp: Date.now()
      });
    }
  }

  /**
   * Restore cursor position for a preview
   * @param {string} previewId - Preview ID
   * @returns {boolean} True if position was restored
   */
  restoreCursorPosition(previewId) {
    try {
      const storedPosition = this.cursorPositions.get(previewId);
      if (storedPosition && storedPosition.selection) {
        // Validate that the stored selection is still valid
        if (this.isValidSelection(storedPosition.selection)) {
          Transforms.select(this.editor, storedPosition.selection);
          this.cursorPositions.delete(previewId);
          return true;
        }
      }
      return false;
    } catch (error) {
      console.warn('Could not restore cursor position:', error);
      return false;
    }
  }

  /**
   * Check if a selection is still valid in the current document
   * @param {Object} selection - Selection to validate
   * @returns {boolean} True if selection is valid
   */
  isValidSelection(selection) {
    try {
      // Try to get the text at the selection to see if it's still valid
      Editor.string(this.editor, selection);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Apply preview styling to a range
   * @param {Object} range - Range to style
   * @param {string} type - Preview type
   * @param {string} previewId - Preview ID
   * @param {string} variant - Styling variant (optional)
   */
  applyPreviewStyling(range, type, previewId, variant = null) {
    try {
      const styleProps = {
        'claude-preview': true,
        'preview-id': previewId,
        'preview-type': type,
        highlightType: variant || type
      };

      Transforms.select(this.editor, range);
      Transforms.setNodes(
        this.editor,
        styleProps,
        { 
          match: n => Text.isText(n), // Only apply to text nodes, not elements
          split: true 
        }
      );
    } catch (error) {
      console.error('Error applying preview styling:', error);
      // Continue without styling if there's an error
    }
  }

  /**
   * Apply an insert preview permanently
   * @param {Object} change - The preview change
   * @param {number} changeIndex - Index in pendingChanges array
   * @returns {Object} Result object
   */
  applyInsertPreview(change, changeIndex) {
    try {
      // Remove preview styling and make text permanent
      if (change.range) {
        Transforms.select(this.editor, change.range);
        Transforms.unsetNodes(
          this.editor,
          ['claude-preview', 'preview-id', 'preview-type', 'highlightType'],
          { match: n => Text.isText(n), split: true }
        );
      }

      // Remove from pending changes and cursor positions
      this.pendingChanges.splice(changeIndex, 1);
      this.cursorPositions.delete(change.id);

      return { success: true, previewId: change.id };
    } catch (error) {
      throw new Error(`Failed to apply insert preview: ${error.message}`);
    }
  }

  /**
   * Apply a replace preview permanently
   * @param {Object} change - The preview change
   * @param {number} changeIndex - Index in pendingChanges array
   * @returns {Object} Result object
   */
  applyReplacePreview(change, changeIndex) {
    try {
      // For replace previews, we need to remove the original text and keep the new text
      // The structure is: [original text with strikethrough][new text with preview styling]
      // We need to: 1. Remove the original text, 2. Remove preview styling from new text

      // First, remove the original text (which has strikethrough styling)
      // We need to do this first because removing it will shift the ranges
      if (change.originalRange) {
        Transforms.select(this.editor, change.originalRange);
        Transforms.delete(this.editor);
        
        // After deleting the original text, we need to update the new text range
        // The new text range anchor should now be at the original range anchor
        if (change.newTextRange) {
          const updatedNewTextRange = {
            anchor: change.originalRange.anchor,
            focus: {
              path: change.originalRange.anchor.path,
              offset: change.originalRange.anchor.offset + change.text.length
            }
          };
          
          // Remove preview styling from the new text at its updated position
          Transforms.select(this.editor, updatedNewTextRange);
          Transforms.unsetNodes(
            this.editor,
            ['claude-preview', 'preview-id', 'preview-type', 'highlightType'],
            { match: n => Text.isText(n), split: true }
          );
        }
      } else if (change.newTextRange) {
        // Fallback: just remove styling from new text if original range is not available
        Transforms.select(this.editor, change.newTextRange);
        Transforms.unsetNodes(
          this.editor,
          ['claude-preview', 'preview-id', 'preview-type', 'highlightType'],
          { match: n => Text.isText(n), split: true }
        );
      }

      // Remove from pending changes and cursor positions
      this.pendingChanges.splice(changeIndex, 1);
      this.cursorPositions.delete(change.id);

      return { success: true, previewId: change.id };
    } catch (error) {
      throw new Error(`Failed to apply replace preview: ${error.message}`);
    }
  }

  /**
   * Apply a delete preview permanently
   * @param {Object} change - The preview change
   * @param {number} changeIndex - Index in pendingChanges array
   * @returns {Object} Result object
   */
  applyDeletePreview(change, changeIndex) {
    try {
      // Actually delete the text that was marked for deletion
      if (change.range) {
        Transforms.select(this.editor, change.range);
        Transforms.delete(this.editor);
      }

      // Remove from pending changes and cursor positions
      this.pendingChanges.splice(changeIndex, 1);
      this.cursorPositions.delete(change.id);

      return { success: true, previewId: change.id };
    } catch (error) {
      throw new Error(`Failed to apply delete preview: ${error.message}`);
    }
  }

  /**
   * Remove an insert preview
   * @param {Object} change - The preview change
   * @param {number} changeIndex - Index in pendingChanges array
   * @returns {Object} Result object
   */
  removeInsertPreview(change, changeIndex) {
    try {
      // For insert previews, we need to remove the inserted text completely
      if (change.range) {
        try {
          // Try to select and delete the range
          Transforms.select(this.editor, change.range);
          Transforms.delete(this.editor);
        } catch (rangeError) {
          // If the range is invalid, try to find the text by preview-id
          const [match] = Editor.nodes(this.editor, {
            match: n => n['preview-id'] === change.id,
            universal: true
          });
          
          if (match) {
            const [, path] = match;
            Transforms.removeNodes(this.editor, { at: path });
          }
        }
      }

      // Restore original cursor position
      this.restoreCursorPosition(change.id);

      // Remove from pending changes
      this.pendingChanges.splice(changeIndex, 1);

      return { success: true, previewId: change.id };
    } catch (error) {
      throw new Error(`Failed to remove insert preview: ${error.message}`);
    }
  }

  /**
   * Remove a replace preview
   * @param {Object} change - The preview change
   * @param {number} changeIndex - Index in pendingChanges array
   * @returns {Object} Result object
   */
  removeReplacePreview(change, changeIndex) {
    try {
      // For replace previews, we need to remove the new text and restore original text styling
      // The structure is: [original text with strikethrough][new text with preview styling]
      // We need to: 1. Remove the new text, 2. Remove strikethrough styling from original text

      // First, remove the new text
      if (change.newTextRange) {
        Transforms.select(this.editor, change.newTextRange);
        Transforms.delete(this.editor);
      }

      // Then remove preview styling from the original text (restore normal appearance)
      if (change.originalRange) {
        Transforms.select(this.editor, change.originalRange);
        Transforms.unsetNodes(
          this.editor,
          ['claude-preview', 'preview-id', 'preview-type', 'preview-original', 'highlightType'],
          { match: n => Text.isText(n), split: true }
        );
      }

      // Restore original cursor position
      this.restoreCursorPosition(change.id);

      // Remove from pending changes
      this.pendingChanges.splice(changeIndex, 1);

      return { success: true, previewId: change.id };
    } catch (error) {
      throw new Error(`Failed to remove replace preview: ${error.message}`);
    }
  }

  /**
   * Remove a delete preview
   * @param {Object} change - The preview change
   * @param {number} changeIndex - Index in pendingChanges array
   * @returns {Object} Result object
   */
  removeDeletePreview(change, changeIndex) {
    try {
      // Remove deletion preview styling (restore normal text appearance)
      if (change.range) {
        Transforms.select(this.editor, change.range);
        Transforms.unsetNodes(
          this.editor,
          ['claude-preview', 'preview-id', 'preview-type', 'preview-deletion', 'highlightType'],
          { match: n => Text.isText(n), split: true }
        );
      }

      // Restore original cursor position
      this.restoreCursorPosition(change.id);

      // Remove from pending changes
      this.pendingChanges.splice(changeIndex, 1);

      return { success: true, previewId: change.id };
    } catch (error) {
      throw new Error(`Failed to remove delete preview: ${error.message}`);
    }
  }

  /**
   * Accept all pending previews
   * @returns {Object} Result object with success counts
   */
  acceptAllPreviews() {
    let successCount = 0;
    let errorCount = 0;
    const errors = [];

    // Process all pending changes (in reverse order to avoid index issues)
    const changesToProcess = [...this.pendingChanges].reverse();
    
    for (const change of changesToProcess) {
      try {
        const result = this.applyPreviewPermanently(change.id);
        if (result.success) {
          successCount++;
        } else {
          errorCount++;
          errors.push(`${change.id}: ${result.error}`);
        }
      } catch (error) {
        errorCount++;
        errors.push(`${change.id}: ${error.message}`);
      }
    }

    return {
      success: errorCount === 0,
      successCount,
      errorCount,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  /**
   * Reject all pending previews
   * @returns {Object} Result object with success counts
   */
  rejectAllPreviews() {
    let successCount = 0;
    let errorCount = 0;
    const errors = [];

    // Process all pending changes (in reverse order to avoid index issues)
    const changesToProcess = [...this.pendingChanges].reverse();
    
    for (const change of changesToProcess) {
      try {
        const result = this.removePreview(change.id);
        if (result.success) {
          successCount++;
        } else {
          errorCount++;
          errors.push(`${change.id}: ${result.error}`);
        }
      } catch (error) {
        errorCount++;
        errors.push(`${change.id}: ${error.message}`);
      }
    }

    return {
      success: errorCount === 0,
      successCount,
      errorCount,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  /**
   * Get count of pending previews
   * @returns {number} Number of pending previews
   */
  getPendingPreviewCount() {
    return this.pendingChanges.length;
  }
}

export default EditorController;