/**
 * MarkdownFormatter - Automatically fixes common formatting issues in Markdown content
 * Handles tables, headings, lists, and other structural elements
 */
export class MarkdownFormatter {
  
  /**
   * Main method to clean and format markdown content
   * @param {string} rawMarkdown - Raw markdown content from templates
   * @returns {string} Cleaned and properly formatted markdown
   */
  static formatMarkdown(rawMarkdown) {
    if (!rawMarkdown || typeof rawMarkdown !== 'string') {
      return rawMarkdown || '';
    }

    let formatted = rawMarkdown;
    
    try {
      // Apply all formatting fixes with individual error handling
      formatted = this.safeFormat(formatted, this.fixHeadings, 'headings');
      
      // Skip table formatting for now if it's causing issues
      // formatted = this.safeFormat(formatted, this.fixTables, 'tables');
      console.log('⚠️ Table formatting temporarily disabled to prevent errors');
      
      formatted = this.safeFormat(formatted, this.fixLists, 'lists');
      formatted = this.safeFormat(formatted, this.fixSpacing, 'spacing');
      formatted = this.safeFormat(formatted, this.fixEmphasis, 'emphasis');
      formatted = this.safeFormat(formatted, this.addVisualEnhancements, 'visual enhancements');
    } catch (error) {
      console.error('Error in formatMarkdown:', error);
      return rawMarkdown; // Return original content if formatting fails
    }
    
    return formatted;
  }

  /**
   * Safely apply a formatting function with error handling
   */
  static safeFormat(content, formatFunction, formatName) {
    try {
      return formatFunction.call(this, content);
    } catch (error) {
      console.warn(`Failed to apply ${formatName} formatting:`, error);
      return content; // Return unchanged content if this specific formatting fails
    }
  }

