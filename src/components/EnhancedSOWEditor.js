import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { createEditor, Transforms, Editor, Text, Element as SlateElement } from 'slate';
import { Slate, Editable, withReact, useSlate } from 'slate-react';
import { withHistory } from 'slate-history';
import { RotateCcw, FileText, RefreshCw, Eye, Edit3 } from 'lucide-react';
import { S3Client, ListObjectsV2Command, GetObjectCommand } from '@aws-sdk/client-s3';
import ChatPanel from './ChatPanel';
import InlineControls from './InlineControls';
import Toolbar from './Toolbar';
import useSowStore from '../stores/sowStore';
import MarkdownFormatter from '../services/MarkdownFormatter';
import EditorController from '../services/editorController';
import SimpleCriticMarkup from '../services/SimpleCriticMarkup';
import './PreviewStyles.css';
import './SimpleCriticMarkup.css';
import './EnhancedSOWEditor.css';

const EnhancedSOWEditor = ({ initialTemplate, initialContent, onResetTemplate }) => {
  const {
    document,
    updateDocument,
    editor: editorState,
    showInlineControls,
    hideInlineControls,
    setEditorController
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
  
  const editorController = useMemo(() => new EditorController(editor), [editor]);
  const simpleCriticMarkup = useMemo(() => new SimpleCriticMarkup(editor), [editor]);

  // Enhanced state for rich content display
  const [viewMode, setViewMode] = useState('preview'); // 'edit', 'preview', 'split'
  const [rawContent, setRawContent] = useState(initialContent || '');
  const [processedContent, setProcessedContent] = useState('');
  const [pendingChanges, setPendingChanges] = useState([]);
  const [showCriticToolbar, setShowCriticToolbar] = useState(false);
  
  // RAG-related state
  const [ragTemplates, setRagTemplates] = useState([]);
  const [ragLoading, setRagLoading] = useState(false);
  const [ragError, setRagError] = useState(null);
  const [showTemplatePanel, setShowTemplatePanel] = useState(false);
  
  // Initialize S3 client for RAG
  const s3Client = useMemo(() => new S3Client({
    region: process.env.REACT_APP_AWS_REGION || 'us-east-1',
    credentials: {
      accessKeyId: process.env.REACT_APP_AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.REACT_APP_AWS_SECRET_ACCESS_KEY,
      sessionToken: process.env.REACT_APP_AWS_SESSION_TOKEN,
    },
  }), []);

  const bucketName = process.env.REACT_APP_S3_TEMPLATES_BUCKET || 'sow-templates-demo-bucket';
  
  // Refs for handling
  const editorContainerRef = useRef(null);
  const previewContainerRef = useRef(null);

  // Enhanced HTML content processor
  const processHTMLContent = useCallback((content) => {
    console.log('🔄 Processing HTML content for enhanced display...');
    
    // Process CSS classes and inline styles without using document.createElement
    const processedHTML = content
      // Preserve all HTML tags and attributes
      .replace(/<div[^>]*>/g, '<div class="sow-div">')
      .replace(/<span([^>]*)>/g, '<span$1 class="sow-span">')
      .replace(/<table([^>]*)>/g, '<table$1 class="sow-table">')
      .replace(/<img([^>]*)>/g, '<img$1 class="sow-image">')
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

  // Convert enhanced markdown/HTML to Slate nodes
  const convertEnhancedContentToSlate = useCallback((content) => {
    console.log('🔄 Converting enhanced content to Slate...');
    
    // For now, create a single rich text node that preserves HTML
    const nodes = [{
      type: 'rich-content',
      htmlContent: content,
      children: [{ text: '' }],
    }];
    
    return nodes;
  }, []);

  // Initialize editor with content
  useEffect(() => {
    if (initialContent) {
      console.log('📄 Loading initial content into enhanced editor...');
      setRawContent(initialContent);
      
      const processed = processHTMLContent(initialContent);
      setProcessedContent(processed);
      
      const slateNodes = convertEnhancedContentToSlate(processed);
      
      // Clear existing content and insert new content
      Transforms.delete(editor, {
        at: {
          anchor: Editor.start(editor, []),
          focus: Editor.end(editor, []),
        },
      });
      
      Transforms.insertNodes(editor, slateNodes, { at: [0] });
      
      // Update store
      updateDocument(slateNodes);
    }
  }, [initialContent, editor, updateDocument, processHTMLContent, convertEnhancedContentToSlate]);

  // Enhanced render element function
  const renderElement = useCallback((props) => {
    const { attributes, children, element } = props;
    
    switch (element.type) {
      case 'rich-content':
        return (
          <div 
            {...attributes} 
            className="rich-content-container"
            dangerouslySetInnerHTML={{ __html: element.htmlContent }}
          />
        );
      
      case 'heading-one':
        return <h1 {...attributes} className="sow-h1">{children}</h1>;
      
      case 'heading-two':
        return <h2 {...attributes} className="sow-h2">{children}</h2>;
      
      case 'heading-three':
        return <h3 {...attributes} className="sow-h3">{children}</h3>;
      
      case 'table':
        return (
          <table {...attributes} className="sow-table-enhanced">
            <tbody>{children}</tbody>
          </table>
        );
      
      case 'table-row':
        return <tr {...attributes}>{children}</tr>;
      
      case 'table-cell':
        return <td {...attributes} className="sow-table-cell">{children}</td>;
      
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
      
      case 'list-item':
        return <li {...attributes} className="sow-list-item">{children}</li>;
      
      case 'bulleted-list':
        return <ul {...attributes} className="sow-bulleted-list">{children}</ul>;
      
      case 'numbered-list':
        return <ol {...attributes} className="sow-numbered-list">{children}</ol>;
      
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

    if (leaf.code) {
      element = <code className="sow-code">{element}</code>;
    }

    // CriticMarkup styling
    if (leaf.criticAddition) {
      element = <span className="critic-addition">{element}</span>;
    }

    if (leaf.criticDeletion) {
      element = <span className="critic-deletion">{element}</span>;
    }

    if (leaf.criticHighlight) {
      element = <span className="critic-highlight">{element}</span>;
    }

    if (leaf.criticComment) {
      element = <span className="critic-comment">{element}</span>;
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

  // Load template from file system
  const loadMAPTemplate = useCallback(async () => {
    try {
      console.log('📄 Loading MAP Mobilize SOW Template...');
      
      // Try to load the local file
      const response = await fetch('/MAPMobilizeSOWTemplate.md');
      if (response.ok) {
        const content = await response.text();
        setRawContent(content);
        
        const processed = processHTMLContent(content);
        setProcessedContent(processed);
        
        const slateNodes = convertEnhancedContentToSlate(processed);
        
        // Clear and insert content
        Transforms.delete(editor, {
          at: {
            anchor: Editor.start(editor, []),
            focus: Editor.end(editor, []),
          },
        });
        
        Transforms.insertNodes(editor, slateNodes, { at: [0] });
        updateDocument(slateNodes);
        
        console.log('✅ MAP template loaded successfully');
      } else {
        console.warn('⚠️ Could not load MAP template from public folder');
      }
    } catch (error) {
      console.error('❌ Error loading MAP template:', error);
    }
  }, [editor, updateDocument, processHTMLContent, convertEnhancedContentToSlate]);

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
            ref={previewContainerRef}
            className="enhanced-preview-container"
            dangerouslySetInnerHTML={{ __html: processedContent }}
          />
        ) : (
          /* Edit Mode - Slate Editor */
          <div className="enhanced-editor-container" ref={editorContainerRef}>
            <Slate
              editor={editor}
              initialValue={document}
              onValueChange={handleContentChange}
            >
              <div className="editor-toolbar-container">
                <Toolbar />
                {showCriticToolbar && (
                  <div className="critic-toolbar">
                    <button
                      onClick={() => simpleCriticMarkup.acceptAllChanges(setPendingChanges)}
                      className="critic-btn accept-all"
                    >
                      Accept All
                    </button>
                    <button
                      onClick={() => simpleCriticMarkup.rejectAllChanges(setPendingChanges)}
                      className="critic-btn reject-all"
                    >
                      Reject All
                    </button>
                  </div>
                )}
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

      {/* Chat Panel */}
      <ChatPanel />
    </div>
  );
};

export default EnhancedSOWEditor;
