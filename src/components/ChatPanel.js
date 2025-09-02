import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Loader, Lightbulb } from 'lucide-react';
import useSowStore from '../stores/sowStore';
import BedrockService from '../services/bedrockService';
import SOWDraftingService from '../services/sowDraftingService';
import SuggestionEngine from '../services/SuggestionEngine';
import PreviewController from '../services/PreviewController';

const ChatPanel = ({ 
  sowDraftingMode = false,
  draftingStage = 'greeting',
  onProblemStatement = null,
  onClientInfo = null
}) => {
  const [inputValue, setInputValue] = useState('');
  const [previewCount, setPreviewCount] = useState(0);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [selectedText, setSelectedText] = useState('');
  const [showClarificationButton, setShowClarificationButton] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const messagesEndRef = useRef(null);
  const chatMessagesRef = useRef(null);
  const previewControllerRef = useRef(null);
  const {
    chat: { messages, isLoading },
    addMessage,
    setChatLoading,
    document,
    editor: { controller: editorController }
  } = useSowStore();

  const bedrockService = new BedrockService();
  const suggestionEngine = new SuggestionEngine(bedrockService);

  const scrollToBottom = (force = false) => {
    if (messagesEndRef.current) {
      // Check if user is near the bottom before auto-scrolling
      const chatMessages = messagesEndRef.current.parentElement;
      const isNearBottom = force || (chatMessages.scrollHeight - chatMessages.scrollTop - chatMessages.clientHeight < 100);
      
      if (isNearBottom) {
        messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  useEffect(() => {
    // Always scroll to bottom when messages change
    scrollToBottom(true);
  }, [messages]);

  // Scroll to bottom when loading state changes (when response arrives)
  useEffect(() => {
    if (!isLoading) {
      setTimeout(() => scrollToBottom(true), 100); // Small delay to ensure content is rendered
    }
  }, [isLoading]);

  // Initialize EditorController and update preview count
  useEffect(() => {
    if (editorController) {
      // Set up a periodic update for preview count
      const updatePreviewCount = () => {
        setPreviewCount(editorController.getPendingPreviewCount());
      };
      
      // Initial count update
      updatePreviewCount();
      
      // Update count periodically (every 500ms)
      const interval = setInterval(updatePreviewCount, 500);
      
      return () => {
        clearInterval(interval);
      };
    }
  }, [editorController]);

  // Initialize PreviewController and set it on BedrockService
  useEffect(() => {
    if (editorController) {
      // Initialize PreviewController if not already done
      if (!previewControllerRef.current) {
        previewControllerRef.current = new PreviewController(editorController);
        console.log('✅ Preview mode activated - all changes will show visual feedback');
      }
      
      // Set PreviewController on BedrockService to ensure preview mode is always active
      bedrockService.setPreviewController(previewControllerRef.current);
    }
  }, [editorController, bedrockService]);

  // Handle scroll detection for scroll-to-bottom button
  useEffect(() => {
    const chatMessages = chatMessagesRef.current;
    if (!chatMessages) return;

    const handleScroll = () => {
      const isAtBottom = chatMessages.scrollHeight - chatMessages.scrollTop - chatMessages.clientHeight < 50;
      setShowScrollButton(!isAtBottom && messages.length > 0);
    };

    chatMessages.addEventListener('scroll', handleScroll);
    return () => chatMessages.removeEventListener('scroll', handleScroll);
  }, [messages.length]);

  // Monitor text selection in editor for clarification requests
  useEffect(() => {
    const handleSelectionChange = () => {
      if (editorController) {
        const selected = editorController.getSelectedText();
        setSelectedText(selected);
        setShowClarificationButton(selected.length > 0 && selected.length < 500); // Show for reasonable text lengths
      }
    };

    // Listen for selection changes
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('selectionchange', handleSelectionChange);
      
      return () => {
        if (typeof document !== 'undefined' && document.removeEventListener) {
          document.removeEventListener('selectionchange', handleSelectionChange);
        }
      };
    }
  }, [document, editorController]);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage = {
      role: 'user',
      content: inputValue.trim()
    };

    addMessage(userMessage);
    const userInput = inputValue.trim();
    setInputValue('');

    // Handle SOW drafting mode
    if (sowDraftingMode) {
      if (draftingStage === 'greeting') {
        // User provided problem statement
        onProblemStatement && onProblemStatement(userInput);
        return;
      } else if (draftingStage === 'client_info') {
        // User provided client information
        onClientInfo && onClientInfo(userInput);
        return;
      } else if (draftingStage === 'review') {
        // User wants to modify the generated SOW
        // This will be handled by the regular AI flow below
      }
    }

    setChatLoading(true);

    try {
      // Prepare context for Claude
      const context = {
        documentTitle: document.title,
        currentContent: document.content || [],
        sections: document.sections || [],
        metadata: document.metadata
      };

      // Set up BedrockService with editor controller
      if (editorController) {
        bedrockService.setEditorController(editorController);
      }

      // Use real BedrockService to call Claude
      console.log('🚀 Sending message to Claude via AWS Bedrock...');
      const response = await bedrockService.sendMessage(userMessage.content, context);
      
      // Handle different response types from BedrockService
      let previewIds = [];
      let chatContent = '';
      
      if (response.type === 'edit_command' && response.newContent && editorController) {
        // Check if this should use CriticMarkup
        if (response.useCriticMarkup && editorController.criticMarkupService) {
          console.log('🎨 Applying change as CriticMarkup:', response.criticMarkupType);
          
          try {
            let change = null;
            const criticService = editorController.criticMarkupService;
            
            switch (response.criticMarkupType) {
              case 'insertion':
                change = criticService.addInsertion(
                  response.newContent,
                  null, // Let it determine position
                  response.metadata
                );
                break;
                
              case 'substitution':
                // For substitutions, we need to find the target text first
                if (response.targetText) {
                  const targetRange = editorController.findSection(response.targetText);
                  if (targetRange) {
                    change = criticService.addSubstitution(
                      targetRange,
                      response.newContent,
                      response.metadata
                    );
                  } else {
                    // Fallback to insertion if target not found
                    console.log('🔄 Target not found, using insertion fallback');
                    change = criticService.addInsertion(
                      response.newContent,
                      null,
                      response.metadata
                    );
                  }
                } else {
                  // No target specified, use insertion
                  change = criticService.addInsertion(
                    response.newContent,
                    null,
                    response.metadata
                  );
                }
                break;
                
              case 'deletion':
                if (response.targetText) {
                  const targetRange = editorController.findSection(response.targetText);
                  if (targetRange) {
                    change = criticService.addDeletion(
                      targetRange,
                      response.metadata
                    );
                  } else {
                    console.log('⚠️ Deletion target not found:', response.targetText);
                  }
                }
                break;
                
              default:
                // Default to insertion
                change = criticService.addInsertion(
                  response.newContent,
                  null,
                  response.metadata
                );
            }
            
            if (change) {
              console.log('✅ CriticMarkup change applied:', change.id);
            } else {
              console.warn('⚠️ Failed to apply CriticMarkup change, using fallback');
              
              // Fallback to regular edit
              const result = editorController.executeEditCommand(
                response.editCommand,
                response.targetText,
                response.newContent
              );
              
              if (result && result.success) {
                console.log('✅ Fallback edit successful:', result.operation);
              } else {
                console.error('❌ Both CriticMarkup and fallback failed:', result?.error);
              }
            }
            
          } catch (criticError) {
            console.error('❌ CriticMarkup application failed:', criticError);
            
            // Fallback to regular edit
            try {
              const result = editorController.executeEditCommand(
                response.editCommand,
                response.targetText,
                response.newContent
              );
              
              if (result && result.success) {
                console.log('✅ Fallback edit successful:', result.operation);
              } else {
                console.error('❌ Fallback edit also failed:', result?.error);
              }
            } catch (fallbackError) {
              console.error('❌ Complete failure in edit execution:', fallbackError);
            }
          }
          
        } else {
          // Use regular edit command execution
          console.log('🎯 Executing regular editing command:', response.editCommand);
          
          try {
            const result = editorController.executeEditCommand(
              response.editCommand,
              response.targetText,
              response.newContent
            );
            
            if (result && result.success) {
              console.log('✅ Edit command executed successfully:', result.operation);
            } else {
              console.error('Failed to execute edit command:', result?.error || 'Unknown error');
            }
          } catch (editError) {
            console.error('❌ Edit command execution error:', editError);
          }
        }
        
        chatContent = response.chatComment || 'I\'ve updated your document as requested.';
        
      } else if (response.type === 'section_replace' && response.editorContent && editorController) {
        // Fallback: section replacement
        try {
          console.log('🔄 Using section replacement fallback');
          const result = editorController.insertText('\n\n' + response.editorContent);
          
          if (result && result.success) {
            console.log('✅ Section content inserted');
          }
        } catch (error) {
          console.error('Section replacement error:', error);
        }
        
        chatContent = response.chatComment || 'I\'ve updated the specified section in your document.';
        
      } else if (response.type === 'direct_edit' && response.editorContent && editorController) {
        // Legacy direct edit
        try {
          console.log('🔄 Using direct edit fallback');
          const result = editorController.insertText('\n\n' + response.editorContent);
          
          if (result && result.success) {
            console.log('✅ Direct edit content inserted');
          }
        } catch (error) {
          console.error('Direct edit error:', error);
        }
        
        chatContent = response.chatComment || 'I\'ve made some suggestions to your document.';
        
      } else if (response.type === 'chat_only') {
        // Pure conversational response - no document changes
        chatContent = response.chatComment || response.content || 'How can I help you today?';
      } else if (typeof response === 'string') {
        // Simple string response (conversational)
        chatContent = response;
      } else {
        // Fallback for other response types
        chatContent = response.chatComment || response.content || 'I\'ve processed your request.';
      }
      
      // Add message with preview information
      addMessage({
        role: 'assistant',
        content: chatContent,
        requiresConfirmation: response.requiresConfirmation && previewIds.length > 0,
        previewIds: previewIds,
        changeId: Date.now(),
        proposedChanges: response.proposedChanges || []
      });
      
      console.log('✅ Claude response processed successfully');
    } catch (error) {
      console.error('❌ Error calling Claude via AWS Bedrock:', error);
      addMessage({
        role: 'assistant',
        content: `I apologize, but I encountered an error while processing your request: ${error.message}. Please check your AWS configuration and try again.`
      });
    } finally {
      setChatLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleModifyChanges = (message) => {
    // Create a modify dialog or input for the user to adjust the changes
    const modifyText = prompt('How would you like to modify these changes?', '');
    
    if (modifyText && modifyText.trim()) {
      addMessage({
        role: 'user',
        content: `Please modify the previous suggestion: ${modifyText}`
      });
      
      // Process the modification request
      handleSendMessage();
    }
  };

  const handleAcceptChanges = (message) => {
    if (!editorController) {
      addMessage({
        role: 'system',
        content: '❌ Editor not available. Please refresh the page.'
      });
      return;
    }

    // Handle preview-based changes using EditorController
    if (message.previewIds && message.previewIds.length > 0) {
      let successCount = 0;
      let errorCount = 0;
      
      // Accept all previews associated with this message
      message.previewIds.forEach(previewId => {
        const result = editorController.applyPreviewPermanently(previewId);
        if (result.success) {
          successCount++;
        } else {
          errorCount++;
          console.error('Error accepting preview:', result.error);
        }
      });
      
      addMessage({
        role: 'system',
        content: `✅ Applied ${successCount} change${successCount !== 1 ? 's' : ''}${errorCount > 0 ? `, ${errorCount} failed` : ''}. The changes have been integrated into your document.`
      });
      
      if (successCount > 0) {
        editorController.focus();
      }
    } else {
      // Fallback for legacy messages without preview system
      addMessage({
        role: 'system',
        content: '✅ Changes accepted and applied to your document.'
      });
    }
  };

  const handleRejectChanges = (message) => {
    if (!editorController) {
      addMessage({
        role: 'system',
        content: '❌ Editor not available. Please refresh the page.'
      });
      return;
    }

    // Handle preview-based rejections using EditorController
    if (message.previewIds && message.previewIds.length > 0) {
      let successCount = 0;
      let errorCount = 0;
      
      // Reject all previews associated with this message
      message.previewIds.forEach(previewId => {
        const result = editorController.removePreview(previewId);
        if (result.success) {
          successCount++;
        } else {
          errorCount++;
          console.error('Error rejecting preview:', result.error);
        }
      });
      
      addMessage({
        role: 'system',
        content: `❌ Rejected ${successCount} change${successCount !== 1 ? 's' : ''}${errorCount > 0 ? `, ${errorCount} failed to reject` : ''}. Your original document remains unchanged.`
      });
    } else {
      // Fallback for legacy messages
      addMessage({
        role: 'system',
        content: '❌ Changes rejected. No changes made to the document.'
      });
    }
  };

  const handleClarificationRequest = async (ambiguousText, context) => {
    if (!ambiguousText.trim()) return;

    // Add user message for clarification request
    addMessage({
      role: 'user',
      content: `Please clarify this ambiguous text: "${ambiguousText}"`
    });

    setChatLoading(true);

    try {
      // Highlight the ambiguous text in the editor
      if (editorController) {
        const range = findTextInEditor(ambiguousText);
        if (range) {
          editorController.highlightText(range, { 
            type: 'clarification',
            className: 'claude-clarification-highlight'
          });
        }
      }

      // Get clarification from Claude
      const response = await bedrockService.clarifyRequirements(ambiguousText);
      
      addMessage({
        role: 'assistant',
        content: response.chatComment || response,
        type: 'clarification',
        originalText: ambiguousText,
        clarificationQuestions: response.clarificationQuestions || [],
        suggestedRevisions: response.suggestedRevisions || []
      });
    } catch (error) {
      console.error('Error requesting clarification:', error);
      addMessage({
        role: 'assistant',
        content: 'I encountered an error while analyzing the ambiguous text. Please try again.'
      });
    } finally {
      setChatLoading(false);
    }
  };

  const handleAcceptClarification = (message, selectedRevision) => {
    if (!previewControllerRef.current || !message.originalText) return;

    try {
      // Create a replacement preview for the clarification
      const previewResult = previewControllerRef.current.createPreview(
        selectedRevision,
        'clarification',
        {
          source: 'ai',
          explanation: 'Clarification revision',
          originalContent: message.originalText,
          metadata: {
            clarificationType: 'revision'
          }
        }
      );
      
      if (previewResult.success) {
        // Immediately accept the clarification preview
        const acceptResult = previewControllerRef.current.acceptPreview(previewResult.previewId);
        
        if (acceptResult.success) {
          addMessage({
            role: 'system',
            content: '✅ Clarification accepted. Text has been updated in the document.'
          });
          
          if (editorController) {
            editorController.focus();
          }
        } else {
          addMessage({
            role: 'system',
            content: `❌ Failed to apply clarification: ${acceptResult.error}`
          });
        }
      } else {
        addMessage({
          role: 'system',
          content: `❌ Failed to create clarification preview: ${previewResult.error}`
        });
      }
    } catch (error) {
      console.error('Error accepting clarification:', error);
      addMessage({
        role: 'system',
        content: '❌ Error accepting clarification. Please try again.'
      });
    }
  };

  const handleRejectClarification = (message) => {
    if (!editorController || !message.originalText) return;

    // Remove clarification highlight but keep original text
    const range = findTextInEditor(message.originalText);
    if (range) {
      editorController.removeHighlight(range, 'claude-clarification-highlight');
    }
    
    addMessage({
      role: 'system',
      content: '❌ Clarification rejected. Original text remains unchanged.'
    });
  };

  // Helper function to find text in editor
  const findTextInEditor = (searchText) => {
    if (!editorController) return null;
    
    try {
      const editorText = editorController.getPlainText();
      const index = editorText.indexOf(searchText);
      
      if (index === -1) return null;
      
      // Convert string index to Slate range (simplified)
      const lines = editorText.substring(0, index).split('\n');
      const lineIndex = lines.length - 1;
      const columnIndex = lines[lines.length - 1].length;
      
      const startPoint = { path: [lineIndex, 0], offset: columnIndex };
      const endPoint = { path: [lineIndex, 0], offset: columnIndex + searchText.length };
      
      return { anchor: startPoint, focus: endPoint };
    } catch (error) {
      console.error('Error finding text in editor:', error);
      return null;
    }
  };

  // Generate suggestions for current content
  const handleGenerateSuggestions = async () => {
    if (!editorController) return;

    setShowSuggestions(true);
    setChatLoading(true);

    try {
      const currentContent = editorController.getPlainText();
      const context = {
        documentTitle: document.title,
        sectionType: 'general' // Could be detected from cursor position
      };

      const generatedSuggestions = await suggestionEngine.generateSuggestions(currentContent, context);
      setSuggestions(generatedSuggestions);

      addMessage({
        role: 'assistant',
        content: `I've generated ${generatedSuggestions.length} suggestions to improve your SOW. You can preview and apply them below.`,
        type: 'suggestions',
        suggestions: generatedSuggestions
      });
    } catch (error) {
      console.error('Error generating suggestions:', error);
      addMessage({
        role: 'assistant',
        content: 'I encountered an error while generating suggestions. Please try again.'
      });
    } finally {
      setChatLoading(false);
    }
  };

  // Apply suggestion with preview
  const handleApplySuggestion = async (suggestion) => {
    if (!editorController || !previewControllerRef.current) return;

    try {
      // Create preview using PreviewController
      const previewResult = previewControllerRef.current.createPreview(
        suggestion.text,
        'suggestion',
        {
          source: 'ai',
          explanation: suggestion.explanation,
          metadata: {
            suggestionId: suggestion.id || Date.now(),
            category: suggestion.category,
            score: suggestion.score
          }
        }
      );
      
      if (previewResult.success) {
        addMessage({
          role: 'system',
          content: `💡 Suggestion applied as preview. ${suggestion.explanation}`,
          type: 'suggestion_applied',
          suggestionId: suggestion.id || Date.now(),
          previewId: previewResult.previewId
        });
      } else {
        addMessage({
          role: 'system',
          content: `❌ Failed to apply suggestion: ${previewResult.error}`
        });
      }
    } catch (error) {
      console.error('Error applying suggestion:', error);
      addMessage({
        role: 'system',
        content: '❌ Error applying suggestion. Please try again.'
      });
    }
  };

  // Accept suggestion
  const handleAcceptSuggestion = (suggestionId, previewId) => {
    if (!previewControllerRef.current) return;

    try {
      const result = previewControllerRef.current.acceptPreview(previewId);
      
      if (result.success) {
        addMessage({
          role: 'system',
          content: '✅ Suggestion accepted and applied to document.'
        });
        
        if (editorController) {
          editorController.focus();
        }
      } else {
        addMessage({
          role: 'system',
          content: `❌ Failed to accept suggestion: ${result.error}`
        });
      }
    } catch (error) {
      console.error('Error accepting suggestion:', error);
      addMessage({
        role: 'system',
        content: '❌ Error accepting suggestion. Please try again.'
      });
    }
  };

  // Reject suggestion
  const handleRejectSuggestion = (suggestionId, previewId) => {
    if (!previewControllerRef.current) return;

    try {
      const result = previewControllerRef.current.rejectPreview(previewId);
      
      if (result.success) {
        addMessage({
          role: 'system',
          content: '❌ Suggestion rejected and preview removed.'
        });
      } else {
        addMessage({
          role: 'system',
          content: `❌ Failed to reject suggestion: ${result.error}`
        });
      }
    } catch (error) {
      console.error('Error rejecting suggestion:', error);
      addMessage({
        role: 'system',
        content: '❌ Error rejecting suggestion. Please try again.'
      });
    }
  };

  const handleAcceptAllPending = () => {
    if (!editorController) {
      addMessage({
        role: 'system',
        content: '❌ Editor not available. Please refresh the page.'
      });
      return;
    }

    const result = editorController.acceptAllPreviews();
    
    if (result.success) {
      addMessage({
        role: 'system',
        content: `✅ Applied all ${result.successCount} preview${result.successCount !== 1 ? 's' : ''}.`
      });
      
      if (result.successCount > 0) {
        editorController.focus();
      }
    } else {
      addMessage({
        role: 'system',
        content: `✅ Applied ${result.successCount} previews${result.errorCount > 0 ? `, ${result.errorCount} failed` : ''}.`
      });
    }
  };

  const handleRejectAllPending = () => {
    if (!editorController) {
      addMessage({
        role: 'system',
        content: '❌ Editor not available. Please refresh the page.'
      });
      return;
    }

    const result = editorController.rejectAllPreviews();
    
    if (result.success) {
      addMessage({
        role: 'system',
        content: `❌ Rejected all ${result.successCount} preview${result.successCount !== 1 ? 's' : ''}.`
      });
    } else {
      addMessage({
        role: 'system',
        content: `❌ Rejected ${result.successCount} previews${result.errorCount > 0 ? `, ${result.errorCount} failed to reject` : ''}.`
      });
    }
  };

  // Demo function for replacement previews (Task 10)
  const handleReplacementPreviewDemo = () => {
    if (!editorController) {
      addMessage({
        role: 'system',
        content: '❌ Editor not available. Please refresh the page.'
      });
      return;
    }

    try {
      const currentText = editorController.getPlainText();
      
      if (currentText.trim().length === 0) {
        addMessage({
          role: 'assistant',
          content: `💡 **Replacement Preview Demo**\n\nFirst, type some text in the editor (like "This is a project timeline"), then click this button to see replacement previews in action!\n\nReplacement previews will show:\n• Original text with strikethrough\n• New text highlighted\n• Accept/Reject options`
        });
        return;
      }
      
      // Look for common words to replace as demo
      const replacements = [
        { find: 'project', replace: 'initiative' },
        { find: 'work', replace: 'deliverables' },
        { find: 'client', replace: 'customer' },
        { find: 'requirements', replace: 'specifications' },
        { find: 'timeline', replace: 'schedule' },
        { find: 'duration', replace: 'timeframe' }
      ];
      
      const availableReplacement = replacements.find(r => currentText.toLowerCase().includes(r.find));
      
      if (availableReplacement) {
        // Find the range of the word to replace
        const lowerText = currentText.toLowerCase();
        const index = lowerText.indexOf(availableReplacement.find);
        
        if (index !== -1) {
          // Create a simple range for the first paragraph
          const range = {
            anchor: { path: [0, 0], offset: index },
            focus: { path: [0, 0], offset: index + availableReplacement.find.length }
          };
          
          // Create replacement preview using EditorController
          const result = editorController.replaceTextAsPreview(
            availableReplacement.replace, 
            range, 
            'replacement'
          );
          
          if (result.success) {
            addMessage({
              role: 'assistant',
              content: `🔄 **Replacement Preview Created!**\n\nI've suggested replacing "${availableReplacement.find}" with "${availableReplacement.replace}". Look in the editor to see:\n• Original text with strikethrough\n• New text highlighted\n\nUse the preview controls to accept or reject the change.`,
              type: 'replacement_demo'
            });
          } else {
            addMessage({
              role: 'system',
              content: `❌ Failed to create replacement preview: ${result.error || 'Unknown error'}`
            });
          }
        }
      } else {
        addMessage({
          role: 'assistant',
          content: `💡 **No replaceable words found**\n\nTry typing text with words like "project", "work", "client", "requirements", "timeline", or "duration", then click this button again to see replacement previews in action!`
        });
      }
    } catch (error) {
      console.error('Error creating replacement preview demo:', error);
      addMessage({
        role: 'system',
        content: `❌ Error creating replacement preview demo: ${error.message}`
      });
    }
  };

  return (
    <div className="sidebar-panel">
      <div className="chat-panel">
        <div className="chat-header" style={{ 
          padding: '16px', 
          borderBottom: '1px solid #e2e8f0',
          background: 'white',
          borderRadius: '8px 8px 0 0'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <h3 style={{ 
                margin: 0, 
                display: 'flex', 
                alignItems: 'center', 
                gap: '8px',
                fontSize: '16px',
                fontWeight: '600'
              }}>
                <Bot size={20} />
                Claude Assistant
              </h3>
              <p style={{ 
                margin: '4px 0 0 0', 
                fontSize: '14px', 
                color: '#6b7280' 
              }}>
                Get help with your SOW writing
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {previewCount > 0 && (
                <div style={{ fontSize: '12px', color: '#3b82f6' }}>
                  {previewCount} pending preview{previewCount !== 1 ? 's' : ''}
                  <div style={{ marginTop: '4px', display: 'flex', gap: '4px' }}>
                    <button
                      onClick={handleAcceptAllPending}
                      style={{
                        padding: '2px 6px',
                        backgroundColor: '#10b981',
                        color: 'white',
                        border: 'none',
                        borderRadius: '2px',
                        fontSize: '10px',
                        cursor: 'pointer'
                      }}
                    >
                      Accept All
                    </button>
                    <button
                      onClick={handleRejectAllPending}
                      style={{
                        padding: '2px 6px',
                        backgroundColor: '#ef4444',
                        color: 'white',
                        border: 'none',
                        borderRadius: '2px',
                        fontSize: '10px',
                        cursor: 'pointer'
                      }}
                    >
                      Reject All
                    </button>
                  </div>
                </div>
              )}
              

            </div>
          </div>
        </div>

        <div className="chat-messages" ref={chatMessagesRef} style={{ position: 'relative' }}>
          {showScrollButton && (
            <button
              onClick={() => scrollToBottom(true)}
              style={{
                position: 'absolute',
                bottom: '16px',
                right: '16px',
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                backgroundColor: '#3b82f6',
                color: 'white',
                border: 'none',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                zIndex: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '18px',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.target.style.backgroundColor = '#2563eb';
                e.target.style.transform = 'scale(1.1)';
              }}
              onMouseLeave={(e) => {
                e.target.style.backgroundColor = '#3b82f6';
                e.target.style.transform = 'scale(1)';
              }}
              title="Scroll to bottom"
            >
              ↓
            </button>
          )}
          
          {messages.length === 0 && (
            <div style={{ 
              textAlign: 'center', 
              color: '#6b7280', 
              padding: '40px 20px',
              fontSize: '14px'
            }}>
              <Bot size={48} style={{ margin: '0 auto 16px', opacity: 0.3 }} />
              <p>Hi! I'm Claude, your AI assistant for writing Statements of Work.</p>
              <p>I can help you with:</p>
              <ul style={{ 
                textAlign: 'left', 
                marginTop: '16px',
                paddingLeft: '20px'
              }}>
                <li>Structuring your SOW sections</li>
                <li>Improving clarity and professionalism</li>
                <li>Adding industry best practices</li>
                <li>Reviewing for completeness</li>
              </ul>
            </div>
          )}

          {messages.map((message) => (
            <div
              key={message.id}
              className={`message ${message.role}`}
            >
              <div className="message-header">
                {message.role === 'user' ? (
                  <>
                    <User size={16} style={{ marginRight: '4px' }} />
                    You
                  </>
                ) : (
                  <>
                    <Bot size={16} style={{ marginRight: '4px' }} />
                    Claude
                  </>
                )}
              </div>
              <div className="message-content" style={{ whiteSpace: 'pre-line' }}>
                {message.content}
              </div>
              
              {/* Clarification message UI */}
              {message.type === 'clarification' && (
                <div style={{
                  marginTop: '12px',
                  padding: '12px',
                  backgroundColor: '#fef3c7',
                  border: '1px solid #f59e0b',
                  borderRadius: '6px'
                }}>
                  <div style={{ fontSize: '13px', fontWeight: '600', color: '#92400e', marginBottom: '8px' }}>
                    🔍 Clarification Needed
                  </div>
                  
                  {message.originalText && (
                    <div style={{ fontSize: '12px', color: '#78716c', marginBottom: '8px' }}>
                      <strong>Ambiguous text:</strong> "{message.originalText}"
                    </div>
                  )}
                  
                  {message.clarificationQuestions && message.clarificationQuestions.length > 0 && (
                    <div style={{ marginBottom: '8px' }}>
                      <div style={{ fontSize: '12px', fontWeight: '600', color: '#92400e', marginBottom: '4px' }}>
                        Questions to consider:
                      </div>
                      <ul style={{ fontSize: '12px', color: '#78716c', margin: '0', paddingLeft: '16px' }}>
                        {message.clarificationQuestions.map((question, index) => (
                          <li key={index} style={{ marginBottom: '2px' }}>{question}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {message.suggestedRevisions && message.suggestedRevisions.length > 0 && (
                    <div style={{ marginBottom: '8px' }}>
                      <div style={{ fontSize: '12px', fontWeight: '600', color: '#92400e', marginBottom: '4px' }}>
                        Suggested revisions:
                      </div>
                      {message.suggestedRevisions.map((revision, index) => (
                        <div key={index} style={{ 
                          marginBottom: '4px',
                          padding: '6px',
                          backgroundColor: '#ffffff',
                          border: '1px solid #e5e7eb',
                          borderRadius: '4px',
                          fontSize: '12px'
                        }}>
                          <div style={{ marginBottom: '4px' }}>"{revision}"</div>
                          <button
                            onClick={() => handleAcceptClarification(message, revision)}
                            style={{
                              padding: '2px 8px',
                              backgroundColor: '#10b981',
                              color: 'white',
                              border: 'none',
                              borderRadius: '3px',
                              fontSize: '11px',
                              cursor: 'pointer'
                            }}
                          >
                            Use This
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                    <button
                      onClick={() => handleRejectClarification(message)}
                      style={{
                        padding: '6px 12px',
                        backgroundColor: '#6b7280',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '12px',
                        cursor: 'pointer'
                      }}
                    >
                      Keep Original
                    </button>
                  </div>
                </div>
              )}
              
              {/* Suggestions UI */}
              {message.type === 'suggestions' && message.suggestions && (
                <div style={{
                  marginTop: '12px',
                  padding: '12px',
                  backgroundColor: '#f0f9ff',
                  border: '1px solid #0ea5e9',
                  borderRadius: '6px'
                }}>
                  <div style={{ fontSize: '13px', fontWeight: '600', color: '#0c4a6e', marginBottom: '8px' }}>
                    💡 Suggested Improvements
                  </div>
                  
                  {message.suggestions.slice(0, 5).map((suggestion, index) => (
                    <div key={index} style={{
                      marginBottom: '8px',
                      padding: '8px',
                      backgroundColor: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '4px'
                    }}>
                      <div style={{ fontSize: '12px', marginBottom: '4px' }}>
                        <span style={{ 
                          fontWeight: '600',
                          color: suggestion.type === 'ai' ? '#7c3aed' : 
                                suggestion.type === 'template' ? '#059669' : '#d97706'
                        }}>
                          {suggestion.type.toUpperCase()}
                        </span>
                        <span style={{ marginLeft: '8px', color: '#6b7280' }}>
                          {suggestion.category} • Score: {(suggestion.score || 0).toFixed(2)}
                        </span>
                      </div>
                      
                      <div style={{ fontSize: '12px', color: '#374151', marginBottom: '4px' }}>
                        {suggestion.text.substring(0, 150)}{suggestion.text.length > 150 ? '...' : ''}
                      </div>
                      
                      {suggestion.explanation && (
                        <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '6px' }}>
                          {suggestion.explanation}
                        </div>
                      )}
                      
                      <button
                        onClick={() => handleApplySuggestion(suggestion)}
                        disabled={isLoading}
                        style={{
                          padding: '4px 8px',
                          backgroundColor: '#3b82f6',
                          color: 'white',
                          border: 'none',
                          borderRadius: '3px',
                          fontSize: '11px',
                          cursor: isLoading ? 'not-allowed' : 'pointer',
                          opacity: isLoading ? 0.5 : 1
                        }}
                      >
                        Preview
                      </button>
                    </div>
                  ))}
                  
                  {message.suggestions.length > 5 && (
                    <div style={{ fontSize: '11px', color: '#6b7280', textAlign: 'center', marginTop: '8px' }}>
                      Showing top 5 of {message.suggestions.length} suggestions
                    </div>
                  )}
                </div>
              )}

              {/* Suggestion applied UI */}
              {message.type === 'suggestion_applied' && (
                <div style={{
                  marginTop: '8px',
                  padding: '8px',
                  backgroundColor: '#f0f9ff',
                  border: '1px solid #0ea5e9',
                  borderRadius: '4px'
                }}>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                    <button
                      onClick={() => handleAcceptSuggestion(message.suggestionId, message.previewId)}
                      style={{
                        padding: '6px 12px',
                        backgroundColor: '#10b981',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '12px',
                        cursor: 'pointer'
                      }}
                    >
                      ✅ Accept
                    </button>
                    <button
                      onClick={() => handleRejectSuggestion(message.suggestionId, message.previewId)}
                      style={{
                        padding: '6px 12px',
                        backgroundColor: '#ef4444',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '12px',
                        cursor: 'pointer'
                      }}
                    >
                      ❌ Reject
                    </button>
                  </div>
                </div>
              )}

              {/* Enhanced confirmation UI with preview display */}
              {message.requiresConfirmation && message.type !== 'clarification' && message.type !== 'suggestions' && (
                <div>
                  {/* Show proposed changes preview */}
                  {message.proposedChanges && message.proposedChanges.length > 0 && (
                    <div style={{
                      marginTop: '12px',
                      padding: '12px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '6px'
                    }}>
                      <div style={{ 
                        fontSize: '13px', 
                        fontWeight: '600', 
                        color: '#374151', 
                        marginBottom: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}>
                        🔍 Proposed Changes Preview
                      </div>
                      
                      {message.proposedChanges.map((change, index) => (
                        <div key={index} style={{
                          marginBottom: '8px',
                          padding: '8px',
                          backgroundColor: '#ffffff',
                          border: '1px solid #e5e7eb',
                          borderRadius: '4px'
                        }}>
                          <div style={{ 
                            fontSize: '12px', 
                            fontWeight: '600',
                            color: change.type === 'enhancement' ? '#059669' :
                                  change.type === 'addition' ? '#3b82f6' :
                                  change.type === 'correction' ? '#dc2626' :
                                  change.type === 'template' ? '#7c3aed' : '#6b7280',
                            marginBottom: '4px'
                          }}>
                            {change.type.toUpperCase()}: {change.description}
                          </div>
                          
                          <div style={{
                            fontSize: '11px',
                            color: '#6b7280',
                            backgroundColor: '#f9fafb',
                            padding: '6px',
                            borderRadius: '3px',
                            fontFamily: 'monospace',
                            border: '1px solid #e5e7eb'
                          }}>
                            Preview: {change.preview}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  <div style={{
                    marginTop: '8px',
                    padding: '8px',
                    backgroundColor: '#f0f9ff',
                    border: '1px solid #0ea5e9',
                    borderRadius: '4px',
                    fontSize: '12px',
                    color: '#0c4a6e'
                  }}>
                    💡 <strong>Preview added to editor</strong> - Check the highlighted text above and choose to accept or reject the changes.
                  </div>
                  
                  {/* Show individual editor changes if available */}
                  {message.editorChanges && message.editorChanges.length > 0 && (
                    <div style={{
                      marginTop: '8px',
                      padding: '8px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '4px',
                      fontSize: '12px'
                    }}>
                      <div style={{ fontWeight: '600', marginBottom: '4px', color: '#374151' }}>
                        Detailed changes:
                      </div>
                      {message.editorChanges.map((change, index) => (
                        <div key={index} style={{ 
                          marginBottom: '4px',
                          padding: '4px',
                          backgroundColor: '#ffffff',
                          border: '1px solid #e5e7eb',
                          borderRadius: '3px'
                        }}>
                          <span style={{ 
                            fontWeight: '600',
                            color: change.type === 'insert' ? '#059669' : 
                                  change.type === 'replace' ? '#d97706' :
                                  change.type === 'highlight' ? '#7c3aed' : '#dc2626'
                          }}>
                            {change.type.toUpperCase()}:
                          </span>
                          <span style={{ marginLeft: '4px', color: '#374151' }}>
                            {change.text || `${change.oldText} → ${change.newText}`}
                          </span>
                          {change.reasoning && (
                            <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '2px' }}>
                              {change.reasoning}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  
                  <div className="message-actions" style={{
                    display: 'flex',
                    gap: '8px',
                    marginTop: '12px',
                    padding: '8px',
                    backgroundColor: '#f9fafb',
                    borderRadius: '4px',
                    border: '1px solid #e5e7eb'
                  }}>
                    <button
                      onClick={() => handleAcceptChanges(message)}
                      style={{
                        padding: '8px 16px',
                        backgroundColor: '#10b981',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '13px',
                        cursor: 'pointer',
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      ✅ Accept Changes
                    </button>
                    <button
                      onClick={() => handleRejectChanges(message)}
                      style={{
                        padding: '8px 16px',
                        backgroundColor: '#ef4444',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '13px',
                        cursor: 'pointer',
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      ❌ Reject Changes
                    </button>
                    <button
                      onClick={() => handleModifyChanges(message)}
                      style={{
                        padding: '8px 16px',
                        backgroundColor: '#6b7280',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '13px',
                        cursor: 'pointer',
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      ✏️ Modify
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="message assistant">
              <div className="message-header">
                <Bot size={16} style={{ marginRight: '4px' }} />
                Claude
              </div>
              <div className="message-content" style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '8px' 
              }}>
                <Loader size={16} className="animate-spin" />
                Thinking...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Clarification request button */}
        {showClarificationButton && selectedText && (
          <div style={{
            padding: '8px 16px',
            backgroundColor: '#fef3c7',
            borderTop: '1px solid #f59e0b',
            fontSize: '12px'
          }}>
            <div style={{ marginBottom: '6px', color: '#92400e' }}>
              <strong>Selected text:</strong> "{selectedText.substring(0, 100)}{selectedText.length > 100 ? '...' : ''}"
            </div>
            <button
              onClick={() => handleClarificationRequest(selectedText, { sectionType: 'selected' })}
              disabled={isLoading}
              style={{
                padding: '6px 12px',
                backgroundColor: '#f59e0b',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                fontSize: '12px',
                cursor: isLoading ? 'not-allowed' : 'pointer',
                opacity: isLoading ? 0.5 : 1
              }}
            >
              🔍 Request Clarification
            </button>
          </div>
        )}

        {sowDraftingMode && (
          <div className="sow-drafting-mode-indicator">
            <div className="sow-drafting-mode-header">
              🎯 <strong>SOW Drafting Assistant</strong>
            </div>
            <div className="sow-drafting-mode-info">
              Stage: <code>{draftingStage === 'greeting' ? 'Problem Statement' : 
                           draftingStage === 'client_info' ? 'Client Information' : 
                           draftingStage === 'drafting' ? 'Generating SOW' : 'Review & Refine'}</code>
            </div>
            <div className="sow-drafting-mode-commands">
              {draftingStage === 'greeting' && "Describe your project or challenge"}
              {draftingStage === 'client_info' && "Provide client details and requirements"}
              {draftingStage === 'review' && "Request modifications or ask questions"}
            </div>
          </div>
        )}

        <div className="chat-input">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={sowDraftingMode 
              ? (draftingStage === 'greeting' 
                  ? "Describe your project or problem statement..." 
                  : draftingStage === 'client_info'
                  ? "Provide client name, industry, timeline, budget..."
                  : "Ask for modifications to your SOW...")
              : "Ask Claude for help with your SOW..."
            }
            disabled={isLoading}
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputValue.trim() || isLoading}
            style={{
              opacity: (!inputValue.trim() || isLoading) ? 0.5 : 1,
              cursor: (!inputValue.trim() || isLoading) ? 'not-allowed' : 'pointer'
            }}
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatPanel;