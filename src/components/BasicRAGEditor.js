import React, { useState, useEffect } from 'react';
import { S3Client, ListObjectsV2Command, GetObjectCommand } from '@aws-sdk/client-s3';

const BasicRAGEditor = () => {
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [editorContent, setEditorContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Initialize S3 client
  const s3Client = new S3Client({
    region: process.env.REACT_APP_AWS_REGION || 'us-east-1',
    credentials: {
      accessKeyId: process.env.REACT_APP_AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.REACT_APP_AWS_SECRET_ACCESS_KEY,
      sessionToken: process.env.REACT_APP_AWS_SESSION_TOKEN,
    },
  });

  const bucketName = process.env.REACT_APP_S3_TEMPLATES_BUCKET || 'sow-templates-demo-bucket';

  // Fetch available templates from S3 (Retrieval component of RAG)
  const fetchTemplates = async () => {
    try {
      setLoading(true);
      setError(null);

      console.log('🔍 Fetching templates from S3...');
      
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

      setTemplates(templateList);
      console.log(`✅ Found ${templateList.length} templates`);
      
    } catch (err) {
      console.error('❌ Error fetching templates:', err);
      setError(`Failed to fetch templates: ${err.message}`);
      
      // Fallback to default templates
      setTemplates([
        { key: 'default-software', name: 'software-development', displayName: 'Software Development SOW' },
        { key: 'default-consulting', name: 'consulting-services', displayName: 'Consulting Services SOW' },
        { key: 'default-marketing', name: 'marketing-campaign', displayName: 'Marketing Campaign SOW' },
        { key: 'default-analytics', name: 'data-analytics', displayName: 'Data Analytics SOW' }
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Load template content from S3 (Augmentation component of RAG)
  const loadTemplate = async (template) => {
    try {
      setLoading(true);
      setError(null);
      setSelectedTemplate(template);

      console.log(`📄 Loading template: ${template.displayName}`);

      if (template.key.startsWith('default-')) {
        // Load default template content
        const defaultContent = getDefaultTemplateContent(template.name);
        setEditorContent(defaultContent);
        console.log('✅ Loaded default template');
        return;
      }

      const command = new GetObjectCommand({
        Bucket: bucketName,
        Key: template.key
      });

      const response = await s3Client.send(command);
      const content = await response.Body.transformToString();
      
      setEditorContent(content);
      console.log('✅ Template loaded successfully');
      
    } catch (err) {
      console.error('❌ Error loading template:', err);
      setError(`Failed to load template: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Format template name for display
  const formatTemplateName = (fileName) => {
    return fileName
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase())
      .trim();
  };

  // Get default template content (fallback)
  const getDefaultTemplateContent = (templateName) => {
    const defaultTemplates = {
      'software-development': `# Software Development Statement of Work

## 1. Project Overview
This Statement of Work outlines the development of a custom software solution.

## 2. Scope of Work
### 2.1 Deliverables
- Requirements Analysis Document
- System Design Documentation
- Software Development
- Testing & Quality Assurance
- Deployment & Documentation

## 3. Timeline
- Phase 1: Discovery & Planning (2 weeks)
- Phase 2: Design & Architecture (3 weeks)
- Phase 3: Development (8 weeks)
- Phase 4: Testing & Deployment (2 weeks)

## 4. Payment Terms
- 25% upon project initiation
- 25% upon completion of Phase 2
- 25% upon completion of Phase 3
- 25% upon final delivery and acceptance`,

      'consulting-services': `# Consulting Services Statement of Work

## 1. Project Overview
This Statement of Work defines consulting services for business improvement.

## 2. Scope of Work
### 2.1 Consulting Services
- Business Process Analysis
- Strategic Recommendations
- Implementation Support

## 3. Timeline
- Week 1-2: Discovery Phase
- Week 3-4: Analysis Phase
- Week 5-6: Recommendations Phase

## 4. Investment
- Professional consulting fees: [To be specified]
- Payment terms: Net 30 days`,

      'marketing-campaign': `# Marketing Campaign Statement of Work

## 1. Campaign Overview
Comprehensive marketing campaign development and execution.

## 2. Scope of Work
### 2.1 Campaign Strategy & Planning
- Market Research & Analysis
- Campaign Strategy Development

### 2.2 Creative Development
- Brand & Creative Assets
- Content Creation

## 3. Timeline
- Phase 1: Strategy & Planning (2 weeks)
- Phase 2: Creative Development (3 weeks)
- Phase 3: Campaign Launch (1 week)
- Phase 4: Execution & Optimization (8 weeks)`,

      'data-analytics': `# Data Analytics Statement of Work

## 1. Project Overview
Data analytics services to transform raw data into actionable insights.

## 2. Scope of Work
### 2.1 Data Assessment & Strategy
- Current State Analysis
- Analytics Strategy Development

### 2.2 Data Infrastructure
- Data Pipeline Development
- Analytics Platform Setup

## 3. Timeline
- Phase 1: Assessment & Planning (2 weeks)
- Phase 2: Infrastructure Development (4 weeks)
- Phase 3: Analytics Implementation (4 weeks)
- Phase 4: Testing & Training (2 weeks)`
    };

    return defaultTemplates[templateName] || '# New Statement of Work\n\nStart writing your SOW here...';
  };

  // Load templates on component mount
  useEffect(() => {
    fetchTemplates();
  }, []);

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'Arial, sans-serif' }}>
      {/* Template Selector Sidebar */}
      <div style={{ 
        width: '300px', 
        backgroundColor: '#f8f9fa', 
        borderRight: '1px solid #dee2e6',
        padding: '20px',
        overflowY: 'auto'
      }}>
        <h2 style={{ margin: '0 0 20px 0', fontSize: '18px', color: '#333' }}>
          📋 RAG Templates
        </h2>
        
        <button
          onClick={fetchTemplates}
          disabled={loading}
          style={{
            width: '100%',
            padding: '8px 12px',
            marginBottom: '20px',
            backgroundColor: '#007bff',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.6 : 1
          }}
        >
          {loading ? '🔄 Loading...' : '🔄 Refresh Templates'}
        </button>

        {error && (
          <div style={{
            padding: '10px',
            backgroundColor: '#f8d7da',
            color: '#721c24',
            borderRadius: '4px',
            marginBottom: '20px',
            fontSize: '14px'
          }}>
            ⚠️ {error}
          </div>
        )}

        <div>
          <h3 style={{ fontSize: '14px', color: '#666', marginBottom: '10px' }}>
            Available Templates ({templates.length})
          </h3>
          
          {templates.map((template, index) => (
            <div
              key={template.key || index}
              onClick={() => loadTemplate(template)}
              style={{
                padding: '12px',
                marginBottom: '8px',
                backgroundColor: selectedTemplate?.key === template.key ? '#e3f2fd' : 'white',
                border: '1px solid #dee2e6',
                borderRadius: '4px',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                if (selectedTemplate?.key !== template.key) {
                  e.target.style.backgroundColor = '#f1f3f4';
                }
              }}
              onMouseLeave={(e) => {
                if (selectedTemplate?.key !== template.key) {
                  e.target.style.backgroundColor = 'white';
                }
              }}
            >
              <div style={{ fontWeight: '500', fontSize: '14px', color: '#333' }}>
                {template.displayName}
              </div>
              {template.size && (
                <div style={{ fontSize: '12px', color: '#666', marginTop: '4px' }}>
                  {Math.round(template.size / 1024)} KB
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Text Editor */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Header */}
        <div style={{
          padding: '15px 20px',
          backgroundColor: 'white',
          borderBottom: '1px solid #dee2e6',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <h1 style={{ margin: 0, fontSize: '20px', color: '#333' }}>
            {selectedTemplate ? `📄 ${selectedTemplate.displayName}` : '📝 Basic RAG Editor'}
          </h1>
          
          {selectedTemplate && (
            <div style={{ fontSize: '12px', color: '#666' }}>
              Source: {selectedTemplate.key.startsWith('default-') ? 'Default Template' : 'S3 Bucket'}
            </div>
          )}
        </div>

        {/* Editor Content */}
        <div style={{ flex: 1, padding: '20px' }}>
          {loading ? (
            <div style={{ 
              display: 'flex', 
              justifyContent: 'center', 
              alignItems: 'center', 
              height: '200px',
              color: '#666'
            }}>
              <div>
                <div style={{ fontSize: '24px', marginBottom: '10px' }}>🔄</div>
                <div>Loading template...</div>
              </div>
            </div>
          ) : (
            <textarea
              value={editorContent}
              onChange={(e) => setEditorContent(e.target.value)}
              placeholder="Select a template from the sidebar to load content, or start writing your own SOW..."
              style={{
                width: '100%',
                height: '100%',
                border: '1px solid #dee2e6',
                borderRadius: '4px',
                padding: '15px',
                fontSize: '14px',
                fontFamily: 'Monaco, Consolas, monospace',
                lineHeight: '1.5',
                resize: 'none',
                outline: 'none'
              }}
            />
          )}
        </div>

        {/* Status Bar */}
        <div style={{
          padding: '10px 20px',
          backgroundColor: '#f8f9fa',
          borderTop: '1px solid #dee2e6',
          fontSize: '12px',
          color: '#666',
          display: 'flex',
          justifyContent: 'space-between'
        }}>
          <div>
            RAG Status: {templates.length > 0 ? '✅ Templates Loaded' : '❌ No Templates'}
          </div>
          <div>
            Characters: {editorContent.length} | Words: {editorContent.split(/\s+/).filter(w => w.length > 0).length}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BasicRAGEditor;
