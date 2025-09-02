/**
 * CriticMarkup-inspired Preview Service
 * Implements a preview system similar to CriticMarkup for tracking and managing document changes
 * 
 * Syntax:
 * {++addition++} - Text to be added
 * {--deletion--} - Text to be deleted
 * {~~old text~>new text~~} - Text to be substituted
 * {>>comment<<} - Comments/suggestions
 */

import { Transforms, Editor, Text, Range } from 'slate';

export class CriticMarkupService {
  constructor(editor) {
    this.editor = editor;
    this.changes = new Map(); // Track all changes by ID
    this.changeCounter = 0;
  }

  /**
   * Generate a unique change ID
   */
  generateChangeId() {
    return `cm_${Date.now()}_${++this.changeCounter}`;
  }

  /**
   * Add insertion markup - {++text++}
   * @param {string} text - Text to insert
   * @param {Object} at - Position to insert at (optional)
   * @param {Object} metadata - Additional metadata
   * @returns {Object} Change record
   */
  addInsertion(text, at = null, metadata = {}) {
    const changeId = this.generateChangeId();
    
    try {
      // Determine safe insertion point
      let insertAt;
      
      if (at) {
        insertAt = at;
      } else if (this.editor.selection) {
        insertAt = this.editor.selection;
      } else {
        // Handle empty document or no selection
        try {
          // Try to get the end of the document
          const endPoint = Editor.end(this.editor, []);
          insertAt = { anchor: endPoint, focus: endPoint };
        } catch (endError) {
          // If document is completely empty, create a safe insertion point
          console.warn('Document appears empty, creating safe insertion point');
          
          // Ensure there's at least one paragraph node
          if (!this.editor.children || this.editor.children.length === 0) {
            Transforms.insertNodes(this.editor, {
              type: 'paragraph',
              children: [{ text: '' }]
            });
          }
          
          // Now try to get a safe insertion point
          insertAt = { 
            anchor: { path: [0, 0], offset: 0 }, 
            focus: { path: [0, 0], offset: 0 } 
          };
        }
      }
      
      // Validate insertion point
      if (!insertAt || !insertAt.anchor) {
        throw new Error('Could not determine valid insertion point');
      }
      
      // Insert just the clean text (not the markup)
      Transforms.select(this.editor, insertAt);
      Transforms.insertText(this.editor, text);
      
      // Calculate the range of the inserted text
      const range = {
        anchor: insertAt.anchor,
        focus: Editor.after(this.editor, insertAt.anchor, { distance: text.length })
      };
      
      // Apply styling to make it look like CriticMarkup insertion
      this.applyInsertionStyling(range, changeId);
      
      // Store the change record with the markup text for reference
      const markupText = `{++${text}++}`;
      const change = {
        id: changeId,
        type: 'insertion',
        text: text,
        markupText: markupText,
        range: range,
        timestamp: new Date().toISOString(),
        metadata: metadata,
        accepted: false,
        rejected: false
      };
      
      this.changes.set(changeId, change);
      
      console.log('✅ Added insertion:', changeId, text);
      return change;
      
    } catch (error) {
      console.error('Error adding insertion:', error);
      
      // Fallback: try to insert at the very beginning
      try {
        console.log('🔄 Attempting fallback insertion...');
        
        // Ensure document has content
        if (!this.editor.children || this.editor.children.length === 0) {
          Transforms.insertNodes(this.editor, {
            type: 'paragraph',
            children: [{ text: '' }]
          });
        }
        
        const fallbackPoint = { path: [0, 0], offset: 0 };
        Transforms.select(this.editor, { anchor: fallbackPoint, focus: fallbackPoint });
        Transforms.insertText(this.editor, text);
        
        const fallbackRange = {
          anchor: fallbackPoint,
          focus: { path: [0, 0], offset: text.length }
        };
        
        this.applyInsertionStyling(fallbackRange, changeId);
        
        const change = {
          id: changeId,
          type: 'insertion',
          text: text,
          markupText: `{++${text}++}`,
          range: fallbackRange,
          timestamp: new Date().toISOString(),
          metadata: metadata,
          accepted: false,
          rejected: false
        };
        
        this.changes.set(changeId, change);
        
        console.log('✅ Fallback insertion successful:', changeId);
        return change;
        
      } catch (fallbackError) {
        console.error('❌ Fallback insertion also failed:', fallbackError);
        return null;
      }
    }
  }

