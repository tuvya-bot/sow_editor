import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { createEditor } from 'slate';
import { Slate, Editable, withReact } from 'slate-react';
import { withHistory } from 'slate-history';
import { 
  RotateCcw, 
  MessageSquare,
  Save,
  Download,
  Search
} from 'lucide-react';
import ChatPanel from './ChatPanel';
import IntelligentChatPanel from './IntelligentChatPanel';
import Toolbar from './Toolbar';
import PlaceholderReplacementModal from './PlaceholderReplacementModal';
import SOWTemplateFillingService from '../services/sowTemplateFillingService';
import MarkdownFormatter from '../services/MarkdownFormatter';
import './MAPTemplateStyles.css';

const MAPTemplateEditor = ({ initialTemplate, initialContent, onResetTemplate }) => {
  console.log('🔍 MAPTemplateEditor props:', { initialTemplate, initialContent: !!initialContent, contentLength: initialContent?.length });

  // Initialize SOW service
  const sowServiceRef = React.useRef(null);
  if (!sowServiceRef.current) sowServiceRef.current = new SOWTemplateFillingService();

  // Editor state
  const [chatPanelOpen, setChatPanelOpen] = useState(true);
  const [transcriptContent, setTranscriptContent] = useState('');
  const [initialChatMessage, setInitialChatMessage] = useState(null);

  const [templateLoaded, setTemplateLoaded] = useState(false);
  const [editorKey, setEditorKey] = useState(0); // Force re-render key
  const [placeholderModalOpen, setPlaceholderModalOpen] = useState(false);
  const [currentPlaceholder, setCurrentPlaceholder] = useState('');
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [foundPlaceholders, setFoundPlaceholders] = useState([]);

  const [initialSlateValue] = useState([
    { type: 'heading-one', children: [{ text: 'MAP Mobilize SOW Template' }] },
    { type: 'paragraph', children: [{ text: 'Loading template content...' }] }
  ]);

  const [currentValue, setCurrentValue] = useState(initialSlateValue);
  const editor = useMemo(() => withHistory(withReact(createEditor())), []);

  // Helper function to unescape HTML entities and fix escaped characters
  const unescapeText = useCallback((text) => {
  if (typeof text !== 'string') return text;
  return text
    // basic html entities
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    // backslash-escaped brackets
    .replace(/\\</g, '<')
    .replace(/\\>/g, '>')
    // normalize placeholder brackets if they came in escaped or entity-encoded
    .replace(/&lt;&lt;/g, '<<')
    .replace(/&gt;&gt;/g, '>>')
    .replace(/\\<\\</g, '<<')
    .replace(/\\>\\>/g, '>>');
}, []);

// --- Helper utilities to preserve <<placeholders>> while stripping HTML tags ---
const PROTECT_L = '⟪';
const PROTECT_R = '⟫';

const protectPlaceholders = (s) => {
  if (!s) return s;
  // At this point, s is already unescaped. Convert any <<...>> to ⟪...⟫
  return s.replace(/<<\s*([^<>]*?)\s*>>/g, (m, inner) => PROTECT_L + inner + PROTECT_R);
};

const restorePlaceholders = (s) => {
  if (!s) return s;
  return s.replace(/⟪(.*?)⟫/g, '<<$1>>');
};

const stripHtmlKeepPlaceholders = (s) => {
  if (!s) return s;
  // First unescape, then protect placeholders, then strip tags, finally restore placeholders
  const un = unescapeText(s);
  const prot = protectPlaceholders(un);
  const stripped = prot.replace(/<[^>]*>/g, '');
  const result = restorePlaceholders(stripped);
  if (s.includes('Client Name')) {
    console.log('🔍 stripHtmlKeepPlaceholders:', { input: s, unescaped: un, protected: prot, stripped, result });
  }
  return result;
};

  // Parse complex text with mixed formatting (highlighting, bold, underline)
  const parseComplexText = useCallback((htmlLine) => {
  const textNodes = [];
  const line = typeof htmlLine === 'string' ? htmlLine : '';

  // Comprehensive span regex to handle nested content
  const spanRegex = /<span\s+class="([^"]*)"[^>]*>([\s\S]*?)<\/span>/g;
  let lastIndex = 0;
  let match;

  while ((match = spanRegex.exec(line)) !== null) {
    // Add any plain text before this span
    const beforeRaw = line.substring(lastIndex, match.index);
    const beforeText = stripHtmlKeepPlaceholders(beforeRaw).trim();
    if (beforeText) {
      textNodes.push({ text: beforeText });
    }

    const classes = match[1];
    const spanInnerRaw = match[2];
    const spanText = stripHtmlKeepPlaceholders(spanInnerRaw).trim();

    if (spanText) {
      // Build leaf with styles
      const leaf = { text: spanText };
      if (classes.includes('c45')) leaf.highlight = 'yellow';     // highlighted
      if (classes.includes('c65')) leaf.underline = true;          // underline
      if (classes.includes('c56') || classes.includes('c47')) leaf.bold = true; // bold-ish classes
      textNodes.push(leaf);
    }

    lastIndex = spanRegex.lastIndex;
  }

  // Any remaining tail text
  const tailRaw = line.substring(lastIndex);
  const tail = stripHtmlKeepPlaceholders(tailRaw).trim();
  if (tail) textNodes.push({ text: tail });

  const result = textNodes.length ? textNodes : [{ text: stripHtmlKeepPlaceholders(line).trim() }];
  console.log('🔍 parseComplexText result:', result);
  return result;
}, [unescapeText]);

  // Convert content to Slate nodes
  const convertContentToSlate = useCallback((content) => {
  console.log('🔄 Converting content to Slate nodes.');

  if (!content || typeof content !== 'string') {
    console.warn('⚠️ Invalid content:', content);
    return initialSlateValue;
  }

  const lines = content.split('\n');
  const nodes = [];
  let inTable = false;
  let tableRows = [];

  const pushHeading = (level, textOrNodes, className = '') => {
    const type = level <= 1 ? 'heading-one' : level === 2 ? 'heading-two' : 'heading-three';
    const children = Array.isArray(textOrNodes) ? textOrNodes : [{ text: textOrNodes }];
    nodes.push({ type, children, className });
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    let line = raw.trim();

    // Skip common spacer elements but not content
    if (
      line === '' ||
      line === '<span class="c2"></span>' ||
      line === '<span class="c47 c60"></span>'
    ) {
      console.log(`📝 SKIPPING empty/spacer line ${i}: "${line}"`);
      continue;
    }

    // --- Headings: MD-style, with or without ordered prefixes ---
    // e.g., "1.  #### <span...>Executive Summary</span>"
    let m;
    if ((m = line.match(/^\d+\.\s*(#{1,6})\s*(.*)$/)) || (m = line.match(/^(#{1,6})\s*(.*)$/))) {
      const hashes = m[1];
      const rest = m[2] || '';
      const level = Math.min(hashes.length, 3);
      if (rest.includes('<span')) {
        const textNodes = parseComplexText(rest);
        if (textNodes.length) pushHeading(level, textNodes, level === 2 ? 'sow-heading' : (level >= 3 ? 'sow-section-title' : ''));
      } else {
        const text = stripHtmlKeepPlaceholders(rest).trim();
        if (text) pushHeading(level, text, level === 2 ? 'sow-heading' : (level >= 3 ? 'sow-section-title' : ''));
      }
      continue;
    }

    // Numbered-span headings without "##" markers (e.g., "3.  <span class=\"c27\">About ...</span>")
    if (/^\d+\.\s*<span[^>]*class="[^"]*\b(c27|c92|c48)\b[^"]*"[^>]*>/.test(line)) {
      const afterNum = line.replace(/^\d+\.\s*/, '');
      const textNodes = parseComplexText(afterNum);
      if (textNodes.length) pushHeading(2, textNodes, 'sow-heading');
      continue;
    }

    // --- HTML table handling ---
    if (line.includes('<table')) { 
      console.log('🔍 Found table start:', line);
      inTable = true; tableRows = []; continue; 
    }
    if (line.includes('</table>')) {
      console.log('🔍 Found table end, rows:', tableRows.length);
      if (inTable && tableRows.length) {
        const tableText = tableRows.map(row => row.join(' | ')).join('\n');
        nodes.push({ type: 'table', children: [{ text: tableText }], data: { rows: tableRows } });
        console.log('✅ Added table with', tableRows.length, 'rows');
      }
      inTable = false; tableRows = []; continue;
    }
    if (inTable && (line.includes('<tbody>') || line.includes('</tbody>') || line.includes('<thead>') || line.includes('</thead>') || line.includes('<colgroup>') || line.includes('</colgroup>'))) {
      console.log('🔍 Skipping table structure:', line.substring(0, 50));
      continue;
    }
    if (inTable && line.includes('<tr')) {
      console.log('🔍 Processing table row:', line.substring(0, 50));
      console.log('🔍 Table row count so far:', tableRows.length);
      // Collect multi-line table row content
      let rowContent = line;
      let j = i + 1;
      
      // Collect all lines until </tr>
      while (j < lines.length && !lines[j].includes('</tr>')) {
        rowContent += '\n' + lines[j];
        j++;
      }
      if (j < lines.length) {
        rowContent += '\n' + lines[j]; // Include </tr> line
      }
      
      // Parse cells from complete row
      const cellRegex = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g;
      let match, row = [];
      while ((match = cellRegex.exec(rowContent)) !== null) {
        let cellContent = match[1];
        
        // Store original content with HTML for formatting detection
        const originalCellContent = cellContent;
        
        // Handle nested paragraphs in cells
        if (cellContent.includes('<p>')) {
          cellContent = cellContent.replace(/<\/?p[^>]*>/g, '');
        }
        
        // Handle lists in cells (Author/Reviewer columns)
        if (cellContent.includes('<ul>') || cellContent.includes('<li>')) {
          cellContent = cellContent
            .replace(/<ul[^>]*>/g, '')
            .replace(/<\/ul>/g, '')
            .replace(/<li[^>]*>/g, '• ')
            .replace(/<\/li>/g, '\n')
            .replace(/\n\s*\n/g, '\n');
        }
        
        // Preserve original HTML content for formatting, but also store clean text
        const cellText = stripHtmlKeepPlaceholders(cellContent)
          .replace(/\s+/g, ' ')
          .replace(/\n\s+/g, '\n')
          .trim();
        
        // Apply date replacement to cell content
        const today = new Date();
        const day = today.getDate().toString().padStart(2, '0');
        const month = today.toLocaleDateString('en-US', { month: 'short' });
        const year = today.getFullYear();
        const formattedDate = `${day} ${month} ${year}`;
        
        // Debug: Log all cell content to see what we're processing
        if (tableRows.length < 3) { // Only log first few tables
          console.log('🔍 Processing cell (table row ' + tableRows.length + '):', { 
            originalContent: originalCellContent,
            containsDDdd: originalCellContent.includes('DDdd'),
            containsDD: originalCellContent.includes('DD dd'),
            containsMMM: originalCellContent.includes('MMM'),
            containsYYYY: originalCellContent.includes('YYYY')
          });
        }
        
        let processedCell = originalCellContent
          .replace(/>DD-MMM-YYYY</g, `>${formattedDate}<`)
          .replace(/DD-MMM-YYYY/g, formattedDate)
          .replace(/DD dd MMM YYYY/g, formattedDate)
          .replace(/DDdd MMM YYYY/g, formattedDate);
        
        // Replace project duration if provided by user
        if (window.userProjectDuration) {
          console.log('*** CHECKING FOR PROJECT DURATION IN TABLE CELL ***');
          console.log('Cell content:', processedCell);
          console.log('Contains pattern:', processedCell.includes('X Weeks from the Date of Commencement'));
          console.log('Global duration:', window.userProjectDuration);
          
          if (processedCell.includes('X Weeks from the Date of Commencement')) {
            console.log('*** REPLACING PROJECT DURATION IN TABLE ***');
            const originalCell = processedCell;
            processedCell = processedCell.replace(/X Weeks from the Date of Commencement/g, window.userProjectDuration);
            console.log('Original:', originalCell);
            console.log('Updated:', processedCell);
          }
        }
        
        if (originalCellContent !== processedCell) {
          console.log('🗓️ Table date replacement SUCCESS:', { original: originalCellContent, updated: processedCell });
        }
        
        row.push(processedCell || '');
      }
      
      // Add all rows to table
      if (row.length > 0) {
        console.log('🔍 Adding row with', row.length, 'cells:', row);
        tableRows.push(row);
      }
      
      i = j; // Skip processed lines
      continue;
    }

    // Markdown table fallback rows
    if (line.startsWith('|') && line.endsWith('|') && line.includes('|')) {
      if (!inTable) { 
        console.log('🔍 Starting Markdown table');
        inTable = true; tableRows = []; 
      }
      const cells = line.split('|').map(c => c.trim()).filter(Boolean);
      if (cells.length) {
        // Skip separator rows like |----|----|----|
        if (!cells.every(cell => cell.match(/^-+$/))) {
          // Apply date replacement to markdown table cells
          const today = new Date();
          const day = today.getDate().toString().padStart(2, '0');
          const month = today.toLocaleDateString('en-US', { month: 'short' });
          const year = today.getFullYear();
          const formattedDate = `${day} ${month} ${year}`;
          
          const processedCells = cells.map(cell => {
            let processedCell = cell
              .replace(/DD.*?dd.*?MMM.*?YYYY/g, formattedDate)
              .replace(/DDdd.*?MMM.*?YYYY/g, formattedDate);
            
            // Replace project duration if provided by user
            if (window.userProjectDuration && cell.includes('X Weeks from the Date of Commencement')) {
              processedCell = processedCell.replace(/X Weeks from the Date of Commencement/g, window.userProjectDuration);
              console.log('🗓️ Project duration replacement:', { original: cell, updated: processedCell, duration: window.userProjectDuration });
            }
            
            if (cell !== processedCell) {
              console.log('🗓️ Markdown table replacement:', { original: cell, updated: processedCell });
            }
            return processedCell;
          });
          
          console.log('🔍 Adding Markdown row:', processedCells);
          tableRows.push(processedCells);
        }
      }
      continue;
    } else if (inTable && tableRows.length > 0 && !line.includes('|') && !line.includes('<table') && line.trim() !== '') {
      console.log('🔍 Ending Markdown table with', tableRows.length, 'rows');
      const tableText = tableRows.map(row => row.join(' | ')).join('\n');
      nodes.push({ type: 'table', children: [{ text: tableText }], data: { rows: tableRows } });
      inTable = false; tableRows = [];
    }

    // --- Images ---
    if (line.includes('<img') || (line.includes('<span') && line.includes('img'))) {
      const srcMatch = line.match(/src="([^"]*)"/);
      const styleMatch = line.match(/style="([^"]*)"/);
      let imageSrc = '';
      let originalStyle = '';
      if (srcMatch) {
        imageSrc = srcMatch[1];
        if (imageSrc && !imageSrc.startsWith('http') && !imageSrc.startsWith('/')) imageSrc = '/' + imageSrc;
      }
      if (styleMatch) originalStyle = styleMatch[1];

      nodes.push({ type: 'image', children: [{ text: '' }], src: imageSrc, originalStyle, className: 'sow-image' });
      continue;
    }

    // --- Horizontal rule ---
    if (line.includes('------------------------------------------------------------------------')) {
      nodes.push({ type: 'divider', children: [{ text: '' }] });
      continue;
    }

    // --- Headings by span classes (legacy pass-through) ---
    if (line.includes('<span class="c47 c160">')) {
      const textNodes = parseComplexText(line);
      if (textNodes.length) pushHeading(1, textNodes, 'sow-title-large');
      continue;
    }
    if (line.includes('<span class="c47 c27">')) {
      const textNodes = parseComplexText(line);
      if (textNodes.length) pushHeading(2, textNodes, 'sow-heading');
      continue;
    }
    if (line.includes('<span class="c47 c92">')) {
      const textNodes = parseComplexText(line);
      if (textNodes.length) pushHeading(3, textNodes, 'sow-section-title');
      continue;
    }
    if (line.includes('<span class="c47 c171">')) {
      const textNodes = parseComplexText(line);
      if (textNodes.length) pushHeading(2, textNodes, 'sow-toc-heading');
      continue;
    }

    // --- List items and paragraphs (preserving placeholders) ---
    // Main list items (c20, c56, c31 with various combinations)
    if (line.includes('<span class="c20') || 
        line.includes('<span class="c56') || 
        (line.includes('<span class="c31') && !line.includes('c3'))) {
      const textNodes = parseComplexText(line);
      if (textNodes.length) {
        console.log('🔍 Main list item:', textNodes);
        nodes.push({ type: 'list-item', children: textNodes, className: 'sow-list-main' });
      }
      continue;
    }
    // Sub-list items (c2 with c3, c31 with c3, etc.)
    if ((line.includes('<span class="c2') && (line.includes('c3') || !line.includes('</span>'))) ||
        (line.includes('<span class="c31') && line.includes('c3')) ||
        line.includes('<span class="c50')) {
      const textNodes = parseComplexText(line);
      if (textNodes.length) {
        console.log('🔍 Sub list item:', textNodes);
        nodes.push({ type: 'list-item', children: textNodes, className: 'sow-list-sub' });
      }
      continue;
    }
    
    // Handle all span content as paragraphs
    if (line.includes('<span')) {
      const textNodes = parseComplexText(line);
      if (textNodes.length && textNodes.some(node => node.text.trim())) {
        nodes.push({ type: 'paragraph', children: textNodes });
      }
      continue;
    }

    // Plain text fallback
    const plain = stripHtmlKeepPlaceholders(line).trim();
    if (plain) {
      console.log(`📝 ADDING plain text paragraph: "${plain.substring(0, 50)}${plain.length > 50 ? '...' : ''}"`);
      nodes.push({ type: 'paragraph', children: [{ text: plain }] });
    } else {
      console.log(`📝 SKIPPING empty plain text from line ${i}: "${line}"`);
    }
  }

  // Flush any remaining table
  if (inTable && tableRows.length > 0) {
    console.log('🔍 Flushing remaining table with', tableRows.length, 'rows');
    const tableText = tableRows.map(row => row.join(' | ')).join('\n');
    nodes.push({ type: 'table', children: [{ text: tableText }], data: { rows: tableRows } });
  }

  if (!nodes.length) return [{ type: 'paragraph', children: [{ text: 'Template content loaded successfully' }] }];

  console.log('✅ Returning valid Slate nodes:', nodes.length);
  return nodes;
}, [initialSlateValue, parseComplexText, unescapeText]);

  // Load template
  const loadTemplate = useCallback(async () => {
    try {
      console.log('🔄 Loading template...');
      const response = await fetch('/MAPMobilizeSOWTemplate.md');
      
      if (response.ok) {
        const content = await response.text();
        console.log('📝 Template loaded, length:', content.length);
        
        // Convert to Slate format
        const slateNodes = convertContentToSlate(content);
        console.log('📝 Converted to Slate nodes:', slateNodes.length);
        
        // Auto-fill dates
        const filledNodes = autoFillDates(slateNodes);
        console.log('🗓️ Auto-filled dates in template');
        
        // Update current value and force re-render
        setCurrentValue(filledNodes);
        setTemplateLoaded(true);
        setEditorKey(prev => prev + 1); // Force editor re-render
        
        console.log('✅ Template loaded successfully with dates filled');
      } else {
        console.error('❌ Failed to load template:', response.status);
        const fallbackNodes = [
          { type: 'heading-one', children: [{ text: 'MAP Mobilize SOW Template' }] },
          { type: 'paragraph', children: [{ text: 'Failed to load template. You can start editing here...' }] }
        ];
        const filledNodes = autoFillDates(fallbackNodes);
        setCurrentValue(filledNodes);
        setTemplateLoaded(true);
        setEditorKey(prev => prev + 1);
      }
    } catch (error) {
      console.error('❌ Error loading template:', error);
      const fallbackNodes = [
        { type: 'heading-one', children: [{ text: 'MAP Mobilize SOW Template' }] },
        { type: 'paragraph', children: [{ text: 'Error loading template. You can start editing here...' }] }
      ];
      const filledNodes = autoFillDates(fallbackNodes);
      setCurrentValue(filledNodes);
      setTemplateLoaded(true);
      setEditorKey(prev => prev + 1);
    }
  }, [convertContentToSlate]);

  // Auto-fill date placeholders and project duration
  const autoFillDates = useCallback((nodes, projectDuration = null) => {
    console.log('=== autoFillDates DEBUG START ===');
    console.log('Project duration provided:', projectDuration);
    console.log('Nodes to process:', nodes.length);
    
    const today = new Date();
    const day = today.getDate().toString().padStart(2, '0');
    const month = today.toLocaleDateString('en-US', { month: 'short' });
    const year = today.getFullYear();
    const formattedDate = `${day} ${month} ${year}`;
    
    let projectDurationFound = false;
    let projectDurationReplaced = false;
    
    const fillInNodes = (nodeList, depth = 0) => {
      const indent = '  '.repeat(depth);
      console.log(`${indent}Processing ${nodeList.length} nodes at depth ${depth}`);
      
      return nodeList.map((node, index) => {
        console.log(`${indent}Node ${index}: type=${node.type}, hasChildren=${!!node.children}, hasText=${!!node.text}`);
        
        if (node.children) {
          return {
            ...node,
            children: fillInNodes(node.children, depth + 1)
          };
        } else if (node.text) {
          const originalText = node.text;
          console.log(`${indent}Processing text: "${originalText.substring(0, 100)}${originalText.length > 100 ? '...' : ''}"`);
          
          let updatedText = originalText
            .replace(/DD-MMM-YYYY/g, formattedDate)
            .replace(/DD dd MMM YYYY/g, formattedDate)
            .replace(/DDdd MMM YYYY/g, formattedDate);
          
          // Check for project duration pattern
          if (originalText.includes('X Weeks from the Date of Commencement')) {
            console.log(`${indent}*** FOUND PROJECT DURATION PATTERN ***`);
            console.log(`${indent}Original text: "${originalText}"`);
            projectDurationFound = true;
            
            if (projectDuration) {
              updatedText = updatedText.replace(/X Weeks from the Date of Commencement/g, projectDuration);
              console.log(`${indent}Replaced with: "${updatedText}"`);
              projectDurationReplaced = true;
            } else {
              console.log(`${indent}No project duration provided, keeping original`);
            }
          }
          
          if (originalText !== updatedText) {
            console.log(`${indent}🗓️ Text changed:`);
            console.log(`${indent}  Original: "${originalText}"`);
            console.log(`${indent}  Updated:  "${updatedText}"`);
          }
          
          return {
            ...node,
            text: updatedText
          };
        }
        return node;
      });
    };
    
    const result = fillInNodes(nodes);
    
    console.log('=== FINAL DEBUG RESULTS ===');
    console.log('Project duration pattern found:', projectDurationFound);
    console.log('Project duration replaced:', projectDurationReplaced);
    console.log('=== autoFillDates DEBUG END ===');
    
    return result;
  }, []);

  // Initialize content
  useEffect(() => {
    if (initialContent) {
      console.log('🔄 Using provided initial content');
      const slateNodes = convertContentToSlate(initialContent);
      const filledNodes = autoFillDates(slateNodes);
      setCurrentValue(filledNodes);
      setTemplateLoaded(true);
      setEditorKey(prev => prev + 1);
    } else {
      loadTemplate();
    }
    
    // Listen for project duration updates
    const handleProjectDurationUpdate = (event) => {
      const duration = event.detail.duration;
      console.log('=== PROJECT DURATION EVENT LISTENER ===');
      console.log('🗓️ Updating project duration:', duration);
      console.log('Current value nodes:', currentValue.length);
      
      // Update current value with project duration
      setCurrentValue(prevValue => {
        console.log('*** UPDATING NODES WITH PROJECT DURATION ***');
        const updateNodes = (nodes, depth = 0) => {
          const indent = '  '.repeat(depth);
          console.log(`${indent}Processing ${nodes.length} nodes at depth ${depth}`);
          
          return nodes.map((node, index) => {
            console.log(`${indent}Node ${index}: type=${node.type}, hasData=${!!node.data}, hasChildren=${!!node.children}`);
            
            if (node.data && node.data.rows) {
              console.log(`${indent}*** FOUND TABLE WITH ${node.data.rows.length} ROWS ***`);
              // Update table data
              const updatedRows = node.data.rows.map((row, rowIndex) => {
                const updatedRow = row.map((cell, cellIndex) => {
                  if (cell.includes('X Weeks from the Date of Commencement')) {
                    console.log(`${indent}*** FOUND PROJECT DURATION IN TABLE ROW ${rowIndex}, CELL ${cellIndex} ***`);
                    console.log(`${indent}Original cell: ${cell}`);
                    const updatedCell = cell.replace(/X Weeks from the Date of Commencement/g, duration);
                    console.log(`${indent}Updated cell: ${updatedCell}`);
                    return updatedCell;
                  }
                  return cell;
                });
                return updatedRow;
              });
              return { ...node, data: { ...node.data, rows: updatedRows } };
            }
            if (node.children) {
              return { ...node, children: updateNodes(node.children, depth + 1) };
            }
            return node;
          });
        };
        const result = updateNodes(prevValue);
        console.log('*** PROJECT DURATION UPDATE COMPLETE ***');
        return result;
      });
      setEditorKey(prev => prev + 1);
      console.log('=== PROJECT DURATION EVENT LISTENER END ===');
    };
    
    window.addEventListener('updateProjectDuration', handleProjectDurationUpdate);
    return () => window.removeEventListener('updateProjectDuration', handleProjectDurationUpdate);
  }, [initialContent, convertContentToSlate, loadTemplate, autoFillDates]);

  const handleEditorChange = useCallback((value) => {
    setCurrentValue(value);
  }, []);

  const toggleChatPanel = useCallback(() => {
    setChatPanelOpen(!chatPanelOpen);
  }, [chatPanelOpen]);



  const handleSave = useCallback(() => {
    const content = JSON.stringify(currentValue, null, 2);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'MAP_SOW_Template_edited.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [currentValue]);

  const handleExportMarkdown = useCallback(() => {
    const markdown = MarkdownFormatter.toMarkdown(currentValue);
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'MAP_SOW_Template_edited.md';
    a.click();
    URL.revokeObjectURL(url);
  }, [currentValue]);

  // Find all placeholders in the current document
  const findPlaceholders = useCallback(() => {
    const placeholders = [];
    const placeholderRegex = /<<[^>]+>>/g;
    
    const searchInNodes = (nodes) => {
      nodes.forEach(node => {
        if (node.children) {
          searchInNodes(node.children);
        } else if (node.text) {
          let match;
          while ((match = placeholderRegex.exec(node.text)) !== null) {
            placeholders.push(match[0]);
          }
        }
      });
    };
    
    searchInNodes(currentValue);
    return [...new Set(placeholders)]; // Remove duplicates
  }, [currentValue]);

  // Start placeholder replacement process
  const handleFindReplacePlaceholders = useCallback(() => {
    const placeholders = findPlaceholders();
    if (placeholders.length === 0) {
      alert('No placeholders found in the document.');
      return;
    }
    
    setFoundPlaceholders(placeholders);
    setPlaceholderIndex(0);
    setCurrentPlaceholder(placeholders[0]);
    setPlaceholderModalOpen(true);
  }, [findPlaceholders]);

  // Replace current placeholder with new text
  const handleReplacePlaceholder = useCallback((replacementText) => {
    const replaceInNodes = (nodes) => {
      return nodes.map(node => {
        if (node.children) {
          return {
            ...node,
            children: replaceInNodes(node.children)
          };
        } else if (node.text && node.text.includes(currentPlaceholder)) {
          return {
            ...node,
            text: node.text.replace(new RegExp(currentPlaceholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), replacementText)
          };
        }
        return node;
      });
    };
    
    const updatedValue = replaceInNodes(currentValue);
    setCurrentValue(updatedValue);
    
    // Move to next placeholder
    const nextIndex = placeholderIndex + 1;
    if (nextIndex < foundPlaceholders.length) {
      setPlaceholderIndex(nextIndex);
      setCurrentPlaceholder(foundPlaceholders[nextIndex]);
    } else {
      setPlaceholderModalOpen(false);
      alert('All placeholders have been processed!');
    }
  }, [currentPlaceholder, currentValue, placeholderIndex, foundPlaceholders]);

  // Skip current placeholder
  const handleSkipPlaceholder = useCallback(() => {
    const nextIndex = placeholderIndex + 1;
    if (nextIndex < foundPlaceholders.length) {
      setPlaceholderIndex(nextIndex);
      setCurrentPlaceholder(foundPlaceholders[nextIndex]);
    } else {
      setPlaceholderModalOpen(false);
      alert('All placeholders have been processed!');
    }
  }, [placeholderIndex, foundPlaceholders]);

  // Close placeholder modal
  const handleClosePlaceholderModal = useCallback(() => {
    setPlaceholderModalOpen(false);
    setFoundPlaceholders([]);
    setPlaceholderIndex(0);
    setCurrentPlaceholder('');
  }, []);

  const getNodeText = (n) => (n?.children || []).map(ch => ch.text || '').join(' ').replace(/\s+/g, ' ').trim();

  const enhanceExecAndAbout = React.useCallback(async (nodes, mapping) => {
    const out = [];
    let sawExec = false, enhancedExec = false;
    let sawAbout = false, enhancedAbout = false;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const isHeading = n.type?.startsWith('heading');
      if (isHeading) {
        const t = getNodeText(n).toLowerCase();
        sawExec  = /executive\s+summary/.test(t);
        sawAbout = /about\s+client/.test(t);
        out.push(n);
        continue;
      }

      // First paragraph after Executive Summary
      if (!enhancedExec && sawExec && n.type === 'paragraph' && n.children) {
        const original = getNodeText(n);
        const improved = await sowServiceRef.current.enhanceExecutiveSummary(original, mapping);
        out.push({ ...n, children: [{ text: improved }], data: { ...(n.data || {}), aiEnhanced: true } });
        enhancedExec = true;
        sawExec = false;
        continue;
      }

      // First paragraph after About Client
      if (!enhancedAbout && sawAbout && n.type === 'paragraph' && n.children) {
        const original = getNodeText(n);
        const improved = await sowServiceRef.current.enhanceAboutClient(original, mapping);
        out.push({ ...n, children: [{ text: improved }], data: { ...(n.data || {}), aiEnhanced: true } });
        enhancedAbout = true;
        sawAbout = false;
        continue;
      }

      out.push(n);
    }

    return out;
  }, []);

  // Handle AI template filling with bracketed instructions
  const handleTemplateFill = useCallback(async (placeholderMapping, suggestions = []) => {
    console.log('=== handleTemplateFill DEBUG START ===');
    console.log('🤖 Filling template with AI data:', placeholderMapping);

    const fillInNodes = (nodes) => {
      return nodes.map(node => {
        if (node.children) {
          return { ...node, children: fillInNodes(node.children) };
        } else if (node.text) {
          const originalText = node.text;
          let updatedText = originalText;
          
          // Replace placeholders
          Object.entries(placeholderMapping).forEach(([key, value]) => {
            const placeholder = `<<${key}>>`;
            const regex = new RegExp(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
            if (updatedText.includes(placeholder)) {
              console.log(`🔄 Replacing placeholder: ${placeholder} with: ${value}`);
              updatedText = updatedText.replace(regex, value);
            }
          });
          
          // Replace highlighted business objective placeholders
          const businessObjectivePlaceholders = [
            'resilience, cost-effectiveness, and security',
            'scalability, performance, and reliability',
            'innovation, agility, and competitive advantage'
          ];
          
          businessObjectivePlaceholders.forEach(placeholder => {
            if (updatedText.includes(placeholder)) {
              const objectives = placeholderMapping['Business Objectives'] || 'improved scalability, reduced costs, enhanced security';
              updatedText = updatedText.replace(new RegExp(placeholder, 'g'), objectives);
            }
          });
          
          // Replace migration approach placeholders
          const migrationApproachPlaceholders = ['Rehosting', 'Replatforming', 'Refactoring'];
          migrationApproachPlaceholders.forEach(placeholder => {
            if (updatedText.includes(placeholder)) {
              const approach = placeholderMapping['Migration Approach'] || placeholder;
              updatedText = updatedText.replace(new RegExp(`a${placeholder}`, 'g'), `a ${approach}`);
              updatedText = updatedText.replace(new RegExp(`\\b${placeholder}\\b`, 'g'), approach);
            }
          });
          
          // Replace project duration placeholder
          if (placeholderMapping['Project Duration'] && updatedText.includes('X Weeks from the Date of Commencement')) {
            updatedText = updatedText.replace(/X Weeks from the Date of Commencement/g, placeholderMapping['Project Duration']);
          }
          
          // Don't replace bracketed database migration instructions - keep them for detection
          // Only replace the actual strategy content, not the instruction brackets
          
          // Don't replace bracketed file migration instructions - keep them for detection
          // Only replace the actual strategy content, not the instruction brackets
          
          // Replace compute migration strategies - keep selected strategy only
          if (placeholderMapping['Compute Migration Strategy']) {
            const selectedStrategy = placeholderMapping['Compute Migration Strategy'];
            
            // Check for bracketed strategy headers and remove non-selected ones
            const strategyHeaders = [
              { pattern: /\\?\[Migration to EC2\\?\]/, strategy: 'EC2', excludeECS: true },
              { pattern: /\\?\[Migration to ECS on EC2\\?\]/, strategy: 'ECS on EC2' },
              { pattern: /\\?\[Migration to ECS on Fargate\\?\]/, strategy: 'Fargate' },
              { pattern: /\\?\[Migration to EKS\\?\]/, strategy: 'EKS' },
              { pattern: /\\?\[Creating Lambda\\?\]/, strategy: 'Lambda' }
            ];
            
            for (const header of strategyHeaders) {
              if (header.pattern.test(updatedText)) {
                const shouldKeep = header.excludeECS ? 
                  selectedStrategy.includes(header.strategy) && !selectedStrategy.includes('ECS') :
                  selectedStrategy.includes(header.strategy);
                
                if (!shouldKeep) {
                  updatedText = '';
                  break;
                } else {
                  // Remove brackets from selected strategy headers
                  updatedText = updatedText.replace(/\\?\[([^\]]+)\\?\]/g, '$1');
                }
              }
            }
            
            // Remove numbered list items that are orphaned (just numbers)
            if (/^\d+\.$/.test(updatedText.trim())) {
              updatedText = '';
            }
            
            // Determine which strategy is selected
            const isEC2Selected = selectedStrategy.includes('EC2') && !selectedStrategy.includes('ECS');
            const isECSEC2Selected = selectedStrategy.includes('ECS on EC2');
            const isFargateSelected = selectedStrategy.includes('Fargate');
            const isEKSSelected = selectedStrategy.includes('EKS');
            const isLambdaSelected = selectedStrategy.includes('Lambda');
            
            // Remove implementation steps for non-selected strategies
            const strategySteps = [
              // EC2 steps
              { steps: ['Create security groups for instance', 'Launch and configure EC2 instances', 'Configure the EC2 instances with application packages', 'Launch Template and ASG:', 'Create Launch Template', 'Create Autoscaling Scaling Group', 'Create Scaling Policy', 'Create a load balancer for exposing the application', 'Integrating SSL certificate with the load balancer', 'Create load balancer routing rules', 'Create relevant security group rules for the load balancer', 'Create a target group with the health check', 'Associate the application with the target group', 'Create Listener and listener rules'], selected: isEC2Selected },
              
              // ECS steps (both EC2 and Fargate)
              { steps: ['Creation of ECS resources', 'Create a new ECS cluster', 'Creationof Fargate cluster', 'Creation of Fargate cluster', 'Configure capacity provider for the cluster', 'Choose an instance type, AMI', 'Set desired capacity, min/max number of instances', 'Create ECR repositories', 'Creation of ECR repositories', 'Create CloudwatchLog group', 'Create Task Definitions IAM role', 'Create Task Definition', 'Creation of security groups for the services', 'Create ECS Services', 'Create scaling policies on CPU', 'Configure a load balancer with the ECS service', 'Enable Service Discovery in services'], selected: isECSEC2Selected || isFargateSelected },
              
              // EKS steps
              { steps: ['Create AWS EKS cluster', 'Create IAM Policies for EKS-related roles', 'Create IAM Roles for the EKS cluster', 'Enable Audit logs', 'Create a custom launch template with AMI for node groups', 'Create Auto Scaling Group for Nodes', 'Create Node groups', 'Configure access to the AWS EKS Cluster', 'EKS Service Infrastructure', 'Cluster Autoscaler with IRSA', 'AWS Load Balancer Controller with IRSA', 'EBS CSI Controller', 'EFS CSI Controller', 'Metrics Server'], selected: isEKSSelected },
              
              // Lambda steps
              { steps: ['Lambda Setup', 'Create Lambda functions', 'Package and deploy functions', 'Configure network configurations', 'Configure triggers'], selected: isLambdaSelected }
            ];
            
            for (const strategyStep of strategySteps) {
              if (!strategyStep.selected && strategyStep.steps.some(step => updatedText.includes(step))) {
                updatedText = '';
                break;
              }
            }
            
            // Remove generic security groups text that appears in non-selected strategies
            if ((updatedText.trim() === 'Create security groups.' && !isEKSSelected) ||
                (updatedText.trim() === 'Creation of security groups.' && !isFargateSelected)) {
              updatedText = '';
            }
          }
          
          return { ...node, text: updatedText, highlight: node.highlight };
        }
        return node;
      });
    };

    let updatedValue = fillInNodes(currentValue);

    // 🔧 Ensure only one compute migration strategy is kept
  if (placeholderMapping['Compute Migration Strategy']) {
    const selected = placeholderMapping['Compute Migration Strategy'];

    updatedValue = updatedValue.filter(node => {
      const text = (node.children || []).map(c => c.text || '').join('').trim();

      // Remove headers for unselected strategies
      if (/\[Migration to EC2\]/.test(text) && !selected.includes('EC2')) return false;
      if (/\[Migration to ECS on EC2\]/.test(text) && !selected.includes('ECS on EC2')) return false;
      if (/\[Migration to ECS on Fargate\]/.test(text) && !selected.includes('Fargate')) return false;
      if (/\[Migration to EKS\]/.test(text) && !selected.includes('EKS')) return false;
      if (/\[Creating Lambda\]/.test(text) && !selected.includes('Lambda')) return false;

      // Remove orphaned numbered list markers like "1." or "2."
      if (/^\d+\.$/.test(text)) return false;

      // 🔥 Stronger empty/garbage cleanup
      if (node.type === 'paragraph') {
        if (
          text === '' ||
          text === '\n' ||
          text === '\r\n' ||
          text === '&nbsp;' ||
          /^\s*$/.test(text) ||                         // whitespace-only
          text.toLowerCase() === 'additionally,' ||
          text.toLowerCase() === 'for data migration,' ||
          text.toLowerCase().startsWith('creation of compute resources')
        ) {
          return false;
        }
      }

      return true;
    });
  }

    // Add suggestions if provided
    if (suggestions && suggestions.length > 0) {
      const suggestionNodes = suggestions.map(suggestion => ({
        type: 'paragraph',
        children: [{ text: suggestion }],
        className: 'ai-suggestion'
      }));
      updatedValue = [...updatedValue, ...suggestionNodes];
    }

    // Apply project duration replacement
    if (placeholderMapping['Project Duration']) {
      updatedValue = autoFillDates(updatedValue, placeholderMapping['Project Duration']);
    }

    // Enhance Executive Summary and About Client
    try {
      updatedValue = await enhanceExecAndAbout(updatedValue, placeholderMapping);
    } catch (e) {
      console.error('❌ Enhancement pass failed', e);
    }
    
    // Clean up empty nodes
    updatedValue = updatedValue.filter(node => {
      if (node.type === 'paragraph' && node.children) {
        const text = node.children.map(c => (c.text || '').trim()).join('');
        if (!text || /^\s*$/.test(text) || /^\d+\.$/.test(text)) {
          return false;
        }
      }
      return true;
    });

    // Ensure valid Slate structure
    if (!updatedValue.length) {
      updatedValue = [{ type: 'paragraph', children: [{ text: '' }] }];
    }
    // 🔥 Global cleanup with Markdown awareness
const normalize = (s) =>
  (s || '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '') // zero-width chars
    .replace(/\s+/g, ' ')
    .trim();

const nodeTextDeep = (n) => {
  if (!n) return '';
  if (Array.isArray(n.children)) {
    return normalize(
      n.children.map((ch) => (typeof ch.text === 'string' ? ch.text : '')).join(' ')
    );
  }
  return normalize(n.text || '');
};

    updatedValue = updatedValue.filter(node => {
      const text = nodeTextDeep(node);

      // Drop any block that's effectively blank
      if (!text || text.length === 0) return false;

      // Drop orphaned numbers (from numbered Markdown lists)
      if (/^\d+\.$/.test(text)) return false;

      return true;
    });

    // Update editor state safely
    setCurrentValue(updatedValue);
    
    // Force editor re-render to prevent DOM sync issues
    setTimeout(() => {
      setEditorKey(prev => prev + 1);
    }, 0);

    console.log('✅ Template filled and cleaned');
    console.log('=== handleTemplateFill DEBUG END ===');
  }, [currentValue, autoFillDates, enhanceExecAndAbout]);

  // Get template content as string for AI processing
  const getTemplateContent = useCallback(() => {
    return MarkdownFormatter.toMarkdown(currentValue);
  }, [currentValue]);

  const handleFileUpload = useCallback(async (event) => {
    const file = event.target.files[0];
    if (file && file.type === 'text/plain') {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const transcript = e.target.result;
        setTranscriptContent(transcript);
        
        // Auto-process transcript and fill template
        try {
          console.log('🔄 Processing transcript:', transcript.substring(0, 200) + '...');
          const templateContent = MarkdownFormatter.toMarkdown(currentValue);
          const response = await sowServiceRef.current.processTranscriptAutomatically(transcript, templateContent);
          console.log('📝 Transcript processing response:', response);
          
          if (response.extractedInfo && Object.keys(response.extractedInfo).length > 0) {
            console.log('✅ Extracted info:', response.extractedInfo);
            await handleTemplateFill(response.extractedInfo, []);
            
            // Set initial chat message based on extracted vs missing placeholders
            const result = sowServiceRef.current.analyzePlaceholdersFromTranscript(templateContent);
            setInitialChatMessage({
              type: result.missing.length ? 'missing_placeholders' : 'info_extraction',
              message: result.message,
              extractedInfo: result.extracted
            });
          } else {
            console.log('❌ No extracted info found');
          }
        } catch (error) {
          console.error('Error processing transcript:', error);
        }
      };
      reader.readAsText(file);
    }
  }, [currentValue, handleTemplateFill]);

  // Render element based on type with proper styling
  const renderElement = useCallback((props) => {
    const { attributes, children, element } = props;
    const className = element.className || '';
    
    switch (element.type) {
      case 'heading-one':
        return (
          <h1 
            {...attributes} 
            className={className}
            style={{ 
              fontSize: className === 'sow-title-large' ? '18pt' : '16pt',
              fontWeight: 'bold', 
              margin: className === 'sow-title-large' ? '24px 0 16px 0' : '16px 0 8px 0',
              textAlign: className === 'sow-title-large' ? 'center' : 'left',
              borderBottom: className === 'sow-title-large' ? 'none' : '1px solid #000',
              paddingBottom: className === 'sow-title-large' ? '0' : '4px',
              fontFamily: 'Times New Roman, serif',
              color: '#000'
            }}
          >
            {children}
          </h1>
        );
      case 'heading-two':
        return (
          <h2 
            {...attributes} 
            className={className}
            style={{ 
              fontSize: '14pt', 
              fontWeight: 'bold', 
              margin: '16px 0 8px 0',
              borderBottom: className === 'sow-toc-heading' ? 'none' : '1px solid #000',
              paddingBottom: '2px',
              fontFamily: 'Times New Roman, serif',
              color: '#000',
              textAlign: className === 'sow-toc-heading' ? 'center' : 'left'
            }}
          >
            {children}
          </h2>
        );
      case 'heading-three':
        return (
          <h3 
            {...attributes} 
            className={className}
            style={{ 
              fontSize: '13pt', 
              fontWeight: 'bold', 
              margin: '12px 0 6px 0',
              color: '#000',
              fontFamily: 'Times New Roman, serif'
            }}
          >
            {children}
          </h3>
        );
      case 'list-item':
        return (
          <div 
            {...attributes} 
            className={className}
            style={{ 
              margin: '3px 0',
              paddingLeft: className === 'sow-list-sub' ? '24px' : '0px',
              fontWeight: className === 'sow-list-main' ? 'bold' : 'normal',
              fontSize: '12pt',
              lineHeight: '1.4',
              fontFamily: 'Times New Roman, serif',
              color: '#000'
            }}
          >
            {children}
          </div>
        );
      case 'table':
        const tableData = element.data?.rows || [];
        return (
          <div {...attributes} className="sow-table-container" style={{ margin: '16px 0' }}>
            {tableData.length > 0 ? (
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                border: '2px solid #000',
                fontSize: '11pt',
                fontFamily: 'Times New Roman, serif'
              }}>
                <tbody>
                  {tableData.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.map((cell, cellIndex) => {
                        const isHeaderRow = rowIndex === 0 || 
                          row.some(cell => {
                            const cleanCell = unescapeText(cell.replace(/<[^>]*>/g, '').trim().toLowerCase());
                            return cleanCell === 'version' || cleanCell === 'date' || 
                                   cleanCell === 'description' || cleanCell === 'author' || 
                                   cleanCell === 'reviewer';
                          });
                        const hasHighlight = cell.includes('c45');
                        const hasUnderline = cell.includes('c65');
                        
                        // Extract clean text content for display
                        let cellContent = cell;
                        
                        // Handle nested paragraphs
                        if (cellContent.includes('<p>')) {
                          cellContent = cellContent.replace(/<\/?p[^>]*>/g, '');
                        }
                        
                        // Handle lists
                        if (cellContent.includes('<ul>') || cellContent.includes('<li>')) {
                          cellContent = cellContent
                            .replace(/<ul[^>]*>/g, '')
                            .replace(/<\/ul>/g, '')
                            .replace(/<li[^>]*>/g, '• ')
                            .replace(/<\/li>/g, '\n')
                            .replace(/\n\s*\n/g, '\n');
                        }
                        
                        const formattedContent = stripHtmlKeepPlaceholders(cellContent)
                          .replace(/•\s*/g, '• ')
                          .replace(/\n/g, '\n')
                          .trim();
                        
                        return (
                          <td 
                            key={cellIndex}
                            style={{
                              border: '1px solid #000',
                              padding: '8px 12px',
                              backgroundColor: isHeaderRow ? '#e6e6e6' : 'white',
                              fontWeight: isHeaderRow ? 'bold' : 'normal',
                              verticalAlign: 'top',
                              fontSize: '11pt',
                              fontFamily: 'Times New Roman, serif',
                              minWidth: cellIndex === 2 ? '200px' : '100px',
                              textAlign: cellIndex === 0 ? 'center' : 'left'
                            }}
                          >
                            <span style={{
                              backgroundColor: hasHighlight ? '#ffff99' : 'transparent',
                              textDecoration: hasUnderline ? 'underline' : 'none',
                              padding: hasHighlight ? '1px 2px' : '0',
                              whiteSpace: 'pre-line'
                            }}>
                              {formattedContent}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div style={{ 
                padding: '12px',
                border: '1px solid #ccc',
                backgroundColor: '#f9f9f9',
                fontFamily: 'monospace',
                fontSize: '14px'
              }}>
                {children}
              </div>
            )}
          </div>
        );
      case 'image':
        const originalStyle = element.originalStyle || '';
        const widthMatch = originalStyle.match(/width:\s*([0-9.]+)px/);
        let imageWidth = '300px';
        let textAlign = 'center';
        
        if (widthMatch) {
          const width = parseFloat(widthMatch[1]);
          if (width <= 70) {
            imageWidth = '64px';
            textAlign = 'left';
          } else if (width <= 300) {
            imageWidth = '250px';
          } else {
            imageWidth = '800px';
          }
        }
        
        return (
          <div {...attributes} style={{ margin: '12px 0', textAlign }}>
            {element.src ? (
              <img 
                src={element.src} 
                alt=""
                style={{ width: imageWidth, height: 'auto' }}
                onError={(e) => {
                  e.target.replaceWith(document.createTextNode(`[Image: ${element.src}]`));
                }}
              />
            ) : (
              <div style={{ 
                padding: '20px', 
                border: '2px dashed #ccc', 
                backgroundColor: '#f5f5f5',
                color: '#666'
              }}>
                📷 [Image placeholder]
              </div>
            )}
            {children}
          </div>
        );
      case 'divider':
        return (
          <div 
            {...attributes}
            style={{ 
              margin: '24px 0',
              borderTop: '1px solid #ccc',
              height: '1px'
            }}
          >
            {children}
          </div>
        );
      default:
        return (
          <p 
            {...attributes} 
            className={className}
            style={{ 
              margin: '6px 0', 
              lineHeight: '1.4',
              fontWeight: className === 'sow-emphasis' ? 'bold' : 'normal',
              fontSize: '12pt',
              fontFamily: 'Times New Roman, serif',
              color: '#000'
            }}
          >
            {children}
          </p>
        );
    }
  }, [unescapeText]);

  const renderLeaf = useCallback((props) => {
    const { attributes, children, leaf } = props;
    
    let element = children;
    let style = {};
    
    if (leaf.bold) element = <strong>{element}</strong>;
    if (leaf.italic) element = <em>{element}</em>;
    if (leaf.underline) element = <u>{element}</u>;
    
    if (leaf.highlight === 'yellow') {
      style.backgroundColor = '#ffff99';
      style.padding = '1px 2px';
    }
    
    return <span {...attributes} style={style}>{element}</span>;
  }, []);

  return (
    <div className="map-template-editor">
      {/* Debug info */}
      <div style={{ padding: '10px', background: '#f0f0f0', fontSize: '12px' }}>
        Debug: templateLoaded: {templateLoaded.toString()}, 
        currentValue length: {currentValue?.length || 0}, 
        editorKey: {editorKey}
      </div>
      
      {/* Header Toolbar */}
      <div className="editor-header">
        <div className="header-left">
          <h1 className="editor-title">MAP Mobilize SOW Template Editor</h1>
          <span className="template-info">AWS Migration Acceleration Program</span>
        </div>
        
        <div className="header-controls">
          <input
            type="file"
            accept=".txt"
            onChange={handleFileUpload}
            style={{ display: 'none' }}
            id="transcript-upload"
          />
          <label htmlFor="transcript-upload" className="action-btn upload-btn" title="Upload Transcript">
            📄 Upload Transcript
          </label>
          <button 
            className="chat-toggle-btn"
            onClick={toggleChatPanel}
            title={chatPanelOpen ? 'Hide Chat' : 'Show Chat'}
          >
            <MessageSquare size={16} />
            {chatPanelOpen ? 'Hide Chat' : 'Show Chat'}
          </button>
        </div>
        
        <div className="header-actions">
          <button className="action-btn save-btn" onClick={handleSave} title="Save">
            <Save size={16} />
            Save
          </button>
          <button className="action-btn export-btn" onClick={handleExportMarkdown} title="Export Markdown">
            <Download size={16} />
            Export
          </button>
          <button className="action-btn reset-btn" onClick={onResetTemplate} title="Reset Template">
            <RotateCcw size={16} />
            Reset
          </button>
        </div>
      </div>

      {/* Main Content Area with Chat Panel */}
      <div className="editor-main" style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Main Editor/Preview Area */}
        <div className={`editor-content-area ${chatPanelOpen ? 'with-chat' : ''}`} style={{ 
          flex: chatPanelOpen ? '1' : '1', 
          display: 'flex', 
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
        {!templateLoaded ? (
          <div className="loading-state" style={{ padding: '2rem', textAlign: 'center' }}>
            <h3>Loading Template...</h3>
            <p>Please wait while we load the MAP Mobilize SOW Template.</p>
          </div>
        ) : (
          /* Editor Panel - Edit Mode Only */
          <div className="editor-panel">
            <div className="editor-content" style={{ padding: '10px', overflow: 'auto', height: '100%' }}>
              <Slate
                key={editorKey} // Force re-render when key changes
                editor={editor}
                initialValue={currentValue}
                onChange={handleEditorChange}
              >
                <div className="editor-toolbar">
                  <Toolbar />
                </div>
                <Editable
                  renderElement={renderElement}
                  renderLeaf={renderLeaf}
                  placeholder="Start editing your SOW template..."
                  style={{ 
                    minHeight: '800px', 
                    outline: 'none', 
                    padding: '60px 80px',
                    fontFamily: 'Times New Roman, serif',
                    fontSize: '12pt',
                    lineHeight: '1.4',
                    color: '#000',
                    backgroundColor: '#fff',
                    maxWidth: 'none',
                    width: '100%'
                  }}
                  spellCheck
                  autoFocus
                />
              </Slate>
            </div>
          </div>
        )}
        </div>

        {/* Chat Panel Sidebar */}
        {chatPanelOpen && (
          <div className="chat-panel-sidebar" style={{
            width: '400px',
            borderLeft: '1px solid #e9ecef',
            background: '#f8f9fa',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            height: '100%'
          }}>
            <IntelligentChatPanel 
              onTemplateFill={handleTemplateFill}
              templateContent={getTemplateContent()}
              editorController={null}
              currentValue={currentValue}
              transcriptContent={transcriptContent}
              initialMessage={initialChatMessage}
            />
          </div>
        )}
      </div>

      {/* Placeholder Replacement Modal */}
      <PlaceholderReplacementModal
        isOpen={placeholderModalOpen}
        onClose={handleClosePlaceholderModal}
        placeholder={currentPlaceholder}
        onReplace={handleReplacePlaceholder}
        onSkip={handleSkipPlaceholder}
        currentIndex={placeholderIndex}
        totalCount={foundPlaceholders.length}
      />
    </div>
  );
};


export default MAPTemplateEditor;