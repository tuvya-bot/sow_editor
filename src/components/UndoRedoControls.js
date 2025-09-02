/**
 * UndoRedoControls - UI component for undo/redo functionality with keyboard shortcuts
 */

import React, { useState, useEffect, useCallback } from 'react';
import './UndoRedoControls.css';

const UndoRedoControls = ({ 
  undoRedoService, 
  onUndo, 
  onRedo, 
  onSelectiveUndo,
  className = '',
  showHistory = true,
  showKeyboardShortcuts = true 
}) => {
  const [state, setState] = useState({
    canUndo: false,
    canRedo: false,
    undoCount: 0,
    redoCount: 0
  });
  const [showUndoHistory, setShowUndoHistory] = useState(false);
  const [showRedoHistory, setShowRedoHistory] = useState(false);
  const [undoHistory, setUndoHistory] = useState([]);
  const [redoHistory, setRedoHistory] = useState([]);

  // Update state when service changes
  useEffect(() => {
    if (!undoRedoService) return;

    const updateState = () => {
      setState(undoRedoService.getState());
      if (showHistory) {
        setUndoHistory(undoRedoService.getUndoHistory());
        setRedoHistory(undoRedoService.getRedoHistory());
      }
    };

    // Initial state
    updateState();

    // Listen for changes
    const handleServiceEvent = (event, data) => {
      updateState();
    };

    undoRedoService.addListener(handleServiceEvent);

    return () => {
      undoRedoService.removeListener(handleServiceEvent);
    };
  }, [undoRedoService, showHistory]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!showKeyboardShortcuts) return;

    const handleKeyDown = (event) => {
      // Ctrl+Z or Cmd+Z for undo
      if ((event.ctrlKey || event.metaKey) && event.key === 'z' && !event.shiftKey) {
        event.preventDefault();
        handleUndo();
      }
      
      // Ctrl+Shift+Z or Cmd+Shift+Z for redo
      if ((event.ctrlKey || event.metaKey) && event.key === 'z' && event.shiftKey) {
        event.preventDefault();
        handleRedo();
      }
      
      // Ctrl+Y or Cmd+Y for redo (alternative)
      if ((event.ctrlKey || event.metaKey) && event.key === 'y') {
        event.preventDefault();
        handleRedo();
      }
    };

    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('keydown', handleKeyDown);
      
      return () => {
        if (typeof document !== 'undefined' && document.removeEventListener) {
          document.removeEventListener('keydown', handleKeyDown);
        }
      };
    }
  }, [showKeyboardShortcuts, state.canUndo, state.canRedo]);

  const handleUndo = useCallback(() => {
    if (state.canUndo && onUndo) {
      onUndo();
    }
  }, [state.canUndo, onUndo]);

  const handleRedo = useCallback(() => {
    if (state.canRedo && onRedo) {
      onRedo();
    }
  }, [state.canRedo, onRedo]);

  const handleSelectiveUndo = useCallback((snapshotId) => {
    if (onSelectiveUndo) {
      onSelectiveUndo(snapshotId);
    }
    setShowUndoHistory(false);
  }, [onSelectiveUndo]);

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString();
  };

  const getOperationIcon = (operation) => {
    const icons = {
      create: '➕',
      edit: '✏️',
      delete: '🗑️',
      accept: '✅',
      reject: '❌',
      batch: '📦',
      unknown: '📝'
    };
    return icons[operation] || icons.unknown;
  };

  const renderHistoryDropdown = (history, isUndo = true) => {
    if (history.length === 0) {
      return (
        <div className="history-dropdown">
          <div className="history-empty">
            No {isUndo ? 'undo' : 'redo'} history available
          </div>
        </div>
      );
    }

    return (
      <div className="history-dropdown">
        <div className="history-header">
          {isUndo ? 'Undo History' : 'Redo History'}
        </div>
        <div className="history-list">
          {history.map((entry, index) => (
            <div
              key={entry.id}
              className="history-entry"
              onClick={() => isUndo && handleSelectiveUndo(entry.id)}
              title={`${entry.operation}: ${entry.description}`}
            >
              <div className="history-entry-main">
                <span className="history-icon">
                  {getOperationIcon(entry.operation)}
                </span>
                <span className="history-description">
                  {entry.description || entry.operation}
                </span>
              </div>
              <div className="history-entry-meta">
                <span className="history-time">
                  {formatTimestamp(entry.timestamp)}
                </span>
                {entry.userId !== 'anonymous' && (
                  <span className="history-user">
                    by {entry.userId}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className={`undo-redo-controls ${className}`}>
      <div className="controls-group">
        <div className="control-button-wrapper">
          <button
            className={`control-button undo-button ${!state.canUndo ? 'disabled' : ''}`}
            onClick={handleUndo}
            disabled={!state.canUndo}
            title={`Undo (${showKeyboardShortcuts ? 'Ctrl+Z' : 'disabled'})`}
            onMouseEnter={() => showHistory && setShowUndoHistory(true)}
            onMouseLeave={() => setShowUndoHistory(false)}
          >
            <span className="control-icon">↶</span>
            <span className="control-label">Undo</span>
            {state.undoCount > 0 && (
              <span className="control-count">{state.undoCount}</span>
            )}
          </button>
          
          {showHistory && showUndoHistory && (
            <div className="history-dropdown-wrapper">
              {renderHistoryDropdown(undoHistory, true)}
            </div>
          )}
        </div>

        <div className="control-button-wrapper">
          <button
            className={`control-button redo-button ${!state.canRedo ? 'disabled' : ''}`}
            onClick={handleRedo}
            disabled={!state.canRedo}
            title={`Redo (${showKeyboardShortcuts ? 'Ctrl+Shift+Z' : 'disabled'})`}
            onMouseEnter={() => showHistory && setShowRedoHistory(true)}
            onMouseLeave={() => setShowRedoHistory(false)}
          >
            <span className="control-icon">↷</span>
            <span className="control-label">Redo</span>
            {state.redoCount > 0 && (
              <span className="control-count">{state.redoCount}</span>
            )}
          </button>
          
          {showHistory && showRedoHistory && (
            <div className="history-dropdown-wrapper">
              {renderHistoryDropdown(redoHistory, false)}
            </div>
          )}
        </div>
      </div>

      {showKeyboardShortcuts && (
        <div className="keyboard-shortcuts">
          <div className="shortcut-hint">
            <kbd>Ctrl+Z</kbd> Undo • <kbd>Ctrl+Shift+Z</kbd> Redo
          </div>
        </div>
      )}
    </div>
  );
};

export default UndoRedoControls;