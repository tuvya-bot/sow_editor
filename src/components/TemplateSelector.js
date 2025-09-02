import React, { useState, useEffect } from 'react';
import { FileText, Download, Clock, Users, Briefcase, Loader, ArrowLeft } from 'lucide-react';
import S3TemplateService from '../services/S3TemplateService';

const TemplateSelector = ({ onTemplateSelect, onSkip, onBack }) => {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [loadingTemplate, setLoadingTemplate] = useState(false);

  const s3TemplateService = new S3TemplateService();

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      setError(null);
      const availableTemplates = await s3TemplateService.getAvailableTemplates();
      setTemplates(availableTemplates);
    } catch (err) {
      console.error('Error loading templates:', err);
      setError('Failed to load templates. Using default options.');
      // Set default templates on error
      setTemplates(s3TemplateService.getDefaultTemplates());
    } finally {
      setLoading(false);
    }
  };

  const handleTemplateSelect = async (template) => {
    try {
      setLoadingTemplate(true);
      setSelectedTemplate(template.id);
      
      const content = await s3TemplateService.getTemplateContent(template.id);
      onTemplateSelect(template, content);
    } catch (err) {
      console.error('Error loading template content:', err);
      setError(`Failed to load template: ${template.name}`);
    } finally {
      setLoadingTemplate(false);
      setSelectedTemplate(null);
    }
  };

  const getTemplateIcon = (templateId) => {
    switch (templateId) {
      case 'software-development':
        return <FileText size={24} className="text-blue-500" />;
      case 'consulting-services':
        return <Users size={24} className="text-green-500" />;
      case 'marketing-campaign':
        return <Briefcase size={24} className="text-purple-500" />;
      default:
        return <FileText size={24} className="text-gray-500" />;
    }
  };

  if (loading) {
    return (
      <div className="template-selector-overlay">
        <div className="template-selector-modal">
          <div className="template-selector-header">
            <h2>Loading Templates...</h2>
          </div>
          <div className="template-loading">
            <Loader size={48} className="animate-spin text-blue-500" />
            <p>Fetching available SOW templates from S3...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="template-selector-overlay">
      <div className="template-selector-modal">
        <div className="template-selector-header">
          {onBack && (
            <button 
              className="back-button"
              onClick={onBack}
              disabled={loadingTemplate}
            >
              <ArrowLeft size={20} />
              Back to Assistant
            </button>
          )}
          <h2>Choose a SOW Template</h2>
          <p>Select a professional template to get started, or skip to create from scratch</p>
        </div>

        {error && (
          <div className="template-error">
            <p>⚠️ {error}</p>
          </div>
        )}

        <div className="template-grid">
          {templates.map((template) => (
            <div
              key={template.id}
              className={`template-card ${selectedTemplate === template.id ? 'loading' : ''}`}
              onClick={() => handleTemplateSelect(template)}
            >
              <div className="template-card-header">
                {getTemplateIcon(template.id)}
                <h3>{template.name}</h3>
              </div>
              
              <div className="template-card-content">
                <p className="template-description">{template.description}</p>
                
                {template.lastModified && (
                  <div className="template-meta">
                    <Clock size={14} />
                    <span>Updated {new Date(template.lastModified).toLocaleDateString()}</span>
                  </div>
                )}
              </div>
              
              <div className="template-card-footer">
                {selectedTemplate === template.id && loadingTemplate ? (
                  <div className="template-card-loading">
                    <Loader size={16} className="animate-spin" />
                    <span>Loading...</span>
                  </div>
                ) : (
                  <div className="template-card-action">
                    <Download size={16} />
                    <span>Use Template</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="template-selector-footer">
          <button 
            className="skip-button"
            onClick={onSkip}
            disabled={loadingTemplate}
          >
            Skip - Start from Scratch
          </button>
          
          <button 
            className="refresh-button"
            onClick={loadTemplates}
            disabled={loading || loadingTemplate}
          >
            Refresh Templates
          </button>
        </div>
      </div>

      <style jsx>{`
        .template-selector-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          backdrop-filter: blur(4px);
        }

        .template-selector-modal {
          background: white;
          border-radius: 12px;
          padding: 32px;
          max-width: 800px;
          max-height: 90vh;
          overflow-y: auto;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
        }

        .template-selector-header {
          text-align: center;
          margin-bottom: 32px;
        }

        .template-selector-header h2 {
          font-size: 28px;
          font-weight: 700;
          color: #1f2937;
          margin: 0 0 8px 0;
        }

        .template-selector-header p {
          font-size: 16px;
          color: #6b7280;
          margin: 0;
        }

        .template-error {
          background: #fef2f2;
          border: 1px solid #fecaca;
          border-radius: 8px;
          padding: 12px;
          margin-bottom: 24px;
          text-align: center;
        }

        .template-error p {
          color: #dc2626;
          margin: 0;
          font-size: 14px;
        }

        .template-loading {
          text-align: center;
          padding: 48px;
        }

        .template-loading p {
          margin-top: 16px;
          color: #6b7280;
          font-size: 16px;
        }

        .template-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 20px;
          margin-bottom: 32px;
        }

        .template-card {
          border: 2px solid #e5e7eb;
          border-radius: 12px;
          padding: 24px;
          cursor: pointer;
          transition: all 0.2s ease;
          background: white;
        }

        .template-card:hover {
          border-color: #3b82f6;
          box-shadow: 0 4px 12px rgba(59, 130, 246, 0.15);
          transform: translateY(-2px);
        }

        .template-card.loading {
          border-color: #3b82f6;
          cursor: not-allowed;
        }

        .template-card-header {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 16px;
        }

        .template-card-header h3 {
          font-size: 18px;
          font-weight: 600;
          color: #1f2937;
          margin: 0;
        }

        .template-card-content {
          margin-bottom: 20px;
        }

        .template-description {
          color: #6b7280;
          font-size: 14px;
          line-height: 1.5;
          margin: 0 0 12px 0;
        }

        .template-meta {
          display: flex;
          align-items: center;
          gap: 6px;
          color: #9ca3af;
          font-size: 12px;
        }

        .template-card-footer {
          border-top: 1px solid #f3f4f6;
          padding-top: 16px;
        }

        .template-card-action,
        .template-card-loading {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #3b82f6;
          font-size: 14px;
          font-weight: 500;
        }

        .template-card-loading {
          color: #6b7280;
        }

        .template-selector-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding-top: 24px;
          border-top: 1px solid #e5e7eb;
        }

        .skip-button,
        .refresh-button {
          padding: 12px 24px;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s ease;
          border: none;
        }

        .skip-button {
          background: #f3f4f6;
          color: #6b7280;
        }

        .skip-button:hover:not(:disabled) {
          background: #e5e7eb;
          color: #374151;
        }

        .refresh-button {
          background: #3b82f6;
          color: white;
        }

        .refresh-button:hover:not(:disabled) {
          background: #2563eb;
        }

        .skip-button:disabled,
        .refresh-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .animate-spin {
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
};

export default TemplateSelector;
