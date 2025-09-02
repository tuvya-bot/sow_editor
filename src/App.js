import React, { useState } from 'react';
import MAPTemplateEditor from './components/MAPTemplateEditor';
import './App.css';
import './AppEnhanced.css';

function App() {
  const [showTemplateSelector, setShowTemplateSelector] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [templateContent, setTemplateContent] = useState('');

  const handleTemplateSelect = (template, content) => {
    console.log('Template selected:', template.name);
    setSelectedTemplate(template);
    setTemplateContent(content);
    setShowTemplateSelector(false);
  };

  const handleSkipTemplate = () => {
    console.log('User chose to start from scratch');
    setSelectedTemplate(null);
    setTemplateContent('');
    setShowTemplateSelector(false);
  };

  const handleResetTemplate = () => {
    setShowTemplateSelector(true);
    setSelectedTemplate(null);
    setTemplateContent('');
  };

  // Auto-load MAP template on startup
  const handleLoadMAPTemplate = async () => {
    try {
      console.log('🔄 Loading MAP template...');
      const response = await fetch('/MAPMobilizeSOWTemplate.md');
      if (response.ok) {
        const content = await response.text();
        console.log('📝 Template loaded, length:', content.length);
        
        const mapTemplate = {
          name: 'MAP Mobilize SOW Template',
          description: 'AWS Migration Acceleration Program - Mobilize Phase Statement of Work',
          category: 'AWS Migration'
        };
        
        setSelectedTemplate(mapTemplate);
        setTemplateContent(content);
        setShowTemplateSelector(false);
        console.log('✅ Template state updated');
      } else {
        console.error('❌ Failed to load template:', response.status);
      }
    } catch (error) {
      console.error('❌ Error loading MAP template:', error);
    }
  };

  // Load template automatically on component mount
  React.useEffect(() => {
    handleLoadMAPTemplate();
  }, []);

  return (
    <div className="App">
      <MAPTemplateEditor 
        initialTemplate={selectedTemplate}
        initialContent={templateContent}
        onResetTemplate={handleResetTemplate}
      />
    </div>
  );
}

export default App;
