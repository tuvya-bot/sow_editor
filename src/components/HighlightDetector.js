import React, { useState, useEffect } from 'react';

const HighlightDetector = ({ content, onHighlightDetected }) => {
    const [highlights, setHighlights] = useState([]);
    const [hasHighlighting, setHasHighlighting] = useState(false);

    // Highlighting patterns
    const HIGHLIGHT_PATTERNS = {
        htmlMark: /<mark[^>]*>(.*?)<\/mark>/gi,
        htmlSpan: /<span[^>]*(?:background|highlight)[^>]*>(.*?)<\/span>/gi,
        customHighlight: /==(.*?)==/g,
        criticMarkup: /\{==(.*?)==\}/g,
        boldText: /\*\*(.*?)\*\*/g,
        italicText: /\*(.*?)\*/g,
        inlineCode: /`([^`]+)`/g
    };

    useEffect(() => {
        if (content) {
            detectHighlights(content);
        }
    }, [content]);

    const detectHighlights = (text) => {
        const foundHighlights = [];
        let hasAnyHighlighting = false;

        for (const [type, pattern] of Object.entries(HIGHLIGHT_PATTERNS)) {
            const matches = [...text.matchAll(pattern)];
            
            if (matches.length > 0) {
                hasAnyHighlighting = true;
                foundHighlights.push({
                    type,
                    count: matches.length,
                    matches: matches.map(match => ({
                        fullMatch: match[0],
                        text: match[1] || match[0],
                        index: match.index
                    }))
                });
            }
        }

        setHighlights(foundHighlights);
        setHasHighlighting(hasAnyHighlighting);

        if (onHighlightDetected) {
            onHighlightDetected({
                hasHighlighting: hasAnyHighlighting,
                highlights: foundHighlights
            });
        }
    };

    const removeHighlighting = () => {
        let cleanedContent = content;
        
        // Remove highlighting patterns while preserving text
        for (const pattern of Object.values(HIGHLIGHT_PATTERNS)) {
            cleanedContent = cleanedContent.replace(pattern, (match, group1) => {
                return group1 || match.replace(/<[^>]*>/g, '');
            });
        }
        
        return cleanedContent;
    };

    const addHighlighting = (text, type = 'mark') => {
        switch (type) {
            case 'mark':
                return `<mark>${text}</mark>`;
            case 'custom':
                return `==${text}==`;
            case 'bold':
                return `**${text}**`;
            case 'italic':
                return `*${text}*`;
            case 'code':
                return `\`${text}\``;
            default:
                return `<mark>${text}</mark>`;
        }
    };

    const renderHighlightSummary = () => {
        if (!hasHighlighting) {
            return (
                <div className="no-highlights">
                    <span className="status-icon">❌</span>
                    No highlighting detected
                </div>
            );
        }

        return (
            <div className="highlights-summary">
                <div className="summary-header">
                    <span className="status-icon">✅</span>
                    Highlighting detected ({highlights.reduce((sum, h) => sum + h.count, 0)} total)
                </div>
                
                {highlights.map((highlight, index) => (
                    <div key={index} className="highlight-type">
                        <strong>{highlight.type}:</strong> {highlight.count} instances
                        <div className="highlight-examples">
                            {highlight.matches.slice(0, 3).map((match, i) => (
                                <div key={i} className="highlight-example">
                                    <code>{match.fullMatch}</code>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <div className="highlight-detector">
            <div className="detector-header">
                <h4>Highlight Detection</h4>
            </div>
            
            {renderHighlightSummary()}
            
            {hasHighlighting && (
                <div className="highlight-actions">
                    <button 
                        onClick={() => {
                            const cleaned = removeHighlighting();
                            navigator.clipboard.writeText(cleaned);
                            alert('Cleaned content copied to clipboard!');
                        }}
                        className="action-btn remove-btn"
                    >
                        Remove All Highlighting
                    </button>
                    
                    <button 
                        onClick={() => {
                            const details = {
                                hasHighlighting,
                                highlights,
                                totalCount: highlights.reduce((sum, h) => sum + h.count, 0)
                            };
                            console.log('Highlight Details:', details);
                            alert('Check console for detailed highlight information');
                        }}
                        className="action-btn info-btn"
                    >
                        Show Details
                    </button>
                </div>
            )}

            <style jsx>{`
                .highlight-detector {
                    border: 1px solid #ddd;
                    border-radius: 8px;
                    padding: 16px;
                    margin: 16px 0;
                    background: #f9f9f9;
                }

                .detector-header h4 {
                    margin: 0 0 12px 0;
                    color: #333;
                }

                .no-highlights {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    color: #666;
                    font-style: italic;
                }

                .highlights-summary {
                    color: #333;
                }

                .summary-header {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    font-weight: bold;
                    margin-bottom: 12px;
                    color: #28a745;
                }

                .status-icon {
                    font-size: 16px;
                }

                .highlight-type {
                    margin-bottom: 12px;
                    padding: 8px;
                    background: white;
                    border-radius: 4px;
                    border-left: 3px solid #007bff;
                }

                .highlight-examples {
                    margin-top: 8px;
                }

                .highlight-example {
                    margin: 4px 0;
                }

                .highlight-example code {
                    background: #f1f3f4;
                    padding: 2px 6px;
                    border-radius: 3px;
                    font-size: 12px;
                    color: #d73a49;
                }

                .highlight-actions {
                    display: flex;
                    gap: 12px;
                    margin-top: 16px;
                    padding-top: 16px;
                    border-top: 1px solid #eee;
                }

                .action-btn {
                    padding: 8px 16px;
                    border: none;
                    border-radius: 4px;
                    cursor: pointer;
                    font-size: 14px;
                    transition: background-color 0.2s;
                }

                .remove-btn {
                    background: #dc3545;
                    color: white;
                }

                .remove-btn:hover {
                    background: #c82333;
                }

                .info-btn {
                    background: #17a2b8;
                    color: white;
                }

                .info-btn:hover {
                    background: #138496;
                }
            `}</style>
        </div>
    );
};

export default HighlightDetector;
