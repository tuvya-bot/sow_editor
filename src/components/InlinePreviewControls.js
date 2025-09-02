import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Check, X } from 'lucide-react';

const InlinePreviewControls = ({ 
  previewId, 
  position, 
  onAccept, 
  onReject,
  type,
  isVisible = false,
  onVisibilityChange
}) => {
  const controlsRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);
  const [optimalPosition, setOptimalPosition] = useState(position);

  // Calculate optimal position to avoid obstruction
  const calculateOptimalPosition = useCallback(() => {
    if (!controlsRef.current || !position) return position;
    
    const rect = controlsRef.current.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    
    let x = position.x;
    let y = position.y;
    
    // Default: position above and centered on the preview text
    x = x - (rect.width / 2);
    y = y - rect.height - 8; // 8px gap above preview
    
    // Adjust horizontal position if controls would go off-screen
    if (x < 8) {
      x = 8; // 8px margin from left edge
    } else if (x + rect.width > viewportWidth - 8) {
      x = viewportWidth - rect.width - 8; // 8px margin from right edge
    }
    
    // Adjust vertical position if controls would go off-screen
    if (y < 8) {
      // Not enough room above, position below the preview
      y = position.y + 24; // Approximate line height + gap
    }
    
    // Ensure controls don't go below viewport
    if (y + rect.height > viewportHeight - 8) {
      y = viewportHeight - rect.height - 8;
    }
    
    return { x, y };
  }, [position]);

  // Update optimal position when position changes or component mounts
  useEffect(() => {
    const newPosition = calculateOptimalPosition();
    setOptimalPosition(newPosition);
  }, [position, calculateOptimalPosition]);

  // Handle window resize to recalculate position
  useEffect(() => {
    const handleResize = () => {
      const newPosition = calculateOptimalPosition();
      setOptimalPosition(newPosition);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [calculateOptimalPosition]);

  // Handle accept action
  const handleAccept = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    onAccept(previewId);
  }, [previewId, onAccept]);

  // Handle reject action
  const handleReject = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    onReject(previewId);
  }, [previewId, onReject]);

  // Handle mouse enter/leave for hover detection
  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
    if (onVisibilityChange) {
      onVisibilityChange(previewId, true);
    }
  }, [previewId, onVisibilityChange]);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    if (onVisibilityChange) {
      onVisibilityChange(previewId, false);
    }
  }, [previewId, onVisibilityChange]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Only handle shortcuts when controls are visible and focused
      if (!isVisible && !isHovered) return;
      
      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case 'Enter':
            e.preventDefault();
            handleAccept(e);
            break;
          case 'Backspace':
            e.preventDefault();
            handleReject(e);
            break;
          default:
            break;
        }
      }
      
      if (e.key === 'Escape') {
        e.preventDefault();
        if (onVisibilityChange) {
          onVisibilityChange(previewId, false);
        }
      }
    };

    if (isVisible || isHovered) {
      if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('keydown', handleKeyDown);
        return () => {
          if (typeof document !== 'undefined' && document.removeEventListener) {
            document.removeEventListener('keydown', handleKeyDown);
          }
        };
      }
    }
  }, [isVisible, isHovered, previewId, handleAccept, handleReject, onVisibilityChange]);

  // Don't render if not visible and not hovered
  if (!isVisible && !isHovered) {
    return null;
  }

  // Get type-specific styling
  const getTypeStyles = () => {
    switch (type) {
      case 'suggestion':
        return {
          acceptColor: '#0ea5e9',
          rejectColor: '#ef4444',
          backgroundColor: '#ffffff',
          borderColor: '#0ea5e9'
        };
      case 'clarification':
        return {
          acceptColor: '#f59e0b',
          rejectColor: '#ef4444',
          backgroundColor: '#ffffff',
          borderColor: '#f59e0b'
        };
      case 'template':
        return {
          acceptColor: '#10b981',
          rejectColor: '#ef4444',
          backgroundColor: '#ffffff',
          borderColor: '#10b981'
        };
      case 'replacement':
        return {
          acceptColor: '#ec4899',
          rejectColor: '#ef4444',
          backgroundColor: '#ffffff',
          borderColor: '#ec4899'
        };
      default:
        return {
          acceptColor: '#6b7280',
          rejectColor: '#ef4444',
          backgroundColor: '#ffffff',
          borderColor: '#6b7280'
        };
    }
  };

  const typeStyles = getTypeStyles();

  return (
    <div
      ref={controlsRef}
      className="inline-preview-controls"
      style={{
        position: 'fixed',
        left: optimalPosition.x,
        top: optimalPosition.y,
        zIndex: 1000,
        backgroundColor: typeStyles.backgroundColor,
        border: `1px solid ${typeStyles.borderColor}`,
        borderRadius: '6px',
        padding: '4px',
        display: 'flex',
        gap: '4px',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        opacity: isVisible || isHovered ? 1 : 0,
        transform: `scale(${isVisible || isHovered ? 1 : 0.95})`,
        transition: 'opacity 0.2s ease-in-out, transform 0.2s ease-in-out',
        pointerEvents: isVisible || isHovered ? 'auto' : 'none'
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      role="toolbar"
      aria-label={`Preview controls for ${type} preview`}
    >
      <button
        className="preview-accept-btn"
        onClick={handleAccept}
        title="Accept preview (Ctrl+Enter)"
        aria-label="Accept this preview"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '24px',
          height: '24px',
          border: 'none',
          borderRadius: '4px',
          backgroundColor: 'transparent',
          color: typeStyles.acceptColor,
          cursor: 'pointer',
          transition: 'background-color 0.15s ease-in-out',
          fontSize: '0',
          padding: '0'
        }}
        onMouseEnter={(e) => {
          e.target.style.backgroundColor = `${typeStyles.acceptColor}15`;
        }}
        onMouseLeave={(e) => {
          e.target.style.backgroundColor = 'transparent';
        }}
        onFocus={(e) => {
          e.target.style.backgroundColor = `${typeStyles.acceptColor}15`;
          e.target.style.outline = `2px solid ${typeStyles.acceptColor}`;
          e.target.style.outlineOffset = '1px';
        }}
        onBlur={(e) => {
          e.target.style.backgroundColor = 'transparent';
          e.target.style.outline = 'none';
        }}
      >
        <Check size={14} strokeWidth={2} />
      </button>
      
      <button
        className="preview-reject-btn"
        onClick={handleReject}
        title="Reject preview (Ctrl+Backspace)"
        aria-label="Reject this preview"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '24px',
          height: '24px',
          border: 'none',
          borderRadius: '4px',
          backgroundColor: 'transparent',
          color: typeStyles.rejectColor,
          cursor: 'pointer',
          transition: 'background-color 0.15s ease-in-out',
          fontSize: '0',
          padding: '0'
        }}
        onMouseEnter={(e) => {
          e.target.style.backgroundColor = `${typeStyles.rejectColor}15`;
        }}
        onMouseLeave={(e) => {
          e.target.style.backgroundColor = 'transparent';
        }}
        onFocus={(e) => {
          e.target.style.backgroundColor = `${typeStyles.rejectColor}15`;
          e.target.style.outline = `2px solid ${typeStyles.rejectColor}`;
          e.target.style.outlineOffset = '1px';
        }}
        onBlur={(e) => {
          e.target.style.backgroundColor = 'transparent';
          e.target.style.outline = 'none';
        }}
      >
        <X size={14} strokeWidth={2} />
      </button>
    </div>
  );
};

export default InlinePreviewControls;