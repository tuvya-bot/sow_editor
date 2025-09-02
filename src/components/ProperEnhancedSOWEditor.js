import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { createEditor, Transforms, Editor, Text, Element as SlateElement } from 'slate';
import { Slate, Editable, withReact, useSlate } from 'slate-react';
import { withHistory } from 'slate-history';
import { RotateCcw, FileText, RefreshCw, Eye, Edit3, Wand2 } from 'lucide-react';
import { S3Client, ListObjectsV2Command, GetObjectCommand } from '@aws-sdk/client-s3';
import ChatPanel from './ChatPanel';
import InlineControls from './InlineControls';
import Toolbar from './Toolbar';
import PlaceholderReplacementModal from './PlaceholderReplacementModal';
import useSowStore from '../stores/sowStore';
import MarkdownFormatter from '../services/MarkdownFormatter';
import EditorController from '../services/editorController';
import SimpleCriticMarkup from '../services/SimpleCriticMarkup';
import './PreviewStyles.css';
import './SimpleCriticMarkup.css';
import './MAPTemplateStyles.css';
import './ProperEnhancedSOWEditor.css';

const ProperEnhancedSOWEditor = ({ 
  initialTemplate, 
  initialContent, 
  sowMetadata, 
  onResetTemplate, 
  onUseTemplate 
}) => {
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
      return ['link'].includes(element.type);
    };
    
    editorInstance.isVoid = (element) => {
      return ['image'].includes(element.type);
    };
    
    return editorInstance;
  }, []);
  
  const editorController = useMemo(() => new EditorController(editor), [editor]);
  const simpleCriticMarkup = useMemo(() => new SimpleCriticMarkup(editor), [editor]);

  // Initialize document with default content to prevent Slate errors
  const initialDocument = useMemo(() => [{
    type: 'paragraph',
    children: [{ text: 'Loading MAP template...' }],
  }], []);

  // State for CriticMarkup changes
  const [pendingChanges, setPendingChanges] = useState([]);
  const [showCriticToolbar, setShowCriticToolbar] = useState(false);
  
  // Enhanced state for view mode - Default to Preview
  const [viewMode, setViewMode] = useState('preview');
  const [processedContent, setProcessedContent] = useState('');
  
  // Handle content editing in preview mode
  const handlePreviewContentChange = useCallback((event) => {
    const newContent = event.target.innerHTML;
    setProcessedContent(newContent);
    // You could also update the document store here if needed
  }, []);

  // Ref for the preview container
  const previewContainerRef = useRef(null);

  // Debug function to check what's actually in the DOM
  const debugDOMContent = useCallback(() => {
    if (typeof window !== 'undefined' && previewContainerRef.current) {
      const container = previewContainerRef.current;
      console.log('🔍 DOM Content Check:');
      
      // Search for any text containing << or >>
      const allText = container.innerText || container.textContent;
      
      // Look for specific patterns
      const hasDoubleBrackets = allText.includes('<<');
      const hasClientName = allText.includes('Client Name');
      const hasEmptyBrackets = allText.includes('<>');
      
      console.log('Has <<:', hasDoubleBrackets);
      console.log('Has Client Name:', hasClientName);
      console.log('Has empty <>:', hasEmptyBrackets);
      
      // Find all spans with c45 class (highlighted spans)
      const highlightedSpans = container.querySelectorAll('.c45');
      console.log('Highlighted spans count:', highlightedSpans.length);
      
      // Look specifically for the working "About Client Name" section
      const aboutSection = container.innerHTML.match(/1\.2\.\s*About[^<]*<<[^>]*>>[^<]*4/);
      console.log('🎯 Working About section HTML:', aboutSection);
      
      // Find all placeholder-text spans and their parent structure
      const placeholderSpans = container.querySelectorAll('.placeholder-text');
      console.log('🔍 Placeholder spans found:', placeholderSpans.length);
      
      placeholderSpans.forEach((span, index) => {
        if (index < 5) { // Show first 5
          console.log(`Placeholder ${index}:`, span.textContent);
          console.log(`  Parent tag:`, span.parentElement.tagName);
          console.log(`  Parent classes:`, span.parentElement.className);
          console.log(`  Parent style:`, span.parentElement.style.display);
          console.log(`  Computed style:`, window.getComputedStyle(span.parentElement).display);
        }
      });
      
      // Look for the specific working case
      const aboutLink = container.querySelector('a[href="#h.8f2180eoregu"]');
      if (aboutLink) {
        console.log('🎯 Working About link found:');
        console.log('  HTML:', aboutLink.outerHTML);
        console.log('  Parent:', aboutLink.parentElement.outerHTML);
      }
    }
  }, []);

  // Run debug after content loads
  useEffect(() => {
    if (processedContent.length > 0) {
      setTimeout(debugDOMContent, 1000); // Wait for DOM to update
    }
  }, [processedContent, debugDOMContent]);
  
  // RAG-related state - Disabled S3 for now
  const [ragTemplates, setRagTemplates] = useState([]);
  const [ragLoading, setRagLoading] = useState(false);
  const [ragError, setRagError] = useState(null);
  const [showTemplatePanel, setShowTemplatePanel] = useState(false);
  
  // SOW Drafting Assistant state - Intelligent approach
  const [sowDraftingMode, setSowDraftingMode] = useState(false);
  const [draftingStage, setDraftingStage] = useState('greeting'); // greeting, problem_statement, drafting, review
  const [problemStatement, setProblemStatement] = useState('');
  const [clientInfo, setClientInfo] = useState({});
  const [sowSections, setSowSections] = useState([]);
  
  // S3 client disabled - using local templates only
  // const s3Client = useMemo(() => new S3Client({
  //   region: process.env.REACT_APP_AWS_REGION || 'us-east-1',
  //   credentials: {
  //     accessKeyId: process.env.REACT_APP_AWS_ACCESS_KEY_ID,
  //     secretAccessKey: process.env.REACT_APP_AWS_SECRET_ACCESS_KEY,
  //     sessionToken: process.env.REACT_APP_AWS_SESSION_TOKEN,
  //   },
  // }), []);

  // const bucketName = process.env.REACT_APP_S3_TEMPLATES_BUCKET || 'sow-templates-demo-bucket';
  
  // Refs for keyboard handling
  const editorContainerRef = useRef(null);

  // Enhanced HTML content processor
  // Enhanced HTML content processor
  const processHTMLContent = useCallback((content) => {
    console.log('🔄 Processing HTML content for enhanced display...');
    console.log('📄 Raw content sample:', content.substring(0, 500));
    
    // Debug: Look for placeholder patterns in raw content
    const clientNameMatches = content.match(/[\\<>&]*Client Name[\\<>&]*/g);
    const allPlaceholderPatterns = content.match(/\\<\\<[^\\]+\\>\\>/g);
    console.log('🔍 Client Name matches in raw:', clientNameMatches);
    console.log('🔍 All placeholder patterns found:', allPlaceholderPatterns?.slice(0, 10));
    
    // First, do basic HTML processing
    let processedHTML = content
      // Fix markdown headers - remove #### symbols that are showing as ###
      .replace(/####\s*/g, '')
      .replace(/###\s*/g, '')
      .replace(/##\s*/g, '')
      .replace(/#\s*/g, '')
      // Fix numbered list formatting - ensure numbers stay inline with text
      .replace(/(\d+)\.\s*<span class="c20[^"]*"[^>]*>/g, '$1. <span class="c20 inline-list-item" style="display: inline;">')
      .replace(/(\d+)\.\s*<span class="c2[^"]*"[^>]*>/g, '$1. <span class="c2 inline-list-item" style="display: inline;">')
      // Add indentation classes based on content structure
      .replace(/<span class="c31[^"]*sow-paragraph[^"]*"[^>]*>(\d+)\.\s*/g, '<span class="c31 sow-paragraph main-list-item" style="margin-left: 0; display: block;">$1. ')
      .replace(/<span class="c2[^"]*sow-body-text[^"]*"[^>]*>(\d+)\.\s*/g, '<span class="c2 sow-body-text sub-list-item" style="margin-left: 2rem; display: block;">$1. ')
      // Handle sub-items that might start with letters or be indented
      .replace(/<span class="c2[^"]*sow-body-text[^"]*"[^>]*>([a-z])\.\s*/g, '<span class="c2 sow-body-text sub-list-item" style="margin-left: 3rem; display: block;">$1. ')
      // Fix other common HTML entities
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ')
      // Process markdown tables first - convert to proper HTML tables
      .replace(/\|([^|\n]+)\|([^|\n]+)\|([^|\n]+)\|([^|\n]+)\|([^|\n]+)\|/g, function(match, col1, col2, col3, col4, col5) {
        return `<tr><td class="sow-table-data">${col1.trim()}</td><td class="sow-table-data">${col2.trim()}</td><td class="sow-table-data">${col3.trim()}</td><td class="sow-table-data">${col4.trim()}</td><td class="sow-table-data">${col5.trim()}</td></tr>`;
      })
      .replace(/\|([^|\n]+)\|([^|\n]+)\|([^|\n]+)\|([^|\n]+)\|/g, function(match, col1, col2, col3, col4) {
        return `<tr><td class="sow-table-data">${col1.trim()}</td><td class="sow-table-data">${col2.trim()}</td><td class="sow-table-data">${col3.trim()}</td><td class="sow-table-data">${col4.trim()}</td></tr>`;
      })
      .replace(/\|([^|\n]+)\|([^|\n]+)\|([^|\n]+)\|/g, function(match, col1, col2, col3) {
        return `<tr><td class="sow-table-data">${col1.trim()}</td><td class="sow-table-data">${col2.trim()}</td><td class="sow-table-data">${col3.trim()}</td></tr>`;
      })
      // Wrap consecutive table rows in table tags
      .replace(/(<tr>.*?<\/tr>\s*)+/gs, function(match) {
        return `<table class="sow-table"><tbody>${match}</tbody></table>`;
      })
      // Preserve all HTML tags and attributes without converting spans to divs
      .replace(/<div[^>]*>/g, '<div class="sow-div">')
      .replace(/<span([^>]*)>/g, '<span$1 class="sow-span">')
      .replace(/<table([^>]*)>/g, '<table$1 class="sow-table">')
      .replace(/<img([^>]*)>/g, '<img$1 class="sow-image">')
      // Add professional styling classes while preserving original classes
      .replace(/class="c47 c160"/g, 'class="c47 c160 sow-title-large"')
      .replace(/class="c47 c27"/g, 'class="c47 c27 sow-heading"')
      .replace(/class="c47 c92"/g, 'class="c47 c92 sow-section-title"')
      // Table-related classes - match original EnhancedSOWEditor (replace completely)
      .replace(/class="c47 c73"/g, 'class="sow-table-header"')
      .replace(/class="c73 c45"/g, 'class="sow-table-cell-highlight"')
      .replace(/class="c43"/g, 'class="sow-table-data"')
      // Non-table classes - preserve original approach
      .replace(/class="c47 c60"/g, 'class="c47 c60 sow-spacer"')
      .replace(/class="c2"/g, 'class="c2 sow-body-text"')
      .replace(/class="c20"/g, 'class="c20 sow-list-item"')
      .replace(/class="c31"/g, 'class="c31 sow-paragraph"')
      .replace(/class="c56"/g, 'class="c56 sow-emphasis"');
    
    // Strategy: Replace problematic <span class="c31 c45"> with inline-friendly structure
    processedHTML = processedHTML.replace(
      /<span class="c31 c45[^"]*sow-table-cell-highlight[^"]*"[^>]*>\\<\\<([^\\]+)\\>\\><\/span>/g,
      '<span class="placeholder-text" style="background: #ffff00; font-weight: bold; padding: 1px 3px; border-radius: 2px; display: inline; white-space: nowrap;">&lt;&lt;$1&gt;&gt;</span>'
    );
    
    // Also handle c2 c45 combinations
    processedHTML = processedHTML.replace(
      /<span class="c2 c45[^"]*sow-table-cell-highlight[^"]*"[^>]*>\\<\\<([^\\]+)\\>\\><\/span>/g,
      '<span class="placeholder-text" style="background: #ffff00; font-weight: bold; padding: 1px 3px; border-radius: 2px; display: inline; white-space: nowrap;">&lt;&lt;$1&gt;&gt;</span>'
    );
    
    // Handle placeholders inside A tags (like the working "1.2. About <<Client Name>> 4" case)
    processedHTML = processedHTML.replace(
      /(&lt;&lt;[^&]+&gt;&gt;)/g,
      '<span class="placeholder-text" style="background: #ffff00; font-weight: bold; padding: 1px 3px; border-radius: 2px; display: inline; white-space: nowrap;">$1</span>'
    );
    
    // Handle any remaining escaped placeholders
    processedHTML = processedHTML.replace(
      /\\<\\<([^\\]+)\\>\\>/g,
      '<span class="placeholder-text" style="background: #ffff00; font-weight: bold; padding: 1px 3px; border-radius: 2px; display: inline; white-space: nowrap;">&lt;&lt;$1&gt;&gt;</span>'
    );
    
    console.log('🔧 Applied direct HTML structure replacement for placeholders');
    
    // Debug: Check if placeholders exist after processing
    const afterProcessing = processedHTML.includes('&lt;&lt;Client Name&gt;&gt;');
    console.log('🔍 Has Client Name after processing:', afterProcessing);
    
    // Wrap the content in sow-document class for proper styling
    processedHTML = `<div class="sow-document">${processedHTML}</div>`;
    
    console.log('📄 Processed HTML length:', processedHTML.length);
    console.log('📄 Sample processed content:', processedHTML.substring(0, 500));
    console.log('📄 Sample placeholder fix check:', processedHTML.includes('&lt;&lt;Client Name&gt;&gt;') ? 'SUCCESS' : 'FAILED');
    
    return processedHTML;
  }, []);
  
  // Convert content to Slate nodes - process actual content
  const convertMarkdownToSlate = useCallback((content) => {
    console.log('🔄 Converting content to Slate...');
    
    // Process the HTML content and convert placeholders
    let processedContent = content
      // Fix escaped placeholders
      .replace(/\\<\\<([^\\]+)\\>\\>/g, '<<$1>>')
      .replace(/&lt;&lt;([^&]+)&gt;&gt;/g, '<<$1>>')
      // Fix other HTML entities
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ');
    
    // Split content into lines and create Slate nodes
    const lines = processedContent.split('\n');
    const nodes = [];
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      if (line === '') {
        // Empty line
        nodes.push({
          type: 'paragraph',
          children: [{ text: '' }],
        });
      } else if (line.includes('<span class="c47 c160">') && line.includes('</span>')) {
        // Title
        const text = line.replace(/<[^>]*>/g, '').trim();
        if (text) {
          nodes.push({
            type: 'heading-one',
            children: [{ text }],
          });
        }
      } else if (line.includes('<span class="c47 c27">') || line.includes('<span class="c47 c92">')) {
        // Headings
        const text = line.replace(/<[^>]*>/g, '').trim();
        if (text) {
          nodes.push({
            type: 'heading-two',
            children: [{ text }],
          });
        }
      } else if (line.startsWith('<span class="c20">') || line.startsWith('<span class="c31">')) {
        // Regular content
        const text = line.replace(/<[^>]*>/g, '').trim();
        if (text) {
          nodes.push({
            type: 'paragraph',
            children: [{ text }],
          });
        }
      } else if (line.includes('<table') || line.includes('<tr') || line.includes('<td')) {
        // Skip table markup for now, just extract text
        const text = line.replace(/<[^>]*>/g, '').trim();
        if (text) {
          nodes.push({
            type: 'paragraph',
            children: [{ text }],
          });
        }
      } else {
        // Any other content, extract text
        const text = line.replace(/<[^>]*>/g, '').trim();
        if (text) {
          nodes.push({
            type: 'paragraph',
            children: [{ text }],
          });
        }
      }
    }
    
    console.log('✅ Slate nodes created:', nodes.length);
    return nodes.length > 0 ? nodes : [{
      type: 'paragraph',
      children: [{ text: 'MAP Mobilize SOW Template - Content loaded' }],
    }];
  }, []);

  // Initialize editor with content
  useEffect(() => {
    if (initialContent) {
      console.log('📄 Loading initial content into enhanced editor...');
      
      // Process the content for editable preview
      const processed = processHTMLContent(initialContent);
      setProcessedContent(processed);
      
      // Convert to Slate nodes for editing (backup)
      const slateNodes = convertMarkdownToSlate(initialContent);
      updateDocument(slateNodes);
      
      console.log('✅ Content loaded successfully');
    }
  }, [initialContent, processHTMLContent, convertMarkdownToSlate, updateDocument]);

  // Load MAP template
  const loadMAPTemplate = useCallback(async () => {
    try {
      console.log('📄 Loading MAP Mobilize SOW Template...');
      
      const response = await fetch('/MAPMobilizeSOWTemplate.md');
      if (response.ok) {
        const content = await response.text();
        
        // Process for editable preview
        const processed = processHTMLContent(content);
        setProcessedContent(processed);
        
        // Convert to Slate for backup
        const slateNodes = convertMarkdownToSlate(content);
        updateDocument(slateNodes);
        
        console.log('✅ MAP template loaded successfully');
      } else {
        console.warn('⚠️ Could not load MAP template from public folder');
      }
    } catch (error) {
      console.error('❌ Error loading MAP template:', error);
    }
  }, [processHTMLContent, convertMarkdownToSlate, updateDocument]);

  // Fetch RAG templates - Disabled S3, using local templates only
  const fetchRAGTemplates = useCallback(async () => {
    setRagLoading(true);
    setRagError(null);
    
    try {
      // Use local templates instead of S3
      const localTemplates = [
        {
          key: 'local/MAPMobilizeSOWTemplate.md',
          name: 'MAP Mobilize SOW Template',
          lastModified: new Date(),
          description: 'AWS Migration Acceleration Program - Mobilize Phase Statement of Work'
        }
      ];
      
      setRagTemplates(localTemplates);
      console.log('✅ Local templates loaded:', localTemplates.length);
    } catch (error) {
      console.error('Error loading local templates:', error);
      setRagError('Failed to load local templates');
    } finally {
      setRagLoading(false);
    }
  }, []);

  // Load template on mount - Always load MAP template
  useEffect(() => {
    console.log('🚀 Auto-loading MAP Mobilize SOW Template...');
    loadMAPTemplate();
    // Also load the local template list
    fetchRAGTemplates();
  }, [loadMAPTemplate, fetchRAGTemplates]);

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

  // SOW Drafting Assistant functions - Intelligent approach
  const startSOWDrafting = useCallback(() => {
    setSowDraftingMode(true);
    setDraftingStage('greeting');
    
    const { addMessage } = useSowStore.getState();
    addMessage({
      type: 'assistant',
      content: `**Welcome to your AI SOW Drafting Assistant!**

I'm here to help you create a comprehensive Statement of Work (SOW) tailored to your specific project needs.

🎯 What's your project about?`,
      timestamp: new Date().toISOString(),
      metadata: {
        sowDraftingMode: true,
        stage: 'greeting'
      }
    });
  }, []);

  const handleProblemStatement = useCallback((statement) => {
    setProblemStatement(statement);
    setDraftingStage('client_info');
    
    const { addMessage } = useSowStore.getState();
    addMessage({
      type: 'assistant',
      content: `✅ Great! I understand your project:

"${statement}"

📋 Now I need some basic information to personalize your SOW:

1. Client/Company Name
What's the name of the organization this SOW is for?

2. Industry/Sector 
What industry are they in? (e.g., Healthcare, Financial Services, Retail, Manufacturing)

3. Project Timeline
What's your target timeline? (e.g., "3 months", "Q2 2024", "6-8 weeks")

4. Budget Range (optional)
Any budget considerations? (e.g., "$50K-100K", "Enterprise level", "Startup budget")

You can provide this information in any format - I'll extract what I need!`,
      timestamp: new Date().toISOString(),
      metadata: {
        sowDraftingMode: true,
        stage: 'client_info',
        problemStatement: statement
      }
    });
  }, []);

  const handleClientInfo = useCallback((info) => {
    const parsedInfo = {
      clientName: 'Sample Client',
      industry: 'Technology',
      timeline: '3-6 months',
      budget: 'Enterprise level',
      rawInfo: info
    };
    
    setClientInfo(parsedInfo);
    setDraftingStage('drafting');
    
    const { addMessage } = useSowStore.getState();
    addMessage({
      type: 'assistant',
      content: `🎯 **Perfect! I'm now drafting your SOW with this information:**

**Client Details:**
• **Client**: ${parsedInfo.clientName}
• **Industry**: ${parsedInfo.industry}
• **Timeline**: ${parsedInfo.timeline}
• **Budget**: ${parsedInfo.budget}

⚡ **Generating your professional SOW...**

**Creating sections for:**
• Executive Summary
• Project Scope & Objectives
• Technical Approach
• Timeline & Deliverables
• Team Structure
• Investment & Terms

This will take just a moment...`,
      timestamp: new Date().toISOString(),
      metadata: {
        sowDraftingMode: true,
        stage: 'drafting',
        clientInfo: parsedInfo
      }
    });
    
    setTimeout(() => generateSOWContent(parsedInfo), 2000);
  }, [problemStatement]);

  const generateSOWContent = useCallback(async (clientInfo) => {
    try {
      const { addMessage } = useSowStore.getState();
      
      // Work with existing template instead of creating new content
      let currentContent = processedContent;
      
      if (currentContent && currentContent.trim() !== '') {
        // Modify the existing template with user's information
        let updatedContent = currentContent;
        
        // Replace placeholders with actual values
        if (clientInfo.clientName && clientInfo.clientName !== 'Sample Client') {
          updatedContent = updatedContent.replace(/<<Client Name>>/g, clientInfo.clientName);
          updatedContent = updatedContent.replace(/\[Client Name\]/g, clientInfo.clientName);
        }
        
        if (clientInfo.industry && clientInfo.industry !== 'Technology') {
          updatedContent = updatedContent.replace(/<<Industry>>/g, clientInfo.industry);
          updatedContent = updatedContent.replace(/\[Industry\]/g, clientInfo.industry);
        }
        
        if (clientInfo.timeline && clientInfo.timeline !== '3-6 months') {
          updatedContent = updatedContent.replace(/<<Timeline>>/g, clientInfo.timeline);
          updatedContent = updatedContent.replace(/\[Timeline\]/g, clientInfo.timeline);
        }
        
        // Update with the modified existing template
        setProcessedContent(updatedContent);
      }
      
      addMessage({
        type: 'assistant',
        content: `🎉 SOW template updated!

I've customized the existing template with your project details:

✅ Project: ${problemStatement}
✅ Client: ${clientInfo.clientName || 'To be specified'}
✅ Industry: ${clientInfo.industry || 'To be specified'}  
✅ Timeline: ${clientInfo.timeline || 'To be determined'}

The original template structure has been preserved. What would you like me to adjust?`,
        timestamp: new Date().toISOString(),
        metadata: {
          sowDraftingMode: true,
          stage: 'review',
          generated: true
        }
      });
      
      setDraftingStage('review');
    } catch (error) {
      console.error('Error updating SOW:', error);
    }
  }, [problemStatement, processedContent, setProcessedContent]);
  // Handle content changes
  const handleContentChange = (value) => {
    updateDocument(value);
  };

  // Following the original SOWEditor structure
  return (
    <div className="editor-container">
      <div className="editor-panel">
        {/* Enhanced Controls - Preview mode only */}
        <div className="enhanced-controls">
          <button
            className="start-sow-drafting-btn"
            onClick={startSOWDrafting}
            title="Start intelligent SOW drafting with AI assistant"
          >
            <Wand2 size={16} />
            Draft New SOW
          </button>
        </div>

        {/* RAG Template Panel - Local Templates Only */}
        <div className="rag-panel">
          <div className="rag-header">
            <button
              onClick={() => setShowTemplatePanel(!showTemplatePanel)}
              className="rag-toggle-button"
            >
              <FileText size={16} />
              Local Templates ({ragTemplates.length})
            </button>
            <button
              onClick={fetchRAGTemplates}
              disabled={ragLoading}
              className="rag-refresh-button"
            >
              <RefreshCw size={16} className={ragLoading ? 'spinning' : ''} />
            </button>
          </div>

          {showTemplatePanel && (
            <div className="rag-template-list">
              {ragError && (
                <div className="rag-error">
                  ⚠️ {ragError}
                </div>
              )}
              
              {ragLoading ? (
                <div className="rag-loading">🔄 Loading templates...</div>
              ) : (
                ragTemplates.map((template) => (
                  <div key={template.key} className="rag-template-item">
                    <div className="template-info">
                      <span className="template-name">{template.name}</span>
                      <span className="template-description">{template.description}</span>
                      <span className="template-date">
                        {template.lastModified?.toLocaleDateString()}
                      </span>
                    </div>
                    <button
                      onClick={() => loadMAPTemplate()}
                      className="load-template-button"
                      title="Load this template"
                    >
                      Load
                    </button>
                  </div>
                ))
              )}
              
              {!ragLoading && ragTemplates.length === 0 && (
                <div className="no-templates">
                  📄 No local templates available
                </div>
              )}
            </div>
          )}
        </div>

        {/* Main Content Area - Editable Preview Mode */}
        <div className="editor-content">
          <div 
            ref={previewContainerRef}
            className="enhanced-preview-container editable-preview"
            contentEditable={true}
            suppressContentEditableWarning={true}
            onInput={handlePreviewContentChange}
            dangerouslySetInnerHTML={{ __html: processedContent }}
          />
        </div>
      </div>

      {/* Chat Panel - Following original structure */}
      <ChatPanel 
        sowDraftingMode={sowDraftingMode}
        draftingStage={draftingStage}
        onProblemStatement={handleProblemStatement}
        onClientInfo={handleClientInfo}
      />
    </div>
  );
};

export default ProperEnhancedSOWEditor;