  /**
   * Add deletion markup - {--text--}
   * @param {Object} range - Range to mark for deletion
   * @param {Object} metadata - Additional metadata
   * @returns {Object} Change record
   */
  addDeletion(range, metadata = {}) {
    const changeId = this.generateChangeId();
    
    try {
      // Get the text to be deleted
      const textToDelete = Editor.string(this.editor, range);
      
      // Replace with deletion markup
      const markupText = `{--${textToDelete}--}`;
      
      Transforms.select(this.editor, range);
      Transforms.insertText(this.editor, markupText);
      
      // Calculate new range
      const newRange = {
        anchor: range.anchor,
        focus: Editor.after(this.editor, range.anchor, { distance: markupText.length })
      };
      
      // Apply deletion styling
      this.applyDeletionStyling(newRange, changeId);
      
      // Store the change record
      const change = {
        id: changeId,
        type: 'deletion',
        text: textToDelete,
        markupText: markupText,
        range: newRange,
        originalRange: range,
        timestamp: new Date().toISOString(),
        metadata: metadata,
        accepted: false,
        rejected: false
      };
      
      this.changes.set(changeId, change);
      
      console.log('✅ Added deletion:', changeId, textToDelete);
      return change;
      
    } catch (error) {
      console.error('Error adding deletion:', error);
      return null;
    }
  }

  /**
   * Add substitution markup - {~~old~>new~~}
   * @param {Object} range - Range of text to substitute
   * @param {string} newText - New text to replace with
   * @param {Object} metadata - Additional metadata
   * @returns {Object} Change record
   */
  addSubstitution(range, newText, metadata = {}) {
    const changeId = this.generateChangeId();
    
    try {
      // Get the old text
      const oldText = Editor.string(this.editor, range);
      
      console.log('🔄 Adding substitution:', oldText, '->', newText);
      
      // Replace the old text with the new text (no markup syntax)
      Transforms.select(this.editor, range);
      Transforms.delete(this.editor, { at: range });
      Transforms.insertText(this.editor, newText);
      
      // Calculate new range for the inserted text
      const newRange = {
        anchor: range.anchor,
        focus: Editor.after(this.editor, range.anchor, { distance: newText.length })
      };
      
      // Apply substitution styling to the new text
      this.applySubstitutionStyling(newRange, changeId, oldText, newText);
      
      // Store the change record (keep markup text for reference only)
      const markupText = `{~~${oldText}~>${newText}~~}`;
      const change = {
        id: changeId,
        type: 'substitution',
        oldText: oldText,
        newText: newText,
        markupText: markupText, // For reference only, not displayed
        range: newRange,
        originalRange: range,
        timestamp: new Date().toISOString(),
        metadata: metadata,
        accepted: false,
        rejected: false
      };
      
      this.changes.set(changeId, change);
      
      console.log('✅ Added substitution:', changeId, oldText, '->', newText);
      return change;
      
    } catch (error) {
      console.error('Error adding substitution:', error);
      return null;
    }
  }

