import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { createEditor, Transforms, Editor } from 'slate';
import { Slate, Editable, withReact } from 'slate-react';
import { withHistory } from 'slate-history';
import { RotateCcw, FileText, RefreshCw, Eye, Edit3, MessageCircle, X } from 'lucide-react';
import ChatPanel from './ChatPanel';
import InlineControls from './InlineControls';
import Toolbar from './Toolbar';
import useSowStore from '../stores/sowStore';
import './PreviewStyles.css';
import './SimpleCriticMarkup.css';
import './EnhancedSOWEditor.css';

const SimpleEnhancedSOWEditor = ({ initialTemplate, initialContent, onResetTemplate }) => {
  const {
    document,
    updateDocument,
    showInlineControls,
  } = useSowStore();

  const editor = useMemo(() => {
    const editorInstance = withHistory(withReact(createEditor()));
    
    editorInstance.isInline = (element) => {
      return ['link', 'span'].includes(element.type);
    };
    
    editorInstance.isVoid = (element) => {
      return ['image', 'hr'].includes(element.type);
    };
    
    return editorInstance;
  }, []);

  // Enhanced state for rich content display
  const [viewMode, setViewMode] = useState('preview');
  const [rawContent, setRawContent] = useState(initialContent || '');
  const [processedContent, setProcessedContent] = useState('');
  const [showChatPanel, setShowChatPanel] = useState(false);

  // Simple HTML content processor without DOM manipulation
  const processHTMLContent = useCallback((content) => {
    console.log('🔄 Processing HTML content...');
    
    // Simple string-based processing
    let processedHTML = content
      // Add professional styling classes
      .replace(/class="c47 c160"/g, 'class="sow-title-large"')
      .replace(/class="c47 c27"/g, 'class="sow-heading"')
      .replace(/class="c47 c92"/g, 'class="sow-section-title"')
      .replace(/class="c47 c73"/g, 'class="sow-table-header"')
      .replace(/class="c73 c45"/g, 'class="sow-table-cell-highlight"')
      .replace(/class="c47 c60"/g, 'class="sow-spacer"')
      .replace(/class="c2"/g, 'class="sow-body-text"')
      .replace(/class="c20"/g, 'class="sow-list-item"')
      .replace(/class="c31"/g, 'class="sow-paragraph"')
      .replace(/class="c56"/g, 'class="sow-emphasis"')
      .replace(/class="c43"/g, 'class="sow-table-data"');
    
    return processedHTML;
  }, []);

  // Convert content to simple Slate nodes
  const convertContentToSlate = useCallback((content) => {
    console.log('🔄 Converting content to Slate...');
    
    // Create a simple paragraph node with the content
    const nodes = [{
      type: 'paragraph',
      children: [{ text: content.substring(0, 100) + '...' }],
    }];
    
    return nodes;
  }, []);

  // Initialize editor with content
  useEffect(() => {
    if (initialContent) {
      console.log('📄 Loading initial content...');
      setRawContent(initialContent);
      
      const processed = processHTMLContent(initialContent);
      setProcessedContent(processed);
      
      const slateNodes = convertContentToSlate(processed);
      
      // Clear existing content and insert new content
      try {
        Transforms.delete(editor, {
          at: {
            anchor: Editor.start(editor, []),
            focus: Editor.end(editor, []),
          },
        });
        
        Transforms.insertNodes(editor, slateNodes, { at: [0] });
        updateDocument(slateNodes);
      } catch (error) {
        console.warn('Error updating editor content:', error);
      }
    }
  }, [initialContent, editor, updateDocument, processHTMLContent, convertContentToSlate]);

  // Enhanced render element function
  const renderElement = useCallback((props) => {
    const { attributes, children, element } = props;
    
    switch (element.type) {
      case 'heading-one':
        return <h1 {...attributes} className="sow-h1">{children}</h1>;
      
      case 'heading-two':
        return <h2 {...attributes} className="sow-h2">{children}</h2>;
      
      case 'heading-three':
        return <h3 {...attributes} className="sow-h3">{children}</h3>;
      
      case 'image':
        return (
          <div {...attributes} className="sow-image-container">
            <img 
              src={element.url} 
              alt={element.alt || 'Image'} 
              className="sow-image-enhanced"
              style={{
                width: element.width || 'auto',
                height: element.height || 'auto',
                maxWidth: '100%'
              }}
            />
            {element.caption && (
              <div className="sow-image-caption">{element.caption}</div>
            )}
            {children}
          </div>
        );
      
      default:
        return <p {...attributes} className="sow-paragraph">{children}</p>;
    }
  }, []);

  // Enhanced render leaf function
  const renderLeaf = useCallback((props) => {
    const { attributes, children, leaf } = props;
    let element = children;

    if (leaf.bold) {
      element = <strong className="sow-bold">{element}</strong>;
    }

    if (leaf.italic) {
      element = <em className="sow-italic">{element}</em>;
    }

    if (leaf.underline) {
      element = <u className="sow-underline">{element}</u>;
    }

    return <span {...attributes}>{element}</span>;
  }, []);

  // Handle view mode changes
  const handleViewModeChange = (mode) => {
    setViewMode(mode);
  };

  // Handle content changes in edit mode
  const handleContentChange = (value) => {
    updateDocument(value);
  };

  // Toggle chat panel
  const toggleChatPanel = () => {
    setShowChatPanel(!showChatPanel);
  };

  // Load template from file system
  const loadMAPTemplate = useCallback(async () => {
    try {
      console.log('📄 Loading MAP Mobilize SOW Template...');
      
      const response = await fetch('/MAPMobilizeSOWTemplate.md');
      if (response.ok) {
        const content = await response.text();
        setRawContent(content);
        
        const processed = processHTMLContent(content);
        setProcessedContent(processed);
        
        console.log('✅ MAP template loaded successfully');
      } else {
        console.warn('⚠️ Could not load MAP template from public folder');
      }
    } catch (error) {
      console.error('❌ Error loading MAP template:', error);
    }
  }, [processHTMLContent]);

  // Load template on mount if no initial content
  useEffect(() => {
    if (!initialContent) {
      loadMAPTemplate();
    }
  }, [initialContent, loadMAPTemplate]);

  return (
    <div className="enhanced-sow-editor">
      {/* Enhanced Header */}
      <div className="enhanced-editor-header">
        <div className="header-left">
          <h1 className="editor-title">
            <FileText className="title-icon" />
            Enhanced SOW Editor
          </h1>
          {initialTemplate && (
            <span className="template-name">Template: {initialTemplate.name}</span>
          )}
        </div>
        
        <div className="header-controls">
          {/* View Mode Toggle */}
          <div className="view-mode-toggle">
            <button
              className={`mode-btn ${viewMode === 'edit' ? 'active' : ''}`}
              onClick={() => handleViewModeChange('edit')}
              title="Edit Mode"
            >
              <Edit3 size={16} />
              Edit
            </button>
            <button
              className={`mode-btn ${viewMode === 'preview' ? 'active' : ''}`}
              onClick={() => handleViewModeChange('preview')}
              title="Preview Mode"
            >
              <Eye size={16} />
              Preview
            </button>
          </div>
          
          <button
            className="load-template-btn"
            onClick={loadMAPTemplate}
            title="Load MAP Template"
          >
            <RefreshCw size={16} />
            Load MAP Template
          </button>
          
          <button
            className="reset-btn"
            onClick={onResetTemplate}
            title="Choose Different Template"
          >
            <RotateCcw size={16} />
            Reset
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="enhanced-editor-content">
        {viewMode === 'preview' ? (
          /* Preview Mode - Display processed HTML */
          <div 
            className="enhanced-preview-container"
            dangerouslySetInnerHTML={{ __html: processedContent }}
          />
        ) : (
          /* Edit Mode - Slate Editor */
          <div className="enhanced-editor-container">
            <Slate
              editor={editor}
              initialValue={document}
              onValueChange={handleContentChange}
            >
              <div className="editor-toolbar-container">
                <Toolbar />
              </div>
              
              <div className="editor-main">
                <Editable
                  renderElement={renderElement}
                  renderLeaf={renderLeaf}
                  placeholder="Start editing your SOW document..."
                  className="slate-editor-enhanced"
                  onKeyDown={(event) => {
                    // Handle keyboard shortcuts
                    if (event.ctrlKey || event.metaKey) {
                      switch (event.key) {
                        case 'b':
                          event.preventDefault();
                          Editor.addMark(editor, 'bold', true);
                          break;
                        case 'i':
                          event.preventDefault();
                          Editor.addMark(editor, 'italic', true);
                          break;
                        case 'u':
                          event.preventDefault();
                          Editor.addMark(editor, 'underline', true);
                          break;
                      }
                    }
                  }}
                />
              </div>
            </Slate>
            
            {showInlineControls && (
              <InlineControls />
            )}
          </div>
        )}
      </div>

      {/* Chat Panel - Positioned as overlay */}
      <div className={`chat-panel ${showChatPanel ? 'open' : ''}`}>
        <div className="chat-panel-header">
          <h3>AI Assistant</h3>
          <button 
            className="chat-close-btn"
            onClick={toggleChatPanel}
            title="Close Chat"
          >
            <X size={16} />
          </button>
        </div>
        <ChatPanel />
      </div>

      {/* Chat Toggle Button */}
      <button 
        className="chat-toggle-btn"
        onClick={toggleChatPanel}
        title={showChatPanel ? "Close Chat" : "Open AI Assistant"}
      >
        {showChatPanel ? <X size={20} /> : <MessageCircle size={20} />}
      </button>
    </div>
  );
};

export default SimpleEnhancedSOWEditor;
