import React, { useState, useEffect, useRef } from 'react';
import { HelpCircle, X, ChevronRight, BookOpen, Lightbulb, CheckCircle } from 'lucide-react';
import HelpContentService from '../services/HelpContentService';

const ContextualHelp = ({ 
  sectionType, 
  currentContent = '', 
  position = 'right',
  className = '',
  onClose 
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [activeTab, setActiveTab] = useState('tips');
  const [helpContent, setHelpContent] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const helpService = useRef(new HelpContentService());
  const helpRef = useRef(null);

  useEffect(() => {
    if (sectionType) {
      const content = helpService.current.getContextualHelp(sectionType, currentContent);
      setHelpContent(content);
    }
  }, [sectionType, currentContent]);

  useEffect(() => {
    if (searchQuery.trim()) {
      const results = helpService.current.searchHelp(searchQuery);
      setSearchResults(results);
    } else {
      setSearchResults([]);
    }
  }, [searchQuery]);

  const handleToggleVisibility = () => {
    setIsVisible(!isVisible);
  };

  const handleClose = () => {
    setIsVisible(false);
    if (onClose) onClose();
  };

  const handleSearchResultClick = (result) => {
    let content;
    switch (result.type) {
      case 'section':
        content = helpService.current.getSectionHelp(result.key);
        break;
      case 'general':
        content = helpService.current.getGeneralHelp(result.key);
        break;
      case 'tutorial':
        content = helpService.current.getTutorial(result.key);
        break;
      default:
        content = null;
    }
    
    if (content) {
      setHelpContent(content);
      setActiveTab(result.type === 'tutorial' ? 'tutorial' : 'tips');
      setSearchQuery('');
      setSearchResults([]);
    }
  };

  if (!helpContent) {
    return (
      <div className={`contextual-help-trigger ${className}`}>
        <button
          onClick={handleToggleVisibility}
          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
          title="Get help"
        >
          <HelpCircle size={20} />
        </button>
      </div>
    );
  }

  return (
    <div className={`contextual-help ${className}`}>
      {/* Help Trigger Button */}
      <button
        onClick={handleToggleVisibility}
        className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
        title="Get help"
      >
        <HelpCircle size={20} />
      </button>

      {/* Help Panel */}
      {isVisible && (
        <div
          ref={helpRef}
          className={`absolute z-50 w-80 bg-white border border-gray-200 rounded-lg shadow-lg ${
            position === 'left' ? 'right-full mr-2' : 'left-full ml-2'
          } top-0`}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">
              {helpContent.title || 'Help & Guidance'}
            </h3>
            <button
              onClick={handleClose}
              className="p-1 text-gray-400 hover:text-gray-600 rounded"
            >
              <X size={16} />
            </button>
          </div>

          {/* Search */}
          <div className="p-4 border-b border-gray-200">
            <input
              type="text"
              placeholder="Search help content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            
            {/* Search Results */}
            {searchResults.length > 0 && (
              <div className="mt-2 max-h-32 overflow-y-auto">
                {searchResults.map((result, index) => (
                  <button
                    key={index}
                    onClick={() => handleSearchResultClick(result)}
                    className="w-full text-left px-2 py-1 text-sm text-gray-700 hover:bg-gray-100 rounded"
                  >
                    <div className="font-medium">{result.title}</div>
                    <div className="text-xs text-gray-500 capitalize">{result.type}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Tabs */}
          <div className="flex border-b border-gray-200">
            <button
              onClick={() => setActiveTab('tips')}
              className={`flex-1 px-4 py-2 text-sm font-medium ${
                activeTab === 'tips'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <Lightbulb size={16} className="inline mr-1" />
              Tips
            </button>
            <button
              onClick={() => setActiveTab('examples')}
              className={`flex-1 px-4 py-2 text-sm font-medium ${
                activeTab === 'examples'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <BookOpen size={16} className="inline mr-1" />
              Examples
            </button>
            {helpContent.steps && (
              <button
                onClick={() => setActiveTab('tutorial')}
                className={`flex-1 px-4 py-2 text-sm font-medium ${
                  activeTab === 'tutorial'
                    ? 'text-blue-600 border-b-2 border-blue-600'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <CheckCircle size={16} className="inline mr-1" />
                Tutorial
              </button>
            )}
          </div>

          {/* Content */}
          <div className="p-4 max-h-96 overflow-y-auto">
            {/* Description */}
            {helpContent.description && (
              <div className="mb-4">
                <p className="text-sm text-gray-600">{helpContent.description}</p>
              </div>
            )}

            {/* Tips Tab */}
            {activeTab === 'tips' && (
              <div className="space-y-4">
                {/* Regular Tips */}
                {helpContent.tips && helpContent.tips.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-900 mb-2">General Tips</h4>
                    <ul className="space-y-2">
                      {helpContent.tips.map((tip, index) => (
                        <li key={index} className="flex items-start">
                          <ChevronRight size={14} className="text-blue-500 mt-0.5 mr-2 flex-shrink-0" />
                          <span className="text-sm text-gray-700">{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Contextual Tips */}
                {helpContent.contextualTips && helpContent.contextualTips.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-900 mb-2">For Your Content</h4>
                    <ul className="space-y-2">
                      {helpContent.contextualTips.map((tip, index) => (
                        <li key={index} className="flex items-start">
                          <Lightbulb size={14} className="text-yellow-500 mt-0.5 mr-2 flex-shrink-0" />
                          <span className="text-sm text-gray-700">{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Best Practices */}
                {helpContent.bestPractices && helpContent.bestPractices.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-900 mb-2">Best Practices</h4>
                    <ul className="space-y-2">
                      {helpContent.bestPractices.map((practice, index) => (
                        <li key={index} className="flex items-start">
                          <CheckCircle size={14} className="text-green-500 mt-0.5 mr-2 flex-shrink-0" />
                          <span className="text-sm text-gray-700">{practice}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Examples Tab */}
            {activeTab === 'examples' && (
              <div className="space-y-4">
                {helpContent.examples && helpContent.examples.length > 0 ? (
                  helpContent.examples.map((example, index) => (
                    <div key={index} className="bg-gray-50 p-3 rounded-md">
                      <pre className="text-sm text-gray-700 whitespace-pre-wrap font-sans">
                        {example}
                      </pre>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-gray-500">No examples available for this section.</p>
                )}

                {/* Content Suggestions */}
                {helpContent.suggestions && helpContent.suggestions.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-900 mb-2">Suggestions</h4>
                    {helpContent.suggestions.map((suggestion, index) => (
                      <div key={index} className="bg-blue-50 p-3 rounded-md">
                        <h5 className="text-sm font-medium text-blue-900 mb-1">
                          {suggestion.title}
                        </h5>
                        <pre className="text-sm text-blue-700 whitespace-pre-wrap font-sans">
                          {suggestion.content}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tutorial Tab */}
            {activeTab === 'tutorial' && helpContent.steps && (
              <div className="space-y-4">
                {helpContent.steps.map((step, index) => (
                  <div key={index} className="border-l-4 border-blue-500 pl-4">
                    <h4 className="text-sm font-medium text-gray-900 mb-1">
                      {index + 1}. {step.title}
                    </h4>
                    <p className="text-sm text-gray-600 mb-2">{step.description}</p>
                    {step.action && (
                      <p className="text-xs text-blue-600 font-medium">
                        Action: {step.action}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// Tooltip component for quick help
export const HelpTooltip = ({ content, children, position = 'top' }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
  const triggerRef = useRef(null);

  const handleMouseEnter = (e) => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      let x, y;

      switch (position) {
        case 'top':
          x = rect.left + rect.width / 2;
          y = rect.top - 10;
          break;
        case 'bottom':
          x = rect.left + rect.width / 2;
          y = rect.bottom + 10;
          break;
        case 'left':
          x = rect.left - 10;
          y = rect.top + rect.height / 2;
          break;
        case 'right':
          x = rect.right + 10;
          y = rect.top + rect.height / 2;
          break;
        default:
          x = rect.left + rect.width / 2;
          y = rect.top - 10;
      }

      setTooltipPosition({ x, y });
      setIsVisible(true);
    }
  };

  const handleMouseLeave = () => {
    setIsVisible(false);
  };

  return (
    <>
      <div
        ref={triggerRef}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="inline-block"
      >
        {children}
      </div>
      
      {isVisible && (
        <div
          className="fixed z-50 px-2 py-1 text-xs text-white bg-gray-900 rounded shadow-lg pointer-events-none"
          style={{
            left: tooltipPosition.x,
            top: tooltipPosition.y,
            transform: position === 'top' || position === 'bottom' 
              ? 'translateX(-50%)' 
              : position === 'left' 
                ? 'translateX(-100%)' 
                : 'translateY(-50%)'
          }}
        >
          {content}
        </div>
      )}
    </>
  );
};

export default ContextualHelp;