  /**
   * Add comment markup - {>>comment<<}
   * @param {string} comment - Comment text
   * @param {Object} at - Position to insert at (optional)
   * @param {Object} metadata - Additional metadata
   * @returns {Object} Change record
   */
  addComment(comment, at = null, metadata = {}) {
    const changeId = this.generateChangeId();
    const insertAt = at || this.editor.selection || Editor.end(this.editor, []);
    
    try {
      // Create comment markup
      const markupText = `{>>${comment}<<}`;
      
      Transforms.select(this.editor, insertAt);
      Transforms.insertText(this.editor, markupText);
      
      // Calculate range
      const range = {
        anchor: insertAt.anchor || insertAt,
        focus: Editor.after(this.editor, insertAt.anchor || insertAt, { distance: markupText.length })
      };
      
      // Apply comment styling
      this.applyCommentStyling(range, changeId);
      
      // Store the change record
      const change = {
        id: changeId,
        type: 'comment',
        text: comment,
        markupText: markupText,
        range: range,
        timestamp: new Date().toISOString(),
        metadata: metadata,
        accepted: false,
        rejected: false
      };
      
      this.changes.set(changeId, change);
      
      console.log('✅ Added comment:', changeId, comment);
      return change;
      
    } catch (error) {
      console.error('Error adding comment:', error);
      return null;
    }
  }

  /**
   * Apply styling for insertions
   */
  applyInsertionStyling(range, changeId) {
    try {
      // Validate range before applying styling
      if (!range || !range.anchor || !range.focus) {
        console.warn('Invalid range for styling:', range);
        return;
      }
      
      // Validate that the range exists in the document
      try {
        const text = Editor.string(this.editor, range);
        if (!text) {
          console.warn('No text found at range:', range);
          return;
        }
      } catch (rangeError) {
        console.warn('Range validation failed:', rangeError);
        return;
      }
      
      Transforms.select(this.editor, range);
      Transforms.setNodes(
        this.editor,
        {
          criticMarkup: true,
          changeType: 'insertion',
          changeId: changeId,
          criticStyle: 'insertion'
        },
        { match: n => Text.isText(n), split: true }
      );
      
      console.log('✅ Applied insertion styling:', changeId);
    } catch (error) {
      console.warn('Could not apply insertion styling:', error);
    }
  }

  /**
   * Apply styling for deletions
   */
  applyDeletionStyling(range, changeId) {
    try {
      Transforms.select(this.editor, range);
      Transforms.setNodes(
        this.editor,
        {
          criticMarkup: true,
          changeType: 'deletion',
          changeId: changeId,
          criticStyle: 'deletion'
        },
        { match: n => Text.isText(n), split: true }
      );
    } catch (error) {
      console.warn('Could not apply deletion styling:', error);
    }
  }

  /**
   * Apply styling for substitutions
   */
  applySubstitutionStyling(range, changeId, oldText, newText) {
    try {
      Transforms.select(this.editor, range);
      Transforms.setNodes(
        this.editor,
        {
          criticMarkup: true,
          changeType: 'substitution',
          changeId: changeId,
          criticStyle: 'substitution',
          oldText: oldText,
          newText: newText
        },
        { match: n => Text.isText(n), split: true }
      );
    } catch (error) {
      console.warn('Could not apply substitution styling:', error);
    }
  }

  /**
   * Apply styling for comments
   */
  applyCommentStyling(range, changeId) {
    try {
      Transforms.select(this.editor, range);
      Transforms.setNodes(
        this.editor,
        {
          criticMarkup: true,
          changeType: 'comment',
          changeId: changeId,
          criticStyle: 'comment'
        },
        { match: n => Text.isText(n), split: true }
      );
    } catch (error) {
      console.warn('Could not apply comment styling:', error);
    }
  }

