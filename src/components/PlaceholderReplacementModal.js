import React, { useState, useEffect } from 'react';
import './PlaceholderReplacementModal.css';

const PlaceholderReplacementModal = ({ 
  isOpen, 
  onClose, 
  placeholder, 
  onReplace, 
  onSkip,
  currentIndex,
  totalCount 
}) => {
  const [inputValue, setInputValue] = useState('');
  const [suggestions, setSuggestions] = useState([]);

  // Generate contextual suggestions based on placeholder text
  useEffect(() => {
    if (placeholder) {
      const placeholderText = placeholder.toLowerCase();
      let contextualSuggestions = [];

      if (placeholderText.includes('client name')) {
        contextualSuggestions = ['Acme Corporation', 'TechCorp Inc.', 'Global Solutions Ltd.', 'Innovation Partners'];
      } else if (placeholderText.includes('client address')) {
        contextualSuggestions = ['123 Business Ave, City, State 12345', '456 Corporate Blvd, Suite 100, City, State 67890'];
      } else if (placeholderText.includes('industry') || placeholderText.includes('sector')) {
        contextualSuggestions = ['Technology', 'Healthcare', 'Financial Services', 'Manufacturing', 'Retail'];
      } else if (placeholderText.includes('description')) {
        contextualSuggestions = ['Cloud-based software solutions', 'Enterprise data management', 'Digital transformation services'];
      } else if (placeholderText.includes('focus areas')) {
        contextualSuggestions = ['Cost optimization', 'Security enhancement', 'Scalability improvement', 'Performance optimization'];
      } else if (placeholderText.includes('target audience') || placeholderText.includes('market')) {
        contextualSuggestions = ['Enterprise customers', 'Small to medium businesses', 'Government agencies', 'Healthcare providers'];
      } else if (placeholderText.includes('date') || placeholderText.includes('dd')) {
        const today = new Date();
        const formatted = today.toLocaleDateString('en-US', { 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        });
        contextualSuggestions = [formatted, 'January 1, 2024', 'December 31, 2024'];
      }

      setSuggestions(contextualSuggestions);
    }
  }, [placeholder]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (inputValue.trim()) {
      onReplace(inputValue.trim());
      setInputValue('');
    }
  };

  const handleSuggestionClick = (suggestion) => {
    setInputValue(suggestion);
  };

  const handleSkip = () => {
    onSkip();
    setInputValue('');
  };

  if (!isOpen) return null;

  return (
    <div className="placeholder-modal-overlay">
      <div className="placeholder-modal">
        <div className="placeholder-modal-header">
          <h3>Replace Placeholder</h3>
          <div className="placeholder-progress">
            {currentIndex + 1} of {totalCount}
          </div>
        </div>

        <div className="placeholder-modal-content">
          <div className="placeholder-info">
            <label>Found placeholder:</label>
            <div className="placeholder-display">
              <span className="placeholder-text">{placeholder}</span>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label htmlFor="replacement-input">Enter replacement text:</label>
              <input
                id="replacement-input"
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Type your replacement text here..."
                autoFocus
              />
            </div>

            {suggestions.length > 0 && (
              <div className="suggestions">
                <label>Suggestions:</label>
                <div className="suggestion-buttons">
                  {suggestions.map((suggestion, index) => (
                    <button
                      key={index}
                      type="button"
                      className="suggestion-btn"
                      onClick={() => handleSuggestionClick(suggestion)}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="modal-actions">
              <button type="submit" className="btn-replace" disabled={!inputValue.trim()}>
                Replace
              </button>
              <button type="button" className="btn-skip" onClick={handleSkip}>
                Skip
              </button>
              <button type="button" className="btn-cancel" onClick={onClose}>
                Cancel All
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default PlaceholderReplacementModal;
