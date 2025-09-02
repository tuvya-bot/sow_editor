import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { createEditor } from 'slate';
import { Slate, Editable, withReact } from 'slate-react';
import { withHistory } from 'slate-history';
import { 
  RotateCcw, 
  FileText, 
  Eye, 
  Edit3, 
  Save,
  Download
} from 'lucide-react';

const MAPTemplateEditorSimple = ({ initialTemplate, initialContent, onResetTemplate }) => {
  console.log('🔍 MAPTemplateEditor props:', { initialTemplate, initialContent: !!initialContent, contentLength: initialContent?.length });

  // Editor state
  const [viewMode, setViewMode] = useState('edit');
  const [processedContent, setProcessedContent] = useState('');
  const [templateLoaded, setTemplateLoaded] = useState(false);
  const [editorKey, setEditorKey] = useState(0);

  // Initial Slate value
  const [initialSlateValue] = useState([
    { type: 'heading-one', children: [{ text: 'MAP Mobilize SOW Template' }] },
    { type: 'paragraph', children: [{ text: 'Loading template content...' }] }
  ]);

  // Current editor value
  const [currentValue, setCurrentValue] = useState(initialSlateValue);

  // Create new editor instance when key changes
  const editor = useMemo(() => withHistory(withReact(createEditor())), [editorKey]);

  // Convert content to Slate nodes
  const convertContentToSlate = useCallback((content) => {
    console.log('🔄 Converting content to Slate nodes...');
    
    if (!content || typeof content !== 'string') {
      console.warn('⚠️ Invalid content:', content);
      return initialSlateValue;
    }
    
    const lines = content.split('\n');
    const nodes = [];
    
    for (let i = 0; i < lines.length && nodes.length < 100; i++) {
      const line = lines[i].trim();
      
      if (line === '') {
        continue;
      } else if (line.includes('<span class="c47 c160">')) {
        const text = line.replace(/<[^>]*>/g, '').trim();
        if (text) {
          nodes.push({ type: 'heading-one', children: [{ text }] });
        }
      } else if (line.includes('<span class="c47 c27">')) {
        const text = line.replace(/<[^>]*>/g, '').trim();
        if (text) {
          nodes.push({ type: 'heading-two', children: [{ text }] });
        }
      } else if (line.includes('<span class="c47 c92">')) {
        const text = line.replace(/<[^>]*>/g, '').trim();
        if (text) {
          nodes.push({ type: 'heading-three', children: [{ text }] });
        }
      } else if (line.includes('<table')) {
        nodes.push({ type: 'paragraph', children: [{ text: '[Table Content]' }] });
      } else if (line.includes('<img')) {
        nodes.push({ type: 'paragraph', children: [{ text: '[Image Content]' }] });
      } else {
        const text = line.replace(/<[^>]*>/g, '').trim();
        if (text && text !== '------------------------------------------------------------------------' && text.length > 0) {
          nodes.push({ type: 'paragraph', children: [{ text }] });
        }
      }
    }
    
    if (nodes.length === 0) {
      return [{ type: 'paragraph', children: [{ text: 'Template content loaded successfully' }] }];
    }
    
    console.log('✅ Returning valid Slate nodes:', nodes.length);
    return nodes.slice(0, 50);
  }, [initialSlateValue]);

  // Load template
  const loadTemplate = useCallback(async () => {
    try {
      console.log('🔄 Loading template...');
      const response = await fetch('/MAPMobilizeSOWTemplate.md');
      
      if (response.ok) {
        const content = await response.text();
        console.log('📝 Template loaded, length:', content.length);
        
        setProcessedContent(content);
        const slateNodes = convertContentToSlate(content);
        console.log('📝 Converted to Slate nodes:', slateNodes.length);
        
        setCurrentValue(slateNodes);
        setTemplateLoaded(true);
        setEditorKey(prev => prev + 1);
        
        console.log('✅ Template loaded successfully');
      } else {
        console.error('❌ Failed to load template:', response.status);
        const fallbackNodes = [
          { type: 'heading-one', children: [{ text: 'MAP Mobilize SOW Template' }] },
          { type: 'paragraph', children: [{ text: 'Failed to load template. You can start editing here...' }] }
        ];
        setCurrentValue(fallbackNodes);
        setTemplateLoaded(true);
        setEditorKey(prev => prev + 1);
      }
    } catch (error) {
      console.error('❌ Error loading template:', error);
      const fallbackNodes = [
        { type: 'heading-one', children: [{ text: 'MAP Mobilize SOW Template' }] },
        { type: 'paragraph', children: [{ text: 'Error loading template. You can start editing here...' }] }
      ];
      setCurrentValue(fallbackNodes);
      setTemplateLoaded(true);
      setEditorKey(prev => prev + 1);
    }
  }, [convertContentToSlate]);

  // Initialize content
  useEffect(() => {
    if (initialContent) {
      console.log('🔄 Using provided initial content');
      const slateNodes = convertContentToSlate(initialContent);
      setCurrentValue(slateNodes);
      setProcessedContent(initialContent);
      setTemplateLoaded(true);
      setEditorKey(prev => prev + 1);
    } else {
      loadTemplate();
    }
  }, [initialContent, convertContentToSlate, loadTemplate]);

  // Handle editor changes
  const handleEditorChange = useCallback((value) => {
    setCurrentValue(value);
  }, []);

  // Toggle view modes
  const toggleViewMode = useCallback((mode) => {
    setViewMode(mode);
  }, []);

  // Save document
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

  // Export as markdown
  const handleExportMarkdown = useCallback(() => {
    const markdown = currentValue.map(node => {
      if (!node || !node.children) return '';
      
      const text = node.children.map(child => child.text || '').join('');
      
      switch (node.type) {
        case 'heading-one':
          return `# ${text}`;
        case 'heading-two':
          return `## ${text}`;
        case 'heading-three':
          return `### ${text}`;
        default:
          return text;
      }
    }).join('\n\n');
    
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'MAP_SOW_Template_edited.md';
    a.click();
    URL.revokeObjectURL(url);
  }, [currentValue]);

  // Render element based on type
  const renderElement = useCallback((props) => {
    const { attributes, children, element } = props;
    
    switch (element.type) {
      case 'heading-one':
        return <h1 {...attributes} style={{ fontSize: '24px', fontWeight: 'bold', margin: '20px 0 10px 0' }}>{children}</h1>;
      case 'heading-two':
        return <h2 {...attributes} style={{ fontSize: '20px', fontWeight: 'bold', margin: '16px 0 8px 0' }}>{children}</h2>;
      case 'heading-three':
        return <h3 {...attributes} style={{ fontSize: '16px', fontWeight: 'bold', margin: '12px 0 6px 0' }}>{children}</h3>;
      default:
        return <p {...attributes} style={{ margin: '8px 0', lineHeight: '1.5' }}>{children}</p>;
    }
  }, []);

  // Render leaf (text formatting)
  const renderLeaf = useCallback((props) => {
    const { attributes, children, leaf } = props;
    
    let element = children;
    
    if (leaf.bold) {
      element = <strong>{element}</strong>;
    }
    if (leaf.italic) {
      element = <em>{element}</em>;
    }
    if (leaf.underline) {
      element = <u>{element}</u>;
    }
    
    return <span {...attributes}>{element}</span>;
  }, []);

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#ffffff' }}>
      {/* Debug info */}
      <div style={{ padding: '10px', background: '#f0f0f0', fontSize: '12px' }}>
        Debug: templateLoaded: {templateLoaded.toString()}, 
        currentValue length: {currentValue?.length || 0}, 
        editorKey: {editorKey}
      </div>
      
      {/* Header Toolbar */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        padding: '1rem', 
        background: '#f8f9fa', 
        borderBottom: '1px solid #e9ecef',
        flexShrink: 0
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', color: '#333' }}>MAP Mobilize SOW Template Editor</h1>
          <span style={{ color: '#666', fontSize: '0.9rem' }}>AWS Migration Acceleration Program</span>
        </div>
        
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button 
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.5rem 1rem',
              border: '1px solid #ddd',
              background: viewMode === 'edit' ? '#007bff' : 'white',
              color: viewMode === 'edit' ? 'white' : 'black',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
            onClick={() => toggleViewMode('edit')}
            title="Edit Mode"
          >
            <Edit3 size={16} />
            Edit
          </button>
          
          <button 
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.5rem 1rem',
              border: '1px solid #ddd',
              background: viewMode === 'preview' ? '#007bff' : 'white',
              color: viewMode === 'preview' ? 'white' : 'black',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
            onClick={() => toggleViewMode('preview')}
            title="Preview Mode"
          >
            <Eye size={16} />
            Preview
          </button>
        </div>
        
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button 
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.5rem 1rem',
              border: '1px solid #ddd',
              background: 'white',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
            onClick={handleSave} 
            title="Save"
          >
            <Save size={16} />
            Save
          </button>
          <button 
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.5rem 1rem',
              border: '1px solid #ddd',
              background: 'white',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
            onClick={handleExportMarkdown} 
            title="Export Markdown"
          >
            <Download size={16} />
            Export
          </button>
          {onResetTemplate && (
            <button 
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.5rem 1rem',
                border: '1px solid #ddd',
                background: 'white',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
              onClick={onResetTemplate} 
              title="Reset Template"
            >
              <RotateCcw size={16} />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Main Editor Area */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {!templateLoaded ? (
          <div style={{ padding: '2rem', textAlign: 'center', flex: 1 }}>
            <h3>Loading Template...</h3>
            <p>Please wait while we load the MAP Mobilize SOW Template.</p>
          </div>
        ) : (
          <>
            {/* Editor Panel */}
            <div style={{ 
              flex: 1, 
              display: viewMode === 'preview' ? 'none' : 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}>
              <div style={{ padding: '20px', overflow: 'auto', height: '100%' }}>
                <Slate
                  key={editorKey}
                  editor={editor}
                  initialValue={currentValue}
                  onChange={handleEditorChange}
                >
                  <Editable
                    renderElement={renderElement}
                    renderLeaf={renderLeaf}
                    placeholder="Start editing your SOW template..."
                    style={{ minHeight: '500px', outline: 'none', padding: '20px' }}
                    spellCheck
                    autoFocus
                  />
                </Slate>
              </div>
            </div>

            {/* Preview Panel */}
            <div style={{ 
              flex: 1, 
              display: viewMode === 'edit' ? 'none' : 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              borderLeft: '1px solid #eee'
            }}>
              <div style={{ padding: '1rem', background: '#f8f9fa', borderBottom: '1px solid #eee' }}>
                <h3 style={{ margin: 0 }}>Document Preview</h3>
                <span style={{ fontSize: '0.9rem', color: '#666' }}>Professional PDF-like formatting</span>
              </div>
              
              <div style={{ padding: '20px', overflow: 'auto', height: '100%' }}>
                <div dangerouslySetInnerHTML={{ __html: processedContent }} />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default MAPTemplateEditorSimple;