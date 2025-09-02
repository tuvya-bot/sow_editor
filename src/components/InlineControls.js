import React, { useEffect, useRef, useState, useCallback } from 'react';
import { 
  Check, 
  Edit, 
  X, 
  MessageCircle, 
  Lightbulb, 
  Copy, 
  MoreHorizontal,
  Zap,
  BookOpen,
  HelpCircle,
  TrendingUp,
  History
} from 'lucide-react';
import useSowStore from '../stores/sowStore';
import ContextualHelp from './ContextualHelp';
import SuggestionEngine from '../services/SuggestionEngine';

const InlineControls = () => {
  const {
    editor: { inlineControlsPosition, selectedText, currentSection, controller },
    hideInlineControls,
    addMessage,
    addSuggestion,
    acceptSuggestion,
    rejectSuggestion,
    modifySuggestion,
    getSuggestionAnalytics,
    suggestions
  } = useSowStore();

  const controlsRef = useRef(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [hoveredButton, setHoveredButton] = useState(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showSuggestionHistory, setShowSuggestionHistory] = useState(false);
  const [activeSuggestions, setActiveSuggestions] = useState([]);
  const [suggestionEngine] = useState(() => new SuggestionEngine());

  // Load active suggestions for the selected text
  useEffect(() => {
    if (selectedText && suggestions.active) {
      const relevantSuggestions = suggestions.active.filter(s => 
        s.content && s.content.includes(selectedText.substring(0, 50))
      );
      setActiveSuggestions(relevantSuggestions);
    } else {
      setActiveSuggestions([]);
    }
  }, [selectedText, suggestions.active]);

  // Enhanced positioning logic
  const getOptimalPosition = () => {
    if (!controlsRef.current) return { x: inlineControlsPosition.x, y: inlineControlsPosition.y };
    
    const rect = controlsRef.current.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    
    let x = inlineControlsPosition.x - (rect.width / 2);
    let y = inlineControlsPosition.y - rect.height - 10;
    
    // Adjust if controls would go off-screen
    if (x < 10) x = 10;
    if (x + rect.width > viewportWidth - 10) x = viewportWidth - rect.width - 10;
    if (y < 10) y = inlineControlsPosition.y + 30; // Show below if no room above
    
    return { x, y };
  };

  const handleAccept = useCallback(() => {
    if (selectedText && activeSuggestions.length > 0) {
      const suggestion = activeSuggestions[0]; // Accept the first active suggestion
      acceptSuggestion(suggestion.id, 'user');
      
      // Apply the suggestion to the editor if controller is available
      if (controller && suggestion.editorChange) {
        controller.applyChange(suggestion.editorChange);
      }
      
      addMessage({
        role: 'assistant',
        content: `✅ Suggestion accepted: "${suggestion.content || selectedText}"`
      });
    } else {
      console.log('Accepting current selection:', selectedText);
    }
    hideInlineControls();
  }, [selectedText, activeSuggestions, acceptSuggestion, controller, addMessage, hideInlineControls]);

  const handleRevise = useCallback(() => {
    if (selectedText) {
      // Create a suggestion for revision
      const suggestion = {
        title: 'Revision Request',
        content: selectedText,
        category: 'revision',
        sectionId: currentSection,
        userId: 'user',
        type: 'revision_request'
      };
      
      addSuggestion(suggestion);
      
      addMessage({
        role: 'user',
        content: `Please help me revise this text: "${selectedText}"`
      });
    }
    hideInlineControls();
  }, [selectedText, currentSection, addSuggestion, addMessage, hideInlineControls]);

  const handleReject = useCallback(() => {
    if (selectedText && activeSuggestions.length > 0) {
      const suggestion = activeSuggestions[0]; // Reject the first active suggestion
      rejectSuggestion(suggestion.id, 'User rejected via inline controls', 'user');
      
      addMessage({
        role: 'assistant',
        content: `❌ Suggestion rejected: "${suggestion.content || selectedText}"`
      });
    } else {
      console.log('Rejecting current selection:', selectedText);
    }
    hideInlineControls();
  }, [selectedText, activeSuggestions, rejectSuggestion, addMessage, hideInlineControls]);

  const handleAskClaude = useCallback(() => {
    if (selectedText) {
      addMessage({
        role: 'user',
        content: `I need help with this section: "${selectedText}". Can you provide suggestions for improvement?`
      });
    }
    hideInlineControls();
  }, [selectedText, addMessage, hideInlineControls]);

  const handleGetSuggestions = useCallback(() => {
    if (selectedText) {
      addMessage({
        role: 'user',
        content: `Please provide specific suggestions to improve this text: "${selectedText}"`
      });
    }
    hideInlineControls();
  }, [selectedText, addMessage, hideInlineControls]);

  const handleCopyText = useCallback(() => {
    if (selectedText) {
      navigator.clipboard.writeText(selectedText).then(() => {
        console.log('Text copied to clipboard');
      }).catch(err => {
        console.error('Failed to copy text:', err);
      });
    }
    hideInlineControls();
  }, [selectedText, hideInlineControls]);

  const handleGetHelp = useCallback(() => {
    if (selectedText) {
      addMessage({
        role: 'user',
        content: `Can you explain best practices for this type of content: "${selectedText}"`
      });
    }
    hideInlineControls();
  }, [selectedText, addMessage, hideInlineControls]);

  const handleQuickImprove = useCallback(() => {
    if (selectedText) {
      // Create a suggestion for quick improvement
      const suggestion = {
        title: 'Quick Improvement',
        content: selectedText,
        category: 'improvement',
        sectionId: currentSection,
        userId: 'user',
        type: 'quick_improve'
      };
      
      addSuggestion(suggestion);
      
      addMessage({
        role: 'user',
        content: `Please quickly improve this text for clarity and professionalism: "${selectedText}"`
      });
    }
    hideInlineControls();
  }, [selectedText, currentSection, addSuggestion, addMessage, hideInlineControls]);

  const handleShowHelp = useCallback(() => {
    setShowHelp(true);
    setIsExpanded(false);
  }, []);

  const handleShowSuggestionHistory = useCallback(() => {
    setShowSuggestionHistory(true);
    setIsExpanded(false);
  }, []);

  const handleGetAnalytics = useCallback(() => {
    const analytics = getSuggestionAnalytics();
    addMessage({
      role: 'assistant',
      content: `📊 Suggestion Analytics:
• Total suggestions: ${analytics.totalSuggestions}
• Accepted: ${analytics.acceptedCount} (${analytics.acceptanceRate.toFixed(1)}%)
• Rejected: ${analytics.rejectedCount}
• Modified: ${analytics.modifiedCount}
• Active suggestions: ${analytics.activeSuggestions}`
    });
    hideInlineControls();
  }, [getSuggestionAnalytics, addMessage, hideInlineControls]);

  const handleModifySuggestion = useCallback(() => {
    if (selectedText && activeSuggestions.length > 0) {
      const suggestion = activeSuggestions[0];
      const modifiedContent = prompt('Enter modified content:', suggestion.content || selectedText);
      
      if (modifiedContent && modifiedContent !== suggestion.content) {
        modifySuggestion(suggestion.id, modifiedContent, 'user');
        
        addMessage({
          role: 'assistant',
          content: `✏️ Suggestion modified: "${modifiedContent}"`
        });
      }
    }
    hideInlineControls();
  }, [selectedText, activeSuggestions, modifySuggestion, addMessage, hideInlineControls]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!selectedText) return;
      
      // Only handle shortcuts when inline controls are visible
      if (inlineControlsPosition.x === 0 && inlineControlsPosition.y === 0) return;
      
      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case 'Enter':
            e.preventDefault();
            handleAccept();
            break;
          case 'e':
            e.preventDefault();
            handleRevise();
            break;
          case 'q':
            e.preventDefault();
            handleAskClaude();
            break;
          case 'Backspace':
            e.preventDefault();
            handleReject();
            break;
          case 'c':
            if (e.shiftKey) {
              e.preventDefault();
              handleCopyText();
            }
            break;
          case 's':
            e.preventDefault();
            handleGetSuggestions();
            break;
          case 'h':
            e.preventDefault();
            handleGetHelp();
            break;
          case 'm':
            e.preventDefault();
            handleModifySuggestion();
            break;
          case 'a':
            e.preventDefault();
            handleGetAnalytics();
            break;
          case 'i':
            e.preventDefault();
            handleQuickImprove();
            break;
          default:
            break;
        }
      }
      
      if (e.key === 'Escape') {
        e.preventDefault();
        hideInlineControls();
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
  }, [selectedText, inlineControlsPosition, handleAccept, handleRevise, handleAskClaude, handleReject, handleCopyText, handleGetSuggestions, handleGetHelp, handleModifySuggestion, handleGetAnalytics, handleQuickImprove, hideInlineControls]);

  const position = getOptimalPosition();

  const primaryActions = [
    {
      id: 'accept',
      icon: Check,
      onClick: handleAccept,
      title: activeSuggestions.length > 0 ? 'Accept suggestion (Ctrl+Enter)' : 'Accept selection (Ctrl+Enter)',
      color: activeSuggestions.length > 0 ? '#10b981' : '#6b7280',
      ariaLabel: activeSuggestions.length > 0 ? 'Accept the current suggestion' : 'Accept the current selection',
      badge: activeSuggestions.length > 0 ? activeSuggestions.length : null
    },
    {
      id: 'revise',
      icon: Edit,
      onClick: handleRevise,
      title: 'Revise with Claude (Ctrl+E)',
      color: '#3b82f6',
      ariaLabel: 'Ask Claude to revise this text'
    },
    {
      id: 'ask',
      icon: MessageCircle,
      onClick: handleAskClaude,
      title: 'Ask Claude about this (Ctrl+Q)',
      color: '#8b5cf6',
      ariaLabel: 'Ask Claude for help with this text'
    },
    {
      id: 'reject',
      icon: X,
      onClick: handleReject,
      title: activeSuggestions.length > 0 ? 'Reject suggestion (Ctrl+Backspace)' : 'Clear selection (Ctrl+Backspace)',
      color: activeSuggestions.length > 0 ? '#ef4444' : '#6b7280',
      ariaLabel: activeSuggestions.length > 0 ? 'Reject the current suggestion' : 'Clear the current selection'
    }
  ];

  const secondaryActions = [
    {
      id: 'suggestions',
      icon: Lightbulb,
      onClick: handleGetSuggestions,
      title: 'Get suggestions (Ctrl+S)',
      color: '#f59e0b',
      ariaLabel: 'Get improvement suggestions for this text'
    },
    {
      id: 'modify',
      icon: Edit,
      onClick: handleModifySuggestion,
      title: 'Modify suggestion (Ctrl+M)',
      color: '#8b5cf6',
      ariaLabel: 'Modify the current suggestion',
      disabled: activeSuggestions.length === 0
    },
    {
      id: 'contextual-help',
      icon: HelpCircle,
      onClick: handleShowHelp,
      title: 'Contextual help',
      color: '#059669',
      ariaLabel: 'Show contextual help for this section'
    },
    {
      id: 'analytics',
      icon: TrendingUp,
      onClick: handleGetAnalytics,
      title: 'Suggestion analytics (Ctrl+A)',
      color: '#3b82f6',
      ariaLabel: 'View suggestion analytics and metrics'
    },
    {
      id: 'history',
      icon: History,
      onClick: handleShowSuggestionHistory,
      title: 'Suggestion history',
      color: '#6b7280',
      ariaLabel: 'View suggestion history and tracking'
    },
    {
      id: 'copy',
      icon: Copy,
      onClick: handleCopyText,
      title: 'Copy text (Ctrl+Shift+C)',
      color: '#6b7280',
      ariaLabel: 'Copy selected text to clipboard'
    },
    {
      id: 'help',
      icon: BookOpen,
      onClick: handleGetHelp,
      title: 'Get help (Ctrl+H)',
      color: '#059669',
      ariaLabel: 'Get help and best practices for this content'
    },
    {
      id: 'improve',
      icon: Zap,
      onClick: handleQuickImprove,
      title: 'Quick improve (Ctrl+I)',
      color: '#dc2626',
      ariaLabel: 'Quickly improve this text'
    }
  ];

  return (
    <div
      ref={controlsRef}
      className="inline-controls enhanced"
      style={{
        left: position.x,
        top: position.y,
      }}
      role="toolbar"
      aria-label="Text editing actions"
      onMouseLeave={() => {
        setIsExpanded(false);
        setHoveredButton(null);
      }}
    >
      {/* Primary actions - always visible */}
      <div className="inline-controls-primary">
        {primaryActions.map((action) => (
          <button
            key={action.id}
            onClick={action.onClick}
            title={action.title}
            className={`inline-control-btn primary ${hoveredButton === action.id ? 'hovered' : ''} ${action.disabled ? 'disabled' : ''}`}
            style={{ color: action.color }}
            onMouseEnter={() => setHoveredButton(action.id)}
            onMouseLeave={() => setHoveredButton(null)}
            aria-label={action.ariaLabel}
            tabIndex={0}
            disabled={action.disabled}
          >
            <action.icon size={14} />
            {action.badge && (
              <span className="inline-control-badge">
                {action.badge}
              </span>
            )}
          </button>
        ))}
        
        {/* Expand button */}
        <button
          className={`inline-control-btn expand ${isExpanded ? 'expanded' : ''}`}
          onClick={() => setIsExpanded(!isExpanded)}
          title="More actions"
          aria-label="Show more actions"
          aria-expanded={isExpanded}
          tabIndex={0}
        >
          <MoreHorizontal size={14} />
        </button>
      </div>

      {/* Secondary actions - shown when expanded */}
      {isExpanded && (
        <div className="inline-controls-secondary" role="group" aria-label="Additional actions">
          {secondaryActions.map((action) => (
            <button
              key={action.id}
              onClick={action.onClick}
              title={action.title}
              className={`inline-control-btn secondary ${hoveredButton === action.id ? 'hovered' : ''} ${action.disabled ? 'disabled' : ''}`}
              style={{ color: action.color }}
              onMouseEnter={() => setHoveredButton(action.id)}
              onMouseLeave={() => setHoveredButton(null)}
              aria-label={action.ariaLabel}
              tabIndex={0}
              disabled={action.disabled}
            >
              <action.icon size={14} />
              {action.badge && (
                <span className="inline-control-badge">
                  {action.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Keyboard shortcuts hint */}
      {hoveredButton && (
        <div className="keyboard-hint" role="tooltip">
          Press Esc to close
        </div>
      )}

      {/* Contextual Help Overlay */}
      {showHelp && (
        <div className="inline-controls-overlay">
          <ContextualHelp
            sectionType={currentSection}
            currentContent={selectedText}
            position="right"
            onClose={() => setShowHelp(false)}
          />
        </div>
      )}

      {/* Suggestion History Overlay */}
      {showSuggestionHistory && (
        <div className="inline-controls-overlay">
          <div className="suggestion-history-popup">
            <div className="suggestion-history-header">
              <h3>Suggestion History</h3>
              <button 
                onClick={() => setShowSuggestionHistory(false)}
                className="close-btn"
                aria-label="Close suggestion history"
              >
                <X size={16} />
              </button>
            </div>
            <div className="suggestion-history-content">
              {activeSuggestions.length > 0 ? (
                <div className="active-suggestions">
                  <h4>Active Suggestions ({activeSuggestions.length})</h4>
                  {activeSuggestions.map((suggestion, index) => (
                    <div key={suggestion.id} className="suggestion-item">
                      <div className="suggestion-content">
                        <strong>{suggestion.title || `Suggestion ${index + 1}`}</strong>
                        <p>{suggestion.content}</p>
                        <small>Category: {suggestion.category} | Created: {new Date(suggestion.timestamp).toLocaleString()}</small>
                      </div>
                      <div className="suggestion-actions">
                        <button 
                          onClick={() => {
                            acceptSuggestion(suggestion.id, 'user');
                            setShowSuggestionHistory(false);
                          }}
                          className="accept-btn"
                          title="Accept this suggestion"
                        >
                          <Check size={12} />
                        </button>
                        <button 
                          onClick={() => {
                            rejectSuggestion(suggestion.id, 'Rejected from history view', 'user');
                            setShowSuggestionHistory(false);
                          }}
                          className="reject-btn"
                          title="Reject this suggestion"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="no-suggestions">
                  <p>No active suggestions for the selected text.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InlineControls;