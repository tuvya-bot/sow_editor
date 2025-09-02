import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { ChangeLogService } from '../services/ChangeLogService.js';
import { UndoRedoService } from '../services/UndoRedoService.js';

// Initialize service instances
const changeLogService = new ChangeLogService();
const undoRedoService = new UndoRedoService();

const useSowStore = create(
  immer((set, get) => ({
    // Document state
    document: {
      title: 'Untitled SOW',
      sections: [],
      metadata: {
        created: new Date().toISOString(),
        modified: new Date().toISOString(),
        version: '1.0.0'
      }
    },
    
    // Editor state
    editor: {
      currentSection: null,
      selectedText: null,
      showInlineControls: false,
      inlineControlsPosition: { x: 0, y: 0 },
      controller: null
    },
    
    // Chat state
    chat: {
      messages: [],
      isLoading: false,
      currentContext: null
    },
    
    // Template state
    templates: [],
    currentTemplate: null,
    
    // Change tracking
    changeLog: [],
    canUndo: false,
    canRedo: false,
    undoStack: [],
    redoStack: [],
    changeLogService: changeLogService,
    undoRedoService: undoRedoService,
    sessionId: null,
    
    // Suggestion tracking
    suggestions: {
      active: [], // Currently pending suggestions
      history: [], // All suggestions with their outcomes
      analytics: {
        totalSuggestions: 0,
        acceptedCount: 0,
        rejectedCount: 0,
        modifiedCount: 0,
        acceptanceRate: 0,
        byCategory: {},
        byUser: {},
        bySection: {}
      }
    },
    
    // Helper function to log changes
    logChange: async (action, data) => {
      const state = get();
      if (!state.sessionId) return;
      
      try {
        const changeData = {
          sessionId: state.sessionId,
          userId: data.userId || 'anonymous',
          action: action,
          sectionId: data.sectionId || null,
          before: data.before || null,
          after: data.after || null,
          metadata: {
            source: 'store',
            ...data.metadata
          }
        };
        
        const entry = await changeLogService.logChange(changeData);
        
        // Also add to local change log for immediate access
        set((state) => {
          state.changeLog.push({
            id: entry.id,
            type: action,
            timestamp: entry.timestamp,
            ...data
          });
        });
        
        return entry;
      } catch (error) {
        console.error('Failed to log change:', error);
      }
    },

    // Actions
    updateDocument: (updates, userId = 'anonymous') => {
      // Save state before making changes
      get().saveState({
        userId,
        operation: 'edit',
        description: `Update document: ${Object.keys(updates).join(', ')}`,
        metadata: { type: 'document_update', changes: updates }
      });
      
      set((state) => {
        const before = { ...state.document };
        Object.assign(state.document, updates);
        state.document.metadata.modified = new Date().toISOString();
        
        // Log change asynchronously
        get().logChange('edit', {
          userId,
          before,
          after: state.document,
          metadata: { type: 'document_update', changes: updates }
        });
      });
    },
    
    addSection: (section, userId = 'anonymous') => {
      const newSection = {
        id: Date.now(),
        ...section,
        created: new Date().toISOString()
      };
      
      // Save state before making changes
      get().saveState({
        userId,
        operation: 'create',
        description: `Add section: ${section.title || 'Untitled'}`,
        sectionId: newSection.id,
        metadata: { type: 'section_added' }
      });
      
      set((state) => {
        state.document.sections.push(newSection);
        
        // Log change asynchronously
        get().logChange('create', {
          userId,
          sectionId: newSection.id,
          after: newSection,
          metadata: { type: 'section_added' }
        });
      });
    },
    
    updateSection: (sectionId, updates, userId = 'anonymous') => {
      const state = get();
      const sectionIndex = state.document.sections.findIndex(s => s.id === sectionId);
      if (sectionIndex !== -1) {
        const section = state.document.sections[sectionIndex];
        
        // Save state before making changes
        get().saveState({
          userId,
          operation: 'edit',
          description: `Update section: ${section.title || 'Untitled'}`,
          sectionId,
          metadata: { type: 'section_updated', updates }
        });
        
        set((state) => {
          const before = { ...state.document.sections[sectionIndex] };
          Object.assign(state.document.sections[sectionIndex], updates);
          const after = { ...state.document.sections[sectionIndex] };
          
          // Log change asynchronously
          get().logChange('edit', {
            userId,
            sectionId,
            before,
            after,
            metadata: { type: 'section_updated', updates }
          });
        });
      }
    },
    
    deleteSection: (sectionId, userId = 'anonymous') => {
      const state = get();
      const sectionIndex = state.document.sections.findIndex(s => s.id === sectionId);
      if (sectionIndex !== -1) {
        const section = state.document.sections[sectionIndex];
        
        // Save state before making changes
        get().saveState({
          userId,
          operation: 'delete',
          description: `Delete section: ${section.title || 'Untitled'}`,
          sectionId,
          metadata: { type: 'section_deleted' }
        });
        
        set((state) => {
          const before = state.document.sections[sectionIndex];
          state.document.sections.splice(sectionIndex, 1);
          
          // Log change asynchronously
          get().logChange('delete', {
            userId,
            sectionId,
            before,
            metadata: { type: 'section_deleted' }
          });
        });
      }
    },
    
    // Chat actions
    addMessage: (message) => set((state) => {
      state.chat.messages.push({
        id: Date.now(),
        timestamp: new Date().toISOString(),
        ...message
      });
    }),
    
    setChatLoading: (loading) => set((state) => {
      state.chat.isLoading = loading;
    }),
    
    setChatContext: (context) => set((state) => {
      state.chat.currentContext = context;
    }),
    
    // Editor actions
    setCurrentSection: (sectionId) => set((state) => {
      state.editor.currentSection = sectionId;
    }),
    
    setSelectedText: (text) => set((state) => {
      state.editor.selectedText = text;
    }),
    
    showInlineControls: (position) => set((state) => {
      state.editor.showInlineControls = true;
      state.editor.inlineControlsPosition = position;
    }),
    
    hideInlineControls: () => set((state) => {
      state.editor.showInlineControls = false;
    }),

    setEditorController: (controller) => set((state) => {
      state.editor.controller = controller;
    }),
    
    // Template actions
    setTemplates: (templates) => set((state) => {
      state.templates = templates;
    }),
    
    setCurrentTemplate: (template) => set((state) => {
      state.currentTemplate = template;
    }),
    
    // Enhanced Undo/Redo functionality
    saveState: (metadata = {}) => {
      const state = get();
      try {
        const snapshot = undoRedoService.saveState(state.document, {
          userId: metadata.userId || 'anonymous',
          operation: metadata.operation || 'edit',
          description: metadata.description || 'Document change',
          sectionId: metadata.sectionId,
          ...metadata
        });
        
        // Update local state
        set((state) => {
          const serviceState = undoRedoService.getState();
          state.canUndo = serviceState.canUndo;
          state.canRedo = serviceState.canRedo;
        });
        
        return snapshot;
      } catch (error) {
        console.error('Failed to save state:', error);
      }
    },
    
    undo: () => {
      const state = get();
      try {
        const snapshot = undoRedoService.undo(state.document);
        if (snapshot) {
          set((state) => {
            state.document = snapshot.state;
            const serviceState = undoRedoService.getState();
            state.canUndo = serviceState.canUndo;
            state.canRedo = serviceState.canRedo;
          });
          
          // Log the undo action
          get().logChange('undo', {
            userId: 'anonymous',
            metadata: { 
              type: 'undo_operation',
              snapshotId: snapshot.id,
              operation: snapshot.metadata.operation
            }
          });
        }
      } catch (error) {
        console.error('Failed to undo:', error);
      }
    },
    
    redo: () => {
      try {
        const snapshot = undoRedoService.redo();
        if (snapshot) {
          set((state) => {
            state.document = snapshot.state;
            const serviceState = undoRedoService.getState();
            state.canUndo = serviceState.canUndo;
            state.canRedo = serviceState.canRedo;
          });
          
          // Log the redo action
          get().logChange('redo', {
            userId: 'anonymous',
            metadata: { 
              type: 'redo_operation',
              snapshotId: snapshot.id,
              operation: snapshot.metadata.operation
            }
          });
        }
      } catch (error) {
        console.error('Failed to redo:', error);
      }
    },

    // Selective undo functionality
    undoToSnapshot: (snapshotId) => {
      const state = get();
      try {
        const snapshot = undoRedoService.undoToSnapshot(snapshotId, state.document);
        if (snapshot) {
          set((state) => {
            state.document = snapshot.state;
            const serviceState = undoRedoService.getState();
            state.canUndo = serviceState.canUndo;
            state.canRedo = serviceState.canRedo;
          });
          
          // Log the selective undo action
          get().logChange('undo', {
            userId: 'anonymous',
            metadata: { 
              type: 'selective_undo',
              snapshotId: snapshot.id,
              targetSnapshotId: snapshotId
            }
          });
        }
      } catch (error) {
        console.error('Failed to perform selective undo:', error);
      }
    },

    // Get undo/redo history
    getUndoHistory: (limit = 20) => {
      try {
        return undoRedoService.getUndoHistory(limit);
      } catch (error) {
        console.error('Failed to get undo history:', error);
        return [];
      }
    },

    getRedoHistory: (limit = 20) => {
      try {
        return undoRedoService.getRedoHistory(limit);
      } catch (error) {
        console.error('Failed to get redo history:', error);
        return [];
      }
    },

    // Batch operations
    createBatch: (description) => {
      return undoRedoService.createBatch(description);
    },

    // Clear undo/redo history
    clearUndoRedoHistory: () => {
      try {
        undoRedoService.clear();
        set((state) => {
          state.canUndo = false;
          state.canRedo = false;
        });
      } catch (error) {
        console.error('Failed to clear undo/redo history:', error);
      }
    },
    
    // Export functionality
    exportDocument: (format) => {
      const state = get();
      return {
        format,
        document: state.document,
        changeLog: state.changeLog,
        exportedAt: new Date().toISOString()
      };
    },
    
    // Session management
    createSession: (userId = 'anonymous') => set((state) => {
      const sessionId = `session_${Date.now()}`;
      state.sessionId = sessionId;
      state.document.metadata.sessionId = sessionId;
      
      // Log session creation
      get().logChange('create', {
        userId,
        metadata: { type: 'session_created', sessionId }
      });
    }),

    // Change log management
    getChangeLog: async (filters = {}) => {
      const state = get();
      if (!state.sessionId) return [];
      
      try {
        return await changeLogService.getChangeLog(state.sessionId, filters);
      } catch (error) {
        console.error('Failed to get change log:', error);
        return state.changeLog; // Fallback to local change log
      }
    },

    getChangeStatistics: async () => {
      const state = get();
      if (!state.sessionId) return null;
      
      try {
        return await changeLogService.getChangeStatistics(state.sessionId);
      } catch (error) {
        console.error('Failed to get change statistics:', error);
        return null;
      }
    },

    clearChangeLog: async () => {
      const state = get();
      if (!state.sessionId) return;
      
      try {
        await changeLogService.clearChangeLog(state.sessionId);
        set((state) => {
          state.changeLog = [];
        });
      } catch (error) {
        console.error('Failed to clear change log:', error);
      }
    },
    
    // Suggestion tracking actions
    addSuggestion: (suggestion) => set((state) => {
      const newSuggestion = {
        id: `suggestion_${Date.now()}`,
        timestamp: new Date().toISOString(),
        status: 'pending',
        userId: suggestion.userId || 'anonymous',
        sectionId: suggestion.sectionId,
        category: suggestion.category || 'general',
        ...suggestion
      };
      
      state.suggestions.active.push(newSuggestion);
      state.suggestions.analytics.totalSuggestions++;
      
      // Update category analytics
      if (!state.suggestions.analytics.byCategory[newSuggestion.category]) {
        state.suggestions.analytics.byCategory[newSuggestion.category] = {
          total: 0,
          accepted: 0,
          rejected: 0,
          modified: 0
        };
      }
      state.suggestions.analytics.byCategory[newSuggestion.category].total++;
      
      // Update user analytics
      if (!state.suggestions.analytics.byUser[newSuggestion.userId]) {
        state.suggestions.analytics.byUser[newSuggestion.userId] = {
          total: 0,
          accepted: 0,
          rejected: 0,
          modified: 0
        };
      }
      state.suggestions.analytics.byUser[newSuggestion.userId].total++;
      
      // Update section analytics
      if (!state.suggestions.analytics.bySection[newSuggestion.sectionId]) {
        state.suggestions.analytics.bySection[newSuggestion.sectionId] = {
          total: 0,
          accepted: 0,
          rejected: 0,
          modified: 0
        };
      }
      state.suggestions.analytics.bySection[newSuggestion.sectionId].total++;
    }),
    
    acceptSuggestion: (suggestionId, userId = 'anonymous') => set((state) => {
      const suggestionIndex = state.suggestions.active.findIndex(s => s.id === suggestionId);
      if (suggestionIndex !== -1) {
        const suggestion = state.suggestions.active[suggestionIndex];
        const before = { ...suggestion };
        
        suggestion.status = 'accepted';
        suggestion.resolvedAt = new Date().toISOString();
        suggestion.resolvedBy = userId;
        
        // Move to history
        state.suggestions.history.push(suggestion);
        state.suggestions.active.splice(suggestionIndex, 1);
        
        // Update analytics
        state.suggestions.analytics.acceptedCount++;
        state.suggestions.analytics.byCategory[suggestion.category].accepted++;
        state.suggestions.analytics.byUser[suggestion.userId].accepted++;
        state.suggestions.analytics.bySection[suggestion.sectionId].accepted++;
        
        // Recalculate acceptance rate
        state.suggestions.analytics.acceptanceRate = 
          (state.suggestions.analytics.acceptedCount / state.suggestions.analytics.totalSuggestions) * 100;
        
        // Log change asynchronously
        get().logChange('accept', {
          userId,
          sectionId: suggestion.sectionId,
          before,
          after: suggestion,
          metadata: { type: 'suggestion_accepted', suggestionId }
        });
      }
    }),
    
    rejectSuggestion: (suggestionId, reason, userId = 'anonymous') => set((state) => {
      const suggestionIndex = state.suggestions.active.findIndex(s => s.id === suggestionId);
      if (suggestionIndex !== -1) {
        const suggestion = state.suggestions.active[suggestionIndex];
        const before = { ...suggestion };
        
        suggestion.status = 'rejected';
        suggestion.rejectionReason = reason;
        suggestion.resolvedAt = new Date().toISOString();
        suggestion.resolvedBy = userId;
        
        // Move to history
        state.suggestions.history.push(suggestion);
        state.suggestions.active.splice(suggestionIndex, 1);
        
        // Update analytics
        state.suggestions.analytics.rejectedCount++;
        state.suggestions.analytics.byCategory[suggestion.category].rejected++;
        state.suggestions.analytics.byUser[suggestion.userId].rejected++;
        state.suggestions.analytics.bySection[suggestion.sectionId].rejected++;
        
        // Log change asynchronously
        get().logChange('reject', {
          userId,
          sectionId: suggestion.sectionId,
          before,
          after: suggestion,
          metadata: { type: 'suggestion_rejected', suggestionId, reason }
        });
      }
    }),
    
    modifySuggestion: (suggestionId, modifiedContent, userId = 'anonymous') => set((state) => {
      const suggestionIndex = state.suggestions.active.findIndex(s => s.id === suggestionId);
      if (suggestionIndex !== -1) {
        const suggestion = state.suggestions.active[suggestionIndex];
        suggestion.status = 'modified';
        suggestion.originalContent = suggestion.content;
        suggestion.content = modifiedContent;
        suggestion.resolvedAt = new Date().toISOString();
        suggestion.resolvedBy = userId;
        
        // Move to history
        state.suggestions.history.push(suggestion);
        state.suggestions.active.splice(suggestionIndex, 1);
        
        // Update analytics
        state.suggestions.analytics.modifiedCount++;
        state.suggestions.analytics.byCategory[suggestion.category].modified++;
        state.suggestions.analytics.byUser[suggestion.userId].modified++;
        state.suggestions.analytics.bySection[suggestion.sectionId].modified++;
        
        // Add to change log
        state.changeLog.push({
          id: Date.now(),
          type: 'suggestion_modified',
          timestamp: new Date().toISOString(),
          suggestionId,
          userId,
          originalContent: suggestion.originalContent,
          modifiedContent,
          suggestion
        });
      }
    }),
    
    getSuggestionAnalytics: () => {
      const state = get();
      return {
        ...state.suggestions.analytics,
        activeSuggestions: state.suggestions.active.length,
        historicalSuggestions: state.suggestions.history.length
      };
    },
    
    getSuggestionHistory: (filters = {}) => {
      const state = get();
      let history = [...state.suggestions.history];
      
      if (filters.userId) {
        history = history.filter(s => s.userId === filters.userId);
      }
      
      if (filters.sectionId) {
        history = history.filter(s => s.sectionId === filters.sectionId);
      }
      
      if (filters.category) {
        history = history.filter(s => s.category === filters.category);
      }
      
      if (filters.status) {
        history = history.filter(s => s.status === filters.status);
      }
      
      if (filters.dateFrom) {
        history = history.filter(s => new Date(s.timestamp) >= new Date(filters.dateFrom));
      }
      
      if (filters.dateTo) {
        history = history.filter(s => new Date(s.timestamp) <= new Date(filters.dateTo));
      }
      
      return history.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    },
    
    clearSuggestionHistory: () => set((state) => {
      state.suggestions.history = [];
      state.suggestions.analytics = {
        totalSuggestions: state.suggestions.active.length,
        acceptedCount: 0,
        rejectedCount: 0,
        modifiedCount: 0,
        acceptanceRate: 0,
        byCategory: {},
        byUser: {},
        bySection: {}
      };
    }),

    // Clear all data
    reset: () => set((state) => {
      state.document = {
        title: 'Untitled SOW',
        sections: [],
        metadata: {
          created: new Date().toISOString(),
          modified: new Date().toISOString(),
          version: '1.0.0'
        }
      };
      state.chat.messages = [];
      state.changeLog = [];
      state.undoStack = [];
      state.redoStack = [];
      state.canUndo = false;
      state.canRedo = false;
      state.suggestions = {
        active: [],
        history: [],
        analytics: {
          totalSuggestions: 0,
          acceptedCount: 0,
          rejectedCount: 0,
          modifiedCount: 0,
          acceptanceRate: 0,
          byCategory: {},
          byUser: {},
          bySection: {}
        }
      };
    })
  }))
);

export default useSowStore;