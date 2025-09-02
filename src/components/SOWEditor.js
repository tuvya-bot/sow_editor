import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { createEditor, Transforms, Editor, Text, Element as SlateElement } from 'slate';
import { Slate, Editable, withReact, useSlate } from 'slate-react';
import { withHistory } from 'slate-history';
import { RotateCcw, FileText, RefreshCw } from 'lucide-react';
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

const SOWEditor = ({ initialTemplate, initialContent, onResetTemplate }) => {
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
    
    // Ensure editor is always editable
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

  // State for CriticMarkup changes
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
  
  // Refs for keyboard handling
  const editorContainerRef = useRef(null);
  
  // Convert markdown content to Slate nodes
  const convertMarkdownToSlate = useCallback((markdown) => {
    console.log('🔄 Converting markdown to Slate...');
    const lines = markdown.split('\n');
    const nodes = [];
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      if (line.trim() === '') {
        nodes.push({
          type: 'paragraph',
          children: [{ text: '' }],
        });
      } else if (line.startsWith('# ')) {
        nodes.push({
          type: 'heading-one',
          children: [{ text: line.replace('# ', '') }],
        });
      } else if (line.startsWith('## ')) {
        nodes.push({
          type: 'heading-two',
          children: [{ text: line.replace('## ', '') }],
        });
      } else if (line.startsWith('### ')) {
        nodes.push({
          type: 'heading-three',
          children: [{ text: line.replace('### ', '') }],
        });
      } else if (line.startsWith('- ')) {
        nodes.push({
          type: 'list-item',
          children: [{ text: line.replace('- ', '') }],
        });
      } else if (line.match(/^!\[([^\]]*)\]\[([^\]]+)\](.*)$/)) {
        // Parse reference-style images: ![alt text][reference]
        console.log(`📷 Processing reference image at line ${i}:`, line.substring(0, 50));
        const match = line.match(/^!\[([^\]]*)\]\[([^\]]+)\](.*)$/);
        const alt = match[1] || 'Image';
        const reference = match[2];
        const captionText = match[3].trim();
        
        // Look for the reference definition in the remaining lines
        let imageUrl = null;
        for (let j = i + 1; j < lines.length; j++) {
          const refMatch = lines[j].match(new RegExp(`^\\[${reference}\\]:\\s*<?(data:image\\/[^;]+;base64,[A-Za-z0-9+/=]+|https?:\\/\\/[^\\s>]+)>?`));
          if (refMatch) {
            imageUrl = refMatch[1];
            break;
          }
        }
        
        if (imageUrl) {
          nodes.push({
            type: 'image',
            url: imageUrl,
            alt: alt,
            caption: captionText,
            children: [{ text: '' }], // Required for Slate
          });
        } else {
          // If reference not found, treat as regular paragraph
          nodes.push({
            type: 'paragraph',
            children: [{ text: line }],
          });
        }
      } else if (line.match(/^!\[([^\]]*)\]\(([^)]+)\)(.*)$/)) {
        // Parse Markdown image: ![alt text](url) optional caption
        const match = line.match(/^!\[([^\]]*)\]\(([^)]+)\)(.*)$/);
        const alt = match[1] || 'Image';
        const url = match[2];
        const captionText = match[3].trim();
        
        // Check if next line is a caption (starts with *)
        let caption = captionText;
        if (!caption && i + 1 < lines.length && lines[i + 1].trim().match(/^\*(.+)\*$/)) {
          caption = lines[i + 1].trim().replace(/^\*(.+)\*$/, '$1');
          i++; // Skip the caption line
        }
        
        nodes.push({
          type: 'image',
          url: url,
          alt: alt,
          caption: caption,
          children: [{ text: '' }], // Required for Slate
        });
      } else if (line.match(/^\[([^\]]+)\]:\s*<?(data:image\/[^;]+;base64,[A-Za-z0-9+/=]+|https?:\/\/[^\s>]+)>?(.*)$/)) {
        // Skip reference definitions - they are used by reference-style images above
        // Don't create a node for these lines
        continue;
      } else if (line.trim().match(/^<img\s+[^>]*src\s*=\s*["']([^"']+)["'][^>]*>/i)) {
        // Parse HTML image tags
        const match = line.match(/src\s*=\s*["']([^"']+)["']/i);
        const altMatch = line.match(/alt\s*=\s*["']([^"']+)["']/i);
        
        if (match) {
          const url = match[1];
          const alt = altMatch ? altMatch[1] : 'Image';
          
          // Look for caption in next line
          let caption = '';
          if (i + 1 < lines.length && lines[i + 1].trim().match(/^<br><em>(.+)<\/em>$/)) {
            caption = lines[i + 1].trim().replace(/^<br><em>(.+)<\/em>$/, '$1');
            i++; // Skip the caption line
          }
          
          nodes.push({
            type: 'image',
            url: url,
            alt: alt,
            caption: caption,
            children: [{ text: '' }],
          });
        } else {
          // If we can't parse the HTML, treat as regular paragraph
          nodes.push({
            type: 'paragraph',
            children: [{ text: line }],
          });
        }
      } else if (line.trim().match(/^<table/i)) {
        // Parse HTML tables
        console.log(`📊 Processing HTML table at line ${i}:`, line.substring(0, 50));
        const tableLines = [];
        let currentLine = i;
        
        // Collect all lines until </table>
        while (currentLine < lines.length) {
          tableLines.push(lines[currentLine]);
          if (lines[currentLine].trim().match(/<\/table>/i)) {
            break;
          }
          currentLine++;
        }
        
        if (tableLines.length > 0) {
          console.log(`📊 Found HTML table with ${tableLines.length} lines`);
          const tableHTML = tableLines.join('\n');
          
          // Simple HTML table parsing - create a basic table structure
          // This is a simplified parser - for complex tables, you might want a proper HTML parser
          const rows = tableHTML.match(/<tr[^>]*>.*?<\/tr>/gis) || [];
          
          if (rows.length > 0) {
            const tableChildren = [];
            let hasHeader = false;
            
            const parsedRows = rows.map((rowHTML, index) => {
              const isHeaderRow = rowHTML.includes('<th') || index === 0;
              if (isHeaderRow) hasHeader = true;
              
              const cells = rowHTML.match(/<t[hd][^>]*>.*?<\/t[hd]>/gis) || [];
              const cellNodes = cells.map(cellHTML => {
                const cellText = cellHTML.replace(/<[^>]*>/g, '').trim();
                return {
                  type: 'table-cell',
                  header: isHeaderRow,
                  children: [{ text: cellText }]
                };
              });
              
              return {
                type: 'table-row',
                rowIndex: isHeaderRow ? 0 : index - (hasHeader ? 1 : 0),
                header: isHeaderRow,
                children: cellNodes
              };
            });
            
            if (hasHeader && parsedRows.length > 0) {
              tableChildren.push({
                type: 'table-head',
                children: [parsedRows[0]]
              });
              
              if (parsedRows.length > 1) {
                tableChildren.push({
                  type: 'table-body',
                  children: parsedRows.slice(1)
                });
              }
            } else {
              tableChildren.push({
                type: 'table-body',
                children: parsedRows
              });
            }
            
            nodes.push({
              type: 'table',
              children: tableChildren
            });
            
            // Skip the processed lines
            i = currentLine;
          } else {
            nodes.push({
              type: 'paragraph',
              children: [{ text: line }],
            });
          }
        }
      } else if (line.trim().match(/^\|.*\|$/)) {
        // Parse Markdown tables
        console.log(`📊 Processing Markdown table at line ${i}:`, line.substring(0, 50));
        const tableRows = [];
        let currentLine = i;
        
        // Collect all table rows
        while (currentLine < lines.length && lines[currentLine].trim().match(/^\|.*\|$/)) {
          const row = lines[currentLine].trim();
          // Skip separator rows (like |---|---|)
          if (!row.match(/^\|[\s\-\|:]+\|$/)) {
            tableRows.push(row);
          }
          currentLine++;
        }
        
        if (tableRows.length > 0) {
          console.log(`📊 Found Markdown table with ${tableRows.length} rows`);
          const tableChildren = [];
          let isFirstRow = true;
          
          // Create table head and body
          const headerRow = tableRows[0];
          const bodyRows = tableRows.slice(1);
          
          // Parse header row
          if (headerRow) {
            const headerCells = headerRow.split('|').slice(1, -1).map(cell => cell.trim());
            const headerRowNode = {
              type: 'table-row',
              children: headerCells.map(cellText => ({
                type: 'table-cell',
                header: true,
                children: [{ text: cellText }]
              }))
            };
            
            tableChildren.push({
              type: 'table-head',
              children: [headerRowNode]
            });
          }
          
          // Parse body rows
          if (bodyRows.length > 0) {
            const bodyRowNodes = bodyRows.map((row, index) => {
              const cells = row.split('|').slice(1, -1).map(cell => cell.trim());
              return {
                type: 'table-row',
                rowIndex: index,
                children: cells.map(cellText => ({
                  type: 'table-cell',
                  header: false,
                  children: [{ text: cellText }]
                }))
              };
            });
            
            tableChildren.push({
              type: 'table-body',
              children: bodyRowNodes
            });
          }
          
          nodes.push({
            type: 'table',
            children: tableChildren
          });
          
          // Skip the processed lines
          i = currentLine - 1;
        } else {
          nodes.push({
            type: 'paragraph',
            children: [{ text: line }],
          });
        }
      } else {
        nodes.push({
          type: 'paragraph',
          children: [{ text: line }],
        });
      }
    }
    
    const result = nodes.length > 0 ? nodes : [{ type: 'paragraph', children: [{ text: '' }] }];
    
    console.log('✅ Markdown conversion complete. First 10 nodes:');
    result.slice(0, 10).forEach((node, index) => {
      console.log(`  ${index}: ${node.type} - ${node.children?.[0]?.text?.substring(0, 30) || node.url || node.alt || 'no content'}`);
    });
    
    return result;
  }, []);

  // Initialize editor content based on template or default
  const getInitialValue = useCallback(() => {
    if (initialContent) {
      return convertMarkdownToSlate(initialContent);
    }
    
    return [
      {
        type: 'paragraph',
        children: [{ text: 'Start writing your Statement of Work...' }],
      },
    ];
  }, [initialContent, convertMarkdownToSlate]);

  const [value, setValue] = useState(getInitialValue());

  // Debug editor state
  useEffect(() => {
    console.log('Editor value updated:', value?.length || 0, 'nodes');
  }, [value]);

  // Ensure editor is always focusable and editable
  useEffect(() => {
    const ensureEditable = () => {
      try {
        if (editorContainerRef.current) {
          const editorElement = editorContainerRef.current.querySelector('[data-slate-editor]');
          if (editorElement) {
            editorElement.contentEditable = true;
            editorElement.style.pointerEvents = 'auto';
            editorElement.style.userSelect = 'text';
            editorElement.style.webkitUserSelect = 'text';
            editorElement.removeAttribute('readonly');
            editorElement.removeAttribute('disabled');
          }
        }
      } catch (error) {
        console.warn('Could not ensure editor is editable:', error);
      }
    };

    // Run immediately and then periodically
    ensureEditable();
    const interval = setInterval(ensureEditable, 1000);
    
    return () => clearInterval(interval);
  }, []);

  // Handle keyboard events for table navigation
  const handleKeyDown = useCallback((event) => {
    const { selection } = editor;
    
    if (selection && event.key === 'Tab') {
      const [match] = Editor.nodes(editor, {
        match: n => !Editor.isEditor(n) && SlateElement.isElement(n) && n.type === 'table-cell',
      });
      
      if (match) {
        event.preventDefault();
        
        // Find the current table cell and navigate to next/previous
        const [, cellPath] = match;
        const [tableMatch] = Editor.nodes(editor, {
          at: cellPath,
          match: n => !Editor.isEditor(n) && SlateElement.isElement(n) && n.type === 'table',
        });
        
        if (tableMatch) {
          const [table, tablePath] = tableMatch;
          
          // Get all table cells
          const cells = [];
          for (const [child, childPath] of Editor.nodes(editor, {
            at: tablePath,
            match: n => !Editor.isEditor(n) && SlateElement.isElement(n) && n.type === 'table-cell',
          })) {
            cells.push(childPath);
          }
          
          // Find current cell index
          const currentIndex = cells.findIndex(path => 
            path.length === cellPath.length && 
            path.every((segment, i) => segment === cellPath[i])
          );
          
          if (currentIndex !== -1) {
            let nextIndex;
            if (event.shiftKey) {
              // Shift+Tab: go to previous cell
              nextIndex = currentIndex > 0 ? currentIndex - 1 : cells.length - 1;
            } else {
              // Tab: go to next cell
              nextIndex = currentIndex < cells.length - 1 ? currentIndex + 1 : 0;
            }
            
            // Move to the next/previous cell
            const nextCellPath = cells[nextIndex];
            Transforms.select(editor, Editor.start(editor, nextCellPath));
          }
        }
      }
    }
  }, [editor]);

  // Legacy state for backward compatibility
  const [showChangeNotification, setShowChangeNotification] = useState(false);

  // Monitor for CriticMarkup changes
  useEffect(() => {
    if (simpleCriticMarkup) {
      const checkForChanges = () => {
        const changes = simpleCriticMarkup.getPendingChanges();
        console.log('🔍 CriticMarkup changes found:', changes.length);
        
        // Only update if the number of changes actually changed
        if (changes.length !== pendingChanges.length) {
          console.log('📊 Change count updated:', pendingChanges.length, '->', changes.length);
          setPendingChanges([...changes]); // Create new array to force re-render
          setShowCriticToolbar(changes.length > 0);
          
          if (changes.length > 0) {
            console.log('📊 Showing CriticMarkup toolbar with', changes.length, 'changes');
          } else {
            console.log('📊 Hiding CriticMarkup toolbar - no pending changes');
          }
        }
      };
      
      // Check immediately and then periodically
      checkForChanges();
      const interval = setInterval(checkForChanges, 2000); // Reduced frequency
      return () => clearInterval(interval);
    }
  }, [simpleCriticMarkup, pendingChanges.length]); // Only depend on length, not full array

  // CriticMarkup toolbar actions
  const handleAcceptAllChanges = () => {
    if (simpleCriticMarkup) {
      const result = simpleCriticMarkup.acceptAll();
      console.log('✅ Accepted all changes:', result);
      
      // Force immediate state update
      setPendingChanges([]);
      setShowCriticToolbar(false);
      
      // Double-check after a delay
      setTimeout(() => {
        const remaining = simpleCriticMarkup.getPendingChanges();
        if (remaining.length === 0) {
          setPendingChanges([]);
          setShowCriticToolbar(false);
          console.log('✅ Confirmed all changes cleared');
        } else {
          console.warn('⚠️ Some changes still pending after accept:', remaining.length);
          setPendingChanges([...remaining]);
          setShowCriticToolbar(true);
        }
      }, 500);
    }
  };

  const handleRejectAllChanges = () => {
    if (simpleCriticMarkup) {
      const result = simpleCriticMarkup.rejectAll();
      console.log('❌ Rejected all changes:', result);
      
      // Force immediate state update
      setPendingChanges([]);
      setShowCriticToolbar(false);
      
      // Double-check after a delay
      setTimeout(() => {
        const remaining = simpleCriticMarkup.getPendingChanges();
        if (remaining.length === 0) {
          setPendingChanges([]);
          setShowCriticToolbar(false);
          console.log('✅ Confirmed all changes cleared');
        } else {
          console.warn('⚠️ Some changes still pending after reject:', remaining.length);
          setPendingChanges([...remaining]);
          setShowCriticToolbar(true);
        }
      }, 500);
    }
  };

  const handleAcceptChange = (changeId) => {
    if (simpleCriticMarkup) {
      simpleCriticMarkup.acceptChange(changeId);
      
      // Update state immediately
      setTimeout(() => {
        const remaining = simpleCriticMarkup.getPendingChanges();
        setPendingChanges([...remaining]);
        setShowCriticToolbar(remaining.length > 0);
        console.log('✅ Updated after accepting change:', remaining.length, 'remaining');
      }, 100);
    }
  };

  const handleRejectChange = (changeId) => {
    if (simpleCriticMarkup) {
      simpleCriticMarkup.rejectChange(changeId);
      
      // Update state immediately
      setTimeout(() => {
        const remaining = simpleCriticMarkup.getPendingChanges();
        setPendingChanges([...remaining]);
        setShowCriticToolbar(remaining.length > 0);
        console.log('❌ Updated after rejecting change:', remaining.length, 'remaining');
      }, 100);
    }
  };

  // Clean up malformed markup
  const handleCleanupMarkup = () => {
    if (editorController) {
      // First try the regular cleanup
      const result = editorController.cleanupMalformedMarkup();
      
      // If that doesn't work, try aggressive cleanup
      if (!result.success || !result.cleaned) {
        console.log('🔥 Trying aggressive cleanup...');
        
        try {
          const fullText = editorController.getPlainText();
          
          // Aggressively remove all markup patterns
          let cleanedText = fullText
            .replace(/\{\+\+(.+?)\+\+\}/g, '$1')           // {++text++} -> text
            .replace(/\{--(.+?)--\}/g, '')                 // {--text--} -> (remove)
            .replace(/\{~~(.+?)~>(.+?)~~\}/g, '$2')        // {~~old~>new~~} -> new
            .replace(/\{>>(.+?)<<\}/g, '')                 // {>>comment<<} -> (remove)
            .replace(/\[\*\*[^*]*?\*\*\]/g, '')            // [**anything**] -> (remove)
            .replace(/\*\*[^*]*?\*\*/g, '')                // **anything** -> (remove)
            .replace(/\(#[^)]+\)/g, '')                    // (#links) -> (remove)
            .replace(/\\\./g, '.')                         // \. -> .
            .replace(/\n{3,}/g, '\n\n')                    // Multiple newlines
            .trim();
          
          if (cleanedText !== fullText) {
            // Replace entire document content
            const fullRange = Editor.range(editor, []);
            Transforms.select(editor, fullRange);
            Transforms.delete(editor);
            
            // Insert cleaned text
            const lines = cleanedText.split('\n');
            const nodes = lines.map(line => ({
              type: 'paragraph',
              children: [{ text: line || '' }]
            }));
            
            Transforms.insertNodes(editor, nodes.length > 0 ? nodes : [{
              type: 'paragraph',
              children: [{ text: '' }]
            }]);
            
            console.log('✅ Aggressive cleanup completed');
          }
          
        } catch (cleanupError) {
          console.error('Aggressive cleanup failed:', cleanupError);
        }
      }
      
      // Also clean up any orphaned CriticMarkup styling
      if (simpleCriticMarkup) {
        // SimpleCriticMarkup doesn't need cleanup - it's simpler
        const remaining = simpleCriticMarkup.getPendingChanges();
        setPendingChanges(remaining);
        setShowCriticToolbar(remaining.length > 0);
      }
    }
  };

  const renderElement = useCallback((props) => <Element {...props} />, []);
  const renderLeaf = useCallback((props) => {
    const { attributes, children, leaf } = props;
    
    // Handle CriticMarkup styling
    if (leaf.criticMarkup) {
      // If we have pendingChanges and a changeId, check if it's still active
      if (leaf.changeId && pendingChanges.length > 0) {
        const isActiveChange = pendingChanges.some(change => change.id === leaf.changeId);
        
        if (!isActiveChange) {
          // Change has been accepted/rejected, render as normal text
          return <span {...attributes}>{children}</span>;
        }
      }
      
      // Render active CriticMarkup styling
      console.log('🎨 Rendering CriticMarkup leaf:', leaf.changeId || 'no-id');
      
      return (
        <span 
          {...attributes} 
          data-critic-markup="true"
          data-critic-style={leaf.criticStyle}
          data-change-id={leaf.changeId}
          data-change-type={leaf.changeType}
          title={`${leaf.changeType}: ${leaf.changeId || 'unknown'}`}
        >
          {children}
        </span>
      );
    }
    
    // Legacy AI change highlighting (keep for backward compatibility)
    if (leaf.aiChange) {
      return (
        <span 
          {...attributes} 
          data-ai-change="true"
          data-change-id={leaf.changeId}
          data-change-type={leaf.changeType}
          data-change-highlight={leaf.changeHighlight}
          style={{
            backgroundColor: leaf.changeType === 'suggestion' ? '#dbeafe' : 
                           leaf.changeType === 'replacement' ? '#fef3c7' : 
                           leaf.changeType === 'clarification' ? '#ecfdf5' : '#fef3c7',
            borderLeft: leaf.changeType === 'suggestion' ? '3px solid #3b82f6' : 
                       leaf.changeType === 'replacement' ? '3px solid #f59e0b' : 
                       leaf.changeType === 'clarification' ? '3px solid #10b981' : '3px solid #f59e0b',
            borderRadius: '3px',
            padding: '2px 4px',
            margin: '0 1px'
          }}
        >
          {children}
        </span>
      );
    }
    
    return <Leaf {...props} />;
  }, [pendingChanges]);

  // RAG Functions - Fetch templates from S3
  const fetchRAGTemplates = async () => {
    try {
      setRagLoading(true);
      setRagError(null);

      console.log('🔍 RAG: Fetching templates from S3...');
      
      const command = new ListObjectsV2Command({
        Bucket: bucketName,
        Prefix: 'templates/',
        Delimiter: '/'
      });

      const response = await s3Client.send(command);
      
      if (!response.Contents) {
        throw new Error('No templates found in S3');
      }

      const templateList = response.Contents
        .filter(obj => !obj.Key.endsWith('/')) // Skip folder markers
        .map(obj => ({
          key: obj.Key,
          name: obj.Key.replace('templates/', '').replace('.md', ''),
          displayName: formatTemplateName(obj.Key.replace('templates/', '').replace('.md', '')),
          size: obj.Size,
          lastModified: obj.LastModified
        }));

      setRagTemplates(templateList);
      console.log(`✅ RAG: Found ${templateList.length} templates`);
      
    } catch (err) {
      console.error('❌ RAG Error fetching templates:', err);
      setRagError(`Failed to fetch templates: ${err.message}`);
    } finally {
      setRagLoading(false);
    }
  };

  // Load template content from S3 and insert into editor
  const loadRAGTemplate = async (template) => {
    try {
      setRagLoading(true);
      setRagError(null);

      console.log(`📄 RAG: Loading template: ${template.displayName}`);

      const command = new GetObjectCommand({
        Bucket: bucketName,
        Key: template.key
      });

      const response = await s3Client.send(command);
      const rawContent = await response.Body.transformToString();
      
      // 🎨 Apply automatic formatting fixes
      console.log('🔧 Applying automatic formatting fixes...');
      const formattedContent = MarkdownFormatter.formatMarkdown(rawContent);
      
      // Log what changes were made
      const changes = MarkdownFormatter.detectChanges(rawContent, formattedContent);
      if (changes.length > 0) {
        console.log('✅ Applied formatting improvements:', changes.join(', '));
      }
      
      // Convert formatted markdown content to Slate nodes
      const newValue = convertMarkdownToSlate(formattedContent);
      setValue(newValue);
      
      // Update document in store
      updateDocument({ 
        content: newValue,
        template: {
          id: template.name,
          name: template.displayName,
          description: `RAG template loaded from S3: ${template.key}`
        },
        title: template.displayName
      });
      
      console.log('✅ RAG: Template loaded and formatted successfully');
      setShowTemplatePanel(false);
      
    } catch (err) {
      console.error('❌ RAG Error loading template:', err);
      setRagError(`Failed to load template: ${err.message}`);
    } finally {
      setRagLoading(false);
    }
  };

  // Format template name for display
  const formatTemplateName = (fileName) => {
    return fileName
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase())
      .trim();
  };

  // Make editor controller available to other components via store
  useEffect(() => {
    setEditorController(editorController);
    
    // Connect SimpleCriticMarkup to EditorController
    editorController.setSimpleCriticMarkup(simpleCriticMarkup);
    
    console.log('✅ EditorController set and SimpleCriticMarkup connected');
  }, [editorController, setEditorController, simpleCriticMarkup]);

  // Update editor content when template changes
  useEffect(() => {
    if (initialContent) {
      const newValue = getInitialValue();
      setValue(newValue);
      
      // Update document in store
      updateDocument({ 
        content: newValue,
        template: initialTemplate,
        title: initialTemplate?.name || 'Statement of Work'
      });
    }
  }, [initialContent, initialTemplate, updateDocument]);

  // Load RAG templates on mount
  useEffect(() => {
    fetchRAGTemplates();
  }, []);

  // Debug document structure
  const debugDocumentStructure = useCallback((nodes, label = "Document") => {
    console.log(`🔍 ${label} structure:`, nodes?.slice(0, 10)?.map((node, index) => ({
      index,
      type: node.type,
      text: node.children?.[0]?.text?.substring(0, 50) || 'no text',
      url: node.url,
      alt: node.alt
    })));
  }, []);

  const handleChange = useCallback((newValue) => {
    console.log('Editor change detected:', newValue.length, 'nodes');
    
    // Debug first few nodes to track order
    if (newValue.length > 0) {
      debugDocumentStructure(newValue, "Current");
    }
    
    setValue(newValue);
    
    // Update document content in store
    const content = newValue.map(node => ({
      type: node.type,
      children: node.children
    }));
    
    updateDocument({ content });
  }, [updateDocument, debugDocumentStructure]);

  const handleSelectionChange = useCallback(() => {
    const { selection } = editor;
    
    if (selection && !Editor.isCollapsed(editor, selection)) {
      const selectedText = Editor.string(editor, selection);
      if (selectedText.trim()) {
        // Show inline controls for selected text
        const domSelection = window.getSelection();
        const domRange = domSelection.getRangeAt(0);
        const rect = domRange.getBoundingClientRect();
        
        showInlineControls({
          x: rect.left + rect.width / 2,
          y: rect.top - 10
        });
      }
    } else {
      hideInlineControls();
    }
  }, [editor, showInlineControls, hideInlineControls]);

  return (
    <div className="editor-container">
      <div className="editor-panel">
        {/* Template info header */}
        {initialTemplate && (
          <div className="template-header">
            <div className="template-info">
              <span className="template-name">📋 {initialTemplate.name}</span>
              <span className="template-description">{initialTemplate.description}</span>
            </div>
            <button 
              className="template-reset-button"
              onClick={onResetTemplate}
              title="Choose a different template"
            >
              <RotateCcw size={16} />
              Change Template
            </button>
          </div>
        )}

        {/* RAG Template Panel */}
        <div className="rag-panel">
          <div className="rag-header">
            <button
              onClick={() => setShowTemplatePanel(!showTemplatePanel)}
              className="rag-toggle-button"
            >
              <FileText size={16} />
              RAG Templates ({ragTemplates.length})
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
                  <div
                    key={template.key}
                    onClick={() => loadRAGTemplate(template)}
                    className="rag-template-item"
                  >
                    <div className="rag-template-name">{template.displayName}</div>
                    <div className="rag-template-meta">
                      {Math.round(template.size / 1024)} KB • S3
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
        
        <div 
          className="slate-editor" 
          ref={editorContainerRef}
          style={{
            position: 'relative',
            zIndex: 1
          }}
          onClick={() => {
            console.log('Editor container clicked');
          }}
        >
          <Slate 
            editor={editor} 
            initialValue={value} 
            onChange={handleChange}
          >
            <Toolbar />
            <Editable
              renderElement={renderElement}
              renderLeaf={renderLeaf}
              placeholder={initialTemplate ? "Edit your template..." : "Start writing your Statement of Work..."}
              onSelectionChange={handleSelectionChange}
              onKeyDown={handleKeyDown}
              spellCheck
              autoFocus
              readOnly={false}
              style={{
                minHeight: '400px',
                outline: 'none'
              }}
              onMouseDown={(e) => {
                // Ensure editor stays editable
                e.currentTarget.contentEditable = true;
              }}
              onClick={() => {
                console.log('Editor clicked - ensuring editability');
                const target = document.activeElement;
                if (target) {
                  target.contentEditable = true;
                  target.style.pointerEvents = 'auto';
                }
              }}
            />
          </Slate>
        </div>
        {editorState.showInlineControls && <InlineControls />}
        
        {/* CriticMarkup Toolbar */}
        {showCriticToolbar && pendingChanges.length > 0 && (
          <div className="critic-markup-toolbar">
            <h4>Changes</h4>
            <span className="change-counter">{pendingChanges.length}</span>
            
            <button
              onClick={handleAcceptAllChanges}
              className="critic-markup-button accept"
              title="Accept all changes"
            >
              ✓ Accept
            </button>
            
            <button
              onClick={handleRejectAllChanges}
              className="critic-markup-button reject"
              title="Reject all changes"
            >
              ✗ Reject
            </button>
            
            <button
              onClick={() => setShowCriticToolbar(false)}
              className="critic-markup-button neutral"
              title="Hide toolbar"
            >
              ×
            </button>
          </div>
        )}

        {/* Change notification */}
        {showChangeNotification && pendingChanges.length > 0 && (
          <div className="change-notification">
            <div style={{ marginBottom: '8px', fontWeight: 'bold' }}>
              🤖 AI made {pendingChanges.length} change{pendingChanges.length !== 1 ? 's' : ''}
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={handleAcceptAllChanges}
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
                onClick={handleRejectAllChanges}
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
              <button
                onClick={() => setShowChangeNotification(false)}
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
                Hide
              </button>
            </div>
          </div>
        )}

        {/* Emergency re-enable editor button */}
        <div style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          zIndex: 1000
        }}>
        </div>
      </div>
      <ChatPanel />
      
      <style jsx>{`
        .rag-panel {
          margin-bottom: 16px;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          background: #f8fafc;
        }

        .rag-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 8px 12px;
          border-bottom: 1px solid #e2e8f0;
        }

        .rag-toggle-button {
          display: flex;
          align-items: center;
          gap: 6px;
          background: none;
          border: none;
          font-size: 14px;
          font-weight: 500;
          color: #374151;
          cursor: pointer;
        }

        .rag-refresh-button {
          display: flex;
          align-items: center;
          padding: 4px;
          background: none;
          border: none;
          color: #6b7280;
          cursor: pointer;
          border-radius: 4px;
        }

        .rag-refresh-button:hover {
          background: #e5e7eb;
        }

        .spinning {
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .rag-template-list {
          max-height: 200px;
          overflow-y: auto;
        }

        .rag-template-item {
          padding: 8px 12px;
          cursor: pointer;
          border-bottom: 1px solid #f1f5f9;
        }

        .rag-template-item:hover {
          background: #e2e8f0;
        }

        .rag-template-name {
          font-size: 13px;
          font-weight: 500;
          color: #374151;
        }

        .rag-template-meta {
          font-size: 11px;
          color: #6b7280;
          margin-top: 2px;
        }

        .rag-error {
          padding: 8px 12px;
          color: #dc2626;
          font-size: 12px;
          background: #fef2f2;
          border-radius: 4px;
          margin: 8px;
        }

        .rag-loading {
          padding: 12px;
          text-align: center;
          color: #6b7280;
          font-size: 12px;
        }

        .template-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 16px;
          background: #f8fafc;
          border-bottom: 1px solid #e2e8f0;
          border-radius: 8px 8px 0 0;
          margin-bottom: 16px;
        }

        .template-info {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .template-name {
          font-weight: 600;
          color: #1f2937;
          font-size: 14px;
        }

        .template-description {
          font-size: 12px;
          color: #6b7280;
        }

        .template-reset-button {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          background: #3b82f6;
          color: white;
          border: none;
          border-radius: 6px;
          font-size: 12px;
          cursor: pointer;
          transition: background-color 0.2s ease;
        }

        .template-reset-button:hover {
          background: #2563eb;
        }
      `}</style>
    </div>
  );
};

