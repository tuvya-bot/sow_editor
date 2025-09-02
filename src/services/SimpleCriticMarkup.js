/**
 * Simple CriticMarkup System - Based on Obsidian CriticMarkup Plugin
 * Implements basic accept/reject functionality for demo
 */

import { Transforms, Editor, Text } from 'slate';

export class SimpleCriticMarkup {
  constructor(editor) {
    this.editor = editor;
    this.changes = new Map();
    this.changeCounter = 0;
  }

  generateChangeId() {
    return `change_${Date.now()}_${++this.changeCounter}`;
  }

  /**
   * Add a substitution change (most common case)
   */
  addSubstitution(oldText, newText, range) {
    const changeId = this.generateChangeId();
    
    try {
      // Replace old text with new text and mark it
      Transforms.select(this.editor, range);
      Transforms.delete(this.editor, { at: range });
      Transforms.insertText(this.editor, newText);
      
      // Calculate new range
      const newRange = {
        anchor: range.anchor,
        focus: Editor.after(this.editor, range.anchor, { distance: newText.length })
      };
      
      // Apply styling
      Transforms.select(this.editor, newRange);
      Transforms.setNodes(
        this.editor,
        {
          criticMarkup: true,
          changeType: 'substitution',
          changeId: changeId,
          oldText: oldText,
          newText: newText
        },
        { match: n => Text.isText(n), split: true }
      );
      
      // Store change
      const change = {
        id: changeId,
        type: 'substitution',
        oldText: oldText,
        newText: newText,
        range: newRange,
        originalRange: range
      };
      
      this.changes.set(changeId, change);
      console.log('✅ Added substitution:', changeId);
      return change;
      
    } catch (error) {
      console.error('Error adding substitution:', error);
      return null;
    }
  }

  /**
   * Reject a change - restore original text, remove styling
   */
  rejectChange(changeId) {
    const change = this.changes.get(changeId);
    if (!change) return false;

    try {
      // Replace new text with original text
      Transforms.select(this.editor, change.range);
      
      // First remove all styling
      Transforms.unsetNodes(
        this.editor,
        ['criticMarkup', 'changeType', 'changeId', 'oldText', 'newText'],
        { match: n => Text.isText(n), split: true }
      );
      
      // Then replace content
      Transforms.delete(this.editor, { at: change.range });
      if (change.oldText) {
        Transforms.insertText(this.editor, change.oldText);
      }
      
      // Remove from tracking
      this.changes.delete(changeId);
      console.log('❌ Rejected change:', changeId);
      return true;
      
    } catch (error) {
      console.error('Error rejecting change:', error);
      // Still remove from tracking even if operation failed
      this.changes.delete(changeId);
      return false;
    }
  }

  /**
   * Accept a change - keep the new text, remove styling
   */
  acceptChange(changeId) {
    const change = this.changes.get(changeId);
    if (!change) return false;

    try {
      // Just remove the CriticMarkup styling, keep the text
      Transforms.select(this.editor, change.range);
      Transforms.unsetNodes(
        this.editor,
        ['criticMarkup', 'changeType', 'changeId', 'oldText', 'newText'],
        { match: n => Text.isText(n), split: true }
      );
      
      // Remove from tracking
      this.changes.delete(changeId);
      console.log('✅ Accepted change:', changeId);
      return true;
      
    } catch (error) {
      console.error('Error accepting change:', error);
      // Still remove from tracking even if operation failed
      this.changes.delete(changeId);
      return false;
    }
  }

  /**
   * Reject all changes
   */
  rejectAll() {
    const changeIds = Array.from(this.changes.keys()).reverse(); // Reverse order for range stability
    let successCount = 0;
    
    for (const changeId of changeIds) {
      if (this.rejectChange(changeId)) {
        successCount++;
      }
    }
    
    // Clean up any orphaned styling after all rejections
    setTimeout(() => {
      this.cleanupOrphanedStyling();
    }, 100);
    
    return { successCount, total: changeIds.length };
  }

  /**
   * Accept all changes
   */
  acceptAll() {
    const changeIds = Array.from(this.changes.keys());
    let successCount = 0;
    
    for (const changeId of changeIds) {
      if (this.acceptChange(changeId)) {
        successCount++;
      }
    }
    
    // Clean up any orphaned styling after all acceptances
    setTimeout(() => {
      this.cleanupOrphanedStyling();
    }, 100);
    
    return { successCount, total: changeIds.length };
  }

  /**
   * Get pending changes
   */
  getPendingChanges() {
    return Array.from(this.changes.values());
  }

  /**
   * Clear all changes
   */
  clear() {
    this.changes.clear();
    this.changeCounter = 0;
    
    // Also clean up any orphaned styling in the document
    this.cleanupOrphanedStyling();
  }

  /**
   * Clean up orphaned CriticMarkup styling in the document
   */
  cleanupOrphanedStyling() {
    try {
      console.log('🧹 Cleaning up orphaned CriticMarkup styling...');
      
      // Find all nodes with CriticMarkup styling
      const allNodes = Array.from(Editor.nodes(this.editor, {
        match: n => Text.isText(n) && n.criticMarkup === true,
        universal: true
      }));
      
      if (allNodes.length > 0) {
        console.log(`🧹 Found ${allNodes.length} nodes with CriticMarkup styling`);
        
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
        
        console.log('✅ Cleaned up orphaned CriticMarkup styling');
      } else {
        console.log('✅ No orphaned CriticMarkup styling found');
      }
      
    } catch (error) {
      console.warn('Could not clean up orphaned styling:', error);
    }
  }
}

export default SimpleCriticMarkup;