  /**
   * Accept a change - convert markup to final text
   * @param {string} changeId - ID of change to accept
   * @returns {boolean} Success status
   */
  acceptChange(changeId) {
    const change = this.changes.get(changeId);
    if (!change || change.accepted) return false;

    try {
      console.log('✅ Accepting change:', changeId, change);
      
      // Validate the range still exists
      try {
        const currentText = Editor.string(this.editor, change.range);
        console.log('Current text at range:', currentText);
      } catch (rangeError) {
        console.warn('Range no longer valid, marking as accepted:', rangeError);
        change.accepted = true;
        change.acceptedAt = new Date().toISOString();
        return true;
      }
      
      // First, remove all CriticMarkup styling from the range
      Transforms.select(this.editor, change.range);
      Transforms.unsetNodes(
        this.editor,
        ['criticMarkup', 'changeType', 'changeId', 'criticStyle', 'oldText', 'newText'],
        { 
          match: n => Text.isText(n),
          split: true,
          at: change.range
        }
      );
      
      // For insertions and substitutions, the text is already there, just remove styling
      // For deletions, we need to actually delete the text
      if (change.type === 'deletion') {
        Transforms.delete(this.editor, { at: change.range });
      }
      
      // Mark as accepted
      change.accepted = true;
      change.acceptedAt = new Date().toISOString();
      
      // Force a re-render to ensure changes are applied
      setTimeout(() => {
        this.cleanupOrphanedStyling();
      }, 100);
      
      console.log('✅ Successfully accepted change:', changeId);
      return true;
      
    } catch (error) {
      console.error('Error accepting change:', error);
      
      // Fallback: try to remove styling at least
      try {
        Transforms.select(this.editor, change.range);
        Transforms.unsetNodes(
          this.editor,
          ['criticMarkup', 'changeType', 'changeId', 'criticStyle', 'oldText', 'newText'],
          { match: n => Text.isText(n), split: true }
        );
        
        change.accepted = true;
        change.acceptedAt = new Date().toISOString();
        
        console.log('⚠️ Partial acceptance (styling removed):', changeId);
        return true;
      } catch (fallbackError) {
        console.error('Failed to accept change completely:', fallbackError);
        return false;
      }
    }
  }

  /**
   * Reject a change - remove markup entirely
   * @param {string} changeId - ID of change to reject
   * @returns {boolean} Success status
   */
  rejectChange(changeId) {
    const change = this.changes.get(changeId);
    if (!change || change.rejected) return false;

    try {
      console.log('❌ Rejecting change:', changeId, change);
      
      // Validate the range still exists
      try {
        const currentText = Editor.string(this.editor, change.range);
        console.log('Current text at range before reject:', currentText);
      } catch (rangeError) {
        console.warn('Range no longer valid, marking as rejected:', rangeError);
        change.rejected = true;
        change.rejectedAt = new Date().toISOString();
        return true;
      }
      
      Transforms.select(this.editor, change.range);
      
      // Handle different change types for rejection
      switch (change.type) {
        case 'insertion':
          // For insertions, remove the inserted text completely
          console.log('🗑️ Removing inserted text');
          Transforms.delete(this.editor, { at: change.range });
          break;
          
        case 'deletion':
          // For deletions, restore the original text (remove styling, keep text)
          console.log('🔄 Restoring deleted text');
          Transforms.unsetNodes(
            this.editor,
            ['criticMarkup', 'changeType', 'changeId', 'criticStyle', 'oldText', 'newText'],
            { 
              match: n => Text.isText(n),
              split: true,
              at: change.range
            }
          );
          break;
          
        case 'substitution':
          // For substitutions, replace with original text
          console.log('🔄 Restoring original text for substitution');
          Transforms.delete(this.editor, { at: change.range });
          if (change.oldText) {
            Transforms.insertText(this.editor, change.oldText);
          }
          break;
          
        case 'comment':
          // For comments, remove completely
          console.log('🗑️ Removing comment');
          Transforms.delete(this.editor, { at: change.range });
          break;
          
        default:
          // Default: remove the content
          console.log('🗑️ Default removal for unknown type');
          Transforms.delete(this.editor, { at: change.range });
      }
      
      // Mark as rejected
      change.rejected = true;
      change.rejectedAt = new Date().toISOString();
      
      console.log('❌ Successfully rejected change:', changeId);
      return true;
      
    } catch (error) {
      console.error('Error rejecting change:', error);
      return false;
    }
  }

  /**
   * Get all pending changes
   * @returns {Array} Array of pending changes
   */
  getPendingChanges() {
    return Array.from(this.changes.values()).filter(change => !change.accepted && !change.rejected);
  }

  /**
   * Get all changes
   * @returns {Array} Array of all changes
   */
  getAllChanges() {
    return Array.from(this.changes.values());
  }