// Element renderer for different node types
const Element = ({ attributes, children, element }) => {
  const style = { textAlign: element.align };
  
  switch (element.type) {
    case 'block-quote':
      return (
        <blockquote style={style} {...attributes}>
          {children}
        </blockquote>
      );
    case 'bulleted-list':
      return (
        <ul style={style} {...attributes}>
          {children}
        </ul>
      );
    case 'heading-one':
      return (
        <h1 style={style} {...attributes}>
          {children}
        </h1>
      );
    case 'heading-two':
      return (
        <h2 style={style} {...attributes}>
          {children}
        </h2>
      );
    case 'heading-three':
      return (
        <h3 style={style} {...attributes}>
          {children}
        </h3>
      );
    case 'list-item':
      return (
        <li style={style} {...attributes}>
          {children}
        </li>
      );
    case 'numbered-list':
      return (
        <ol style={style} {...attributes}>
          {children}
        </ol>
      );
    case 'table':
      return (
        <div {...attributes} style={{ 
          margin: '24px 0', 
          overflowX: 'auto',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
          borderRadius: '8px',
          border: '1px solid #e5e7eb'
        }}>
          <table style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: '14px',
            lineHeight: '1.5',
            backgroundColor: 'white'
          }}>
            {children}
          </table>
        </div>
      );
    case 'table-head':
      return (
        <thead {...attributes}>
          {children}
        </thead>
      );
    case 'table-body':
      return (
        <tbody {...attributes}>
          {children}
        </tbody>
      );
    case 'table-row':
      const isEvenRow = element.rowIndex % 2 === 0;
      const baseBackgroundColor = element.header ? '#f8fafc' : (isEvenRow ? 'white' : '#fafbfc');
      
      return (
        <tr 
          {...attributes} 
          style={{ 
            borderBottom: '1px solid #f1f5f9',
            transition: 'background-color 0.2s ease',
            backgroundColor: baseBackgroundColor
          }}
          onMouseEnter={(e) => {
            if (!element.header) {
              e.target.style.backgroundColor = '#f1f5f9';
            }
          }}
          onMouseLeave={(e) => {
            if (!element.header) {
              e.target.style.backgroundColor = baseBackgroundColor;
            }
          }}
        >
          {children}
        </tr>
      );
    case 'table-cell':
      const CellTag = element.header ? 'th' : 'td';
      return (
        <CellTag 
          {...attributes} 
          style={{
            padding: '16px 20px',
            textAlign: element.align || 'left',
            verticalAlign: 'top',
            border: 'none',
            borderRight: element.header ? 'none' : '1px solid #f1f5f9',
            fontWeight: element.header ? '600' : '400',
            fontSize: element.header ? '13px' : '14px',
            color: element.header ? '#374151' : '#4b5563',
            backgroundColor: element.header ? '#f8fafc' : 'white',
            letterSpacing: element.header ? '0.025em' : 'normal',
            textTransform: element.header ? 'uppercase' : 'none',
            borderBottom: element.header ? '2px solid #e5e7eb' : 'none'
          }}
        >
          {children}
        </CellTag>
      );
    case 'image':
      return (
        <div {...attributes} contentEditable={false} style={{ textAlign: 'center', margin: '20px 0' }}>
          <img
            src={element.url}
            alt={element.alt || 'Image'}
            style={{
              maxWidth: '100%',
              height: 'auto',
              maxHeight: '400px',
              border: '1px solid #e5e7eb',
              borderRadius: '4px',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
              display: 'block',
              margin: '0 auto'
            }}
            onError={(e) => {
              console.warn('Image failed to load:', element.url);
              e.target.style.display = 'none';
              // Show error message
              const errorDiv = document.createElement('div');
              errorDiv.textContent = `Failed to load image: ${element.alt || 'Image'}`;
              errorDiv.style.cssText = 'color: #ef4444; font-size: 14px; padding: 20px; border: 1px dashed #ef4444; border-radius: 4px;';
              e.target.parentNode.appendChild(errorDiv);
            }}
            onLoad={(e) => {
              console.log('Image loaded successfully:', element.alt || 'Image');
            }}
          />
          {element.caption && (
            <div style={{
              fontSize: '12px',
              color: '#6b7280',
              fontStyle: 'italic',
              marginTop: '8px'
            }}>
              {element.caption}
            </div>
          )}
          {children}
        </div>
      );
    default:
      return (
        <p style={style} {...attributes}>
          {children}
        </p>
      );
  }
};

// Leaf renderer for text formatting
const Leaf = ({ attributes, children, leaf }) => {
  // Apply basic text formatting
  if (leaf.bold) {
    children = <strong>{children}</strong>;
  }

  if (leaf.code) {
    children = <code>{children}</code>;
  }

  if (leaf.italic) {
    children = <em>{children}</em>;
  }

  if (leaf.underline) {
    children = <u>{children}</u>;
  }

  // Handle legacy Claude highlights
  let className = '';
  if (leaf['claude-highlight']) {
    className += ' claude-highlight';
  }

  return (
    <span 
      {...attributes} 
      className={className}
      data-highlight-type={leaf.highlightType}
    >
      {children}
    </span>
  );
};

export default SOWEditor;