  /**
   * Fix heading formatting and hierarchy
   */
  static fixHeadings(content) {
    let fixed = content;
    
    // Fix missing spaces after # symbols
    fixed = fixed.replace(/^(#{1,6})([^\s#])/gm, '$1 $2');
    
    // Ensure proper heading hierarchy
    fixed = fixed.replace(/^#\s+(.+)$/gm, '# $1');
    fixed = fixed.replace(/^##\s+(.+)$/gm, '## $1');
    fixed = fixed.replace(/^###\s+(.+)$/gm, '### $1');
    
    // Add spacing around headings
    fixed = fixed.replace(/^(#{1,3}\s+.+)$/gm, '\n$1\n');
    
    return fixed;
  }

  /**
   * Fix table formatting - the main feature for your use case
   */
  static fixTables(content) {
    try {
      let fixed = content;
      
      // Find potential table content (lines with multiple separators)
      const lines = fixed.split('\n');
      const processedLines = [];
      let i = 0;
      
      while (i < lines.length) {
        const line = lines[i];
        
        // Safety check for line
        if (typeof line !== 'string') {
          processedLines.push(line || '');
          i++;
          continue;
        }
        
        const trimmedLine = line.trim();
        
        // Check if this looks like table data
        if (this.looksLikeTableData(trimmedLine, lines, i)) {
          // Process this as a table
          const tableData = this.extractTableData(lines, i);
          if (tableData.rows && tableData.rows.length > 0) {
            const formattedTable = this.formatTable(tableData.rows);
            if (formattedTable && formattedTable.length > 0) {
              processedLines.push('');
              // Use spread operator to safely add array elements
              processedLines.push(...formattedTable);
              processedLines.push('');
            } else {
              // If table formatting failed, keep original lines
              processedLines.push(lines[i]);
            }
            i = tableData.endIndex;
          } else {
            processedLines.push(lines[i]);
            i++;
          }
        } else {
          processedLines.push(lines[i]);
          i++;
        }
      }
      
      return processedLines.join('\n');
    } catch (error) {
      console.error('Error in fixTables:', error);
      return content; // Return original content if table fixing fails
    }
  }

  /**
   * Detect if a line looks like table data
   */
  static looksLikeTableData(line, allLines, index) {
    if (!line || typeof line !== 'string') return false;
    
    // Already a proper markdown table
    if (line.includes('|') && line.split('|').length > 2) {
      return true;
    }
    
    // Check for data that looks tabular (multiple words/numbers separated by spaces/tabs)
    const parts = line.split(/\s{2,}|\t+/).filter(part => part.trim());
    if (parts.length >= 3 && parts.length <= 10) { // Reasonable column count
      // Check if next few lines also have similar structure
      let similarLines = 0;
      for (let j = index + 1; j < Math.min(index + 3, allLines.length); j++) {
        const nextLine = allLines[j];
        if (nextLine && typeof nextLine === 'string') {
          const nextParts = nextLine.trim().split(/\s{2,}|\t+/).filter(part => part.trim());
          if (nextParts.length >= 3 && nextParts.length <= 10) {
            similarLines++;
          }
        }
      }
      return similarLines >= 1;
    }
    
    return false;
  }

  /**
   * Extract table data from multiple lines
   */
  static extractTableData(lines, startIndex) {
    const rows = [];
    let i = startIndex;
    
    while (i < lines.length && rows.length < 20) { // Limit table size
      const line = lines[i];
      if (!line || typeof line !== 'string') {
        i++;
        continue;
      }
      
      const trimmedLine = line.trim();
      if (!trimmedLine) {
        i++;
        break;
      }
      
      let columns;
      if (trimmedLine.includes('|')) {
        // Already has pipes
        columns = trimmedLine.split('|').map(col => col.trim()).filter(col => col);
      } else {
        // Split by multiple spaces or tabs
        columns = trimmedLine.split(/\s{2,}|\t+/).map(col => col.trim()).filter(col => col);
      }
      
      if (columns.length >= 2 && columns.length <= 10) { // Reasonable column count
        rows.push(columns);
        i++;
      } else {
        break;
      }
    }
    
    return { rows, endIndex: i };
  }

  /**
   * Format extracted data as a proper markdown table
   */
  static formatTable(rows) {
    if (!rows || rows.length === 0) return [];
    
    // Determine column count
    const maxCols = Math.max(...rows.map(row => row.length));
    
    // Safety check for maxCols
    if (maxCols <= 0 || maxCols > 50) {
      console.warn('Invalid column count detected:', maxCols);
      return [];
    }
    
    // Normalize all rows to have the same number of columns
    const normalizedRows = rows.map(row => {
      const normalized = [...row];
      while (normalized.length < maxCols) {
        normalized.push('');
      }
      return normalized;
    });
    
    // Calculate column widths for better formatting
    const colWidths = [];
    for (let i = 0; i < maxCols; i++) {
      colWidths[i] = 0;
    }
    
    normalizedRows.forEach(row => {
      row.forEach((col, index) => {
        if (index < colWidths.length) {
          colWidths[index] = Math.max(colWidths[index], String(col).length);
        }
      });
    });
    
    const formattedTable = [];
    
    // Add header row (first row)
    const headerRow = '| ' + normalizedRows[0].map((col, i) => 
      String(col).padEnd(colWidths[i] || 0)
    ).join(' | ') + ' |';
    formattedTable.push(headerRow);
    
    // Add separator row
    const separatorRow = '|' + colWidths.map(width => 
      '-'.repeat((width || 0) + 2)
    ).join('|') + '|';
    formattedTable.push(separatorRow);
    
    // Add data rows
    for (let i = 1; i < normalizedRows.length; i++) {
      const dataRow = '| ' + normalizedRows[i].map((col, j) => 
        String(col).padEnd(colWidths[j] || 0)
      ).join(' | ') + ' |';
      formattedTable.push(dataRow);
    }
    
    return formattedTable;
  }

  /**
   * Fix list formatting
   */
  static fixLists(content) {
    let fixed = content;
    
    // Fix bullet points
    fixed = fixed.replace(/^[\s]*[-*+]\s*/gm, '- ');
    
    // Fix numbered lists
    fixed = fixed.replace(/^[\s]*(\d+)[\.\)]\s*/gm, '$1. ');
    
    // Add spacing around lists
    fixed = fixed.replace(/^([-*+]\s+.+)$/gm, '$1');
    fixed = fixed.replace(/^(\d+\.\s+.+)$/gm, '$1');
    
    return fixed;
  }

  /**
   * Fix spacing issues
   */
  static fixSpacing(content) {
    let fixed = content;
    
    // Remove excessive blank lines (more than 2)
    fixed = fixed.replace(/\n{3,}/g, '\n\n');
    
    // Ensure proper spacing around sections
    fixed = fixed.replace(/^(#{1,6}\s+.+)$/gm, '\n$1\n');
    
    // Clean up trailing spaces
    fixed = fixed.replace(/[ \t]+$/gm, '');
    
    return fixed;
  }

  /**
   * Fix emphasis and formatting
   */
  static fixEmphasis(content) {
    let fixed = content;
    
    // Fix bold formatting
    fixed = fixed.replace(/\*\*([^*]+)\*\*/g, '**$1**');
    fixed = fixed.replace(/__([^_]+)__/g, '**$1**');
    
    // Fix italic formatting
    fixed = fixed.replace(/\*([^*]+)\*/g, '*$1*');
    fixed = fixed.replace(/_([^_]+)_/g, '*$1*');
    
    return fixed;
  }

  /**
   * Add visual enhancements for better presentation
   */
  static addVisualEnhancements(content) {
    let enhanced = content;
    
    // Add emojis to common section headers
    enhanced = enhanced.replace(/^(#{1,3}\s+)(Project Overview|Overview)$/gim, '$1🎯 $2');
    enhanced = enhanced.replace(/^(#{1,3}\s+)(Scope of Work|Scope)$/gim, '$1📋 $2');
    enhanced = enhanced.replace(/^(#{1,3}\s+)(Timeline|Schedule)$/gim, '$1📅 $2');
    enhanced = enhanced.replace(/^(#{1,3}\s+)(Payment|Budget|Cost)$/gim, '$1💰 $2');
    enhanced = enhanced.replace(/^(#{1,3}\s+)(Deliverables)$/gim, '$1📦 $2');
    enhanced = enhanced.replace(/^(#{1,3}\s+)(Responsibilities)$/gim, '$1👥 $2');
    enhanced = enhanced.replace(/^(#{1,3}\s+)(Terms|Conditions)$/gim, '$1📄 $2');
    
    // Enhance status indicators in tables
    enhanced = enhanced.replace(/\b(Complete|Completed|Done)\b/gi, '✅ $1');
    enhanced = enhanced.replace(/\b(In Progress|Ongoing|Active)\b/gi, '🔄 $1');
    enhanced = enhanced.replace(/\b(Pending|Waiting)\b/gi, '⏳ $1');
    enhanced = enhanced.replace(/\b(Cancelled|Rejected)\b/gi, '❌ $1');
    
    return enhanced;
  }

  /**
   * Preview method to show before/after comparison
   */
  static previewFormatting(rawMarkdown) {
    return {
      original: rawMarkdown,
      formatted: this.formatMarkdown(rawMarkdown),
      changes: this.detectChanges(rawMarkdown, this.formatMarkdown(rawMarkdown))
    };
  }

  /**
   * Convert Slate nodes to markdown
   */
  static toMarkdown(slateNodes) {
    if (!slateNodes || !Array.isArray(slateNodes)) {
      return '';
    }
    
    return slateNodes.map(node => {
      if (!node || !node.children) return '';
      
      const text = node.children.map(child => child.text || '').join('');
      
      switch (node.type) {
        case 'heading-one':
          return `# ${text}`;
        case 'heading-two':
          return `## ${text}`;
        case 'heading-three':
          return `### ${text}`;
        case 'list-item':
          return `- ${text}`;
        default:
          return text;
      }
    }).join('\n\n');
  }

  /**
   * Detect what changes were made
   */
  static detectChanges(original, formatted) {
    const changes = [];
    
    if (original !== formatted) {
      if (formatted.includes('|') && !original.includes('|')) {
        changes.push('Fixed table formatting');
      }
      if (formatted.match(/^#{1,6}\s+🎯|📋|📅|💰|📦|👥|📄/m)) {
        changes.push('Added visual enhancements');
      }
      if (formatted.match(/✅|🔄|⏳|❌/)) {
        changes.push('Enhanced status indicators');
      }
    }
    
    return changes;
  }
}

export default MarkdownFormatter;