  /**
   * Accept all pending changes
   * @returns {Object} Result with counts
   */
  acceptAllChanges() {
    const pending = this.getPendingChanges();
    let successCount = 0;
    let errorCount = 0;

    console.log('✅ Accepting all changes:', pending.length);

    // Process in reverse order to maintain ranges
    pending.reverse().forEach(change => {
      if (this.acceptChange(change.id)) {
        successCount++;
      } else {
        errorCount++;
      }
    });

    // Force cleanup after all changes are processed
    setTimeout(() => {
      this.cleanupOrphanedStyling();
      
      // Clear the changes map to prevent duplicates
      this.changes.clear();
      
      console.log('🧹 Forced cleanup after accepting all changes');
    }, 200);

    return { successCount, errorCount, total: pending.length };
  }

  /**
   * Reject all pending changes
   * @returns {Object} Result with counts
   */
  rejectAllChanges() {
    const pending = this.getPendingChanges();
    let successCount = 0;
    let errorCount = 0;

    console.log('❌ Rejecting all changes:', pending.length);

    // Process in reverse order to maintain ranges (important for deletions)
    const sortedChanges = [...pending].reverse();
    
    for (const change of sortedChanges) {
      try {
        if (this.rejectChange(change.id)) {
          successCount++;
        } else {
          errorCount++;
        }
      } catch (error) {
        console.error('Error rejecting change:', change.id, error);
        errorCount++;
      }
    }

    // Force comprehensive cleanup after all changes are processed
    setTimeout(() => {
      console.log('🧹 Starting comprehensive cleanup after reject all...');
      
      // Remove any remaining CriticMarkup styling
      this.cleanupOrphanedStyling();
      
      // Clear the changes map completely
      this.changes.clear();
      
      // Reset the counter
      this.changeCounter = 0;
      
      console.log('✅ Comprehensive cleanup completed after reject all');
    }, 300);

    return { successCount, errorCount, total: pending.length };
  }

  /**
   * Clear all changes
   */
  clearAllChanges() {
    this.changes.clear();
    this.changeCounter = 0;
  }

  /**
   * Clean up any orphaned CriticMarkup styling in the document
   * This removes any styling that might be left behind after failed operations
   */
  cleanupOrphanedStyling() {
    try {
      console.log('🧹 Cleaning up orphaned CriticMarkup styling...');
      
      let foundOrphans = false;
      
      // Find and clean all nodes with CriticMarkup styling
      const allNodes = Array.from(Editor.nodes(this.editor, {
        match: n => Text.isText(n) && n.criticMarkup === true,
        universal: true
      }));
      
      if (allNodes.length > 0) {
        console.log(`🧹 Found ${allNodes.length} orphaned CriticMarkup nodes`);
        foundOrphans = true;
        
        // Remove CriticMarkup properties from all found nodes
        for (const [node, path] of allNodes) {
          try {
            Transforms.unsetNodes(
              this.editor,
              ['criticMarkup', 'changeType', 'changeId', 'criticStyle', 'oldText', 'newText'],
              { 
                match: n => Text.isText(n) && n.criticMarkup === true,
                at: path
              }
            );
          } catch (nodeError) {
            console.warn('Could not clean node at path:', path, nodeError);
          }
        }
      }
      
      // Also try a global cleanup approach
      try {
        Transforms.unsetNodes(
          this.editor,
          ['criticMarkup', 'changeType', 'changeId', 'criticStyle', 'oldText', 'newText'],
          { 
            match: n => Text.isText(n),
            universal: true
          }
        );
      } catch (globalError) {
        console.warn('Global cleanup failed:', globalError);
      }
      
      if (foundOrphans) {
        console.log('✅ Cleaned up orphaned CriticMarkup styling');
      } else {
        console.log('✅ No orphaned CriticMarkup styling found');
      }
      
    } catch (error) {
      console.warn('Could not clean up orphaned styling:', error);
    }
  }

  /**
   * Force refresh of all changes - useful for debugging
   */
  refreshChanges() {
    console.log('🔄 Current changes:', Array.from(this.changes.values()));
    return this.getPendingChanges();
  }
}

export default CriticMarkupService;
