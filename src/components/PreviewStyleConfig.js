/**
 * Preview styling configuration and constants
 * Defines the styling properties for different preview types
 */

export const PREVIEW_TYPES = {
  SUGGESTION: {
    className: 'preview-suggestion',
    baseClassName: 'preview-base',
    backgroundColor: '#e0f2fe',
    borderColor: '#0ea5e9',
    textColor: '#0c4a6e',
    label: 'AI Suggestion',
    type: 'suggestion'
  },
  CLARIFICATION: {
    className: 'preview-clarification',
    baseClassName: 'preview-base',
    backgroundColor: '#fef3c7',
    borderColor: '#f59e0b',
    textColor: '#92400e',
    label: 'Clarification',
    type: 'clarification'
  },
  TEMPLATE: {
    className: 'preview-template',
    baseClassName: 'preview-base',
    backgroundColor: '#dcfce7',
    borderColor: '#10b981',
    textColor: '#065f46',
    label: 'Template',
    type: 'template'
  },
  REPLACEMENT: {
    className: 'preview-replacement',
    baseClassName: 'preview-base',
    backgroundColor: '#fce7f3',
    borderColor: '#ec4899',
    textColor: '#9d174d',
    label: 'Replacement',
    type: 'replacement'
  }
};

export const PREVIEW_STATE_CLASSES = {
  FOCUSED: 'preview-focused',
  ACTIVE: 'preview-active',
  NEW: 'preview-new',
  REMOVING: 'preview-removing',
  BOUNDARY_START: 'preview-boundary-start',
  BOUNDARY_END: 'preview-boundary-end'
};

export const ORIGINAL_TEXT_CLASS = 'preview-original-text';

/**
 * Get the complete CSS class string for a preview
 * @param {string} type - Preview type (suggestion, clarification, template, replacement)
 * @param {Object} options - Additional styling options
 * @param {boolean} options.focused - Whether the preview is focused
 * @param {boolean} options.active - Whether the preview is active
 * @param {boolean} options.isNew - Whether the preview is newly created
 * @param {boolean} options.isRemoving - Whether the preview is being removed
 * @param {boolean} options.boundaryStart - Whether this is the start of a preview boundary
 * @param {boolean} options.boundaryEnd - Whether this is the end of a preview boundary
 * @param {boolean} options.isOriginalText - Whether this is original text in a replacement
 * @returns {string} Complete CSS class string
 */
export function getPreviewClasses(type, options = {}) {
  const previewType = PREVIEW_TYPES[type.toUpperCase()];
  if (!previewType) {
    console.warn(`Unknown preview type: ${type}`);
    return PREVIEW_TYPES.SUGGESTION.baseClassName;
  }

  const classes = [
    previewType.baseClassName,
    previewType.className
  ];

  if (options.focused) {
    classes.push(PREVIEW_STATE_CLASSES.FOCUSED);
  }

  if (options.active) {
    classes.push(PREVIEW_STATE_CLASSES.ACTIVE);
  }

  if (options.isNew) {
    classes.push(PREVIEW_STATE_CLASSES.NEW);
  }

  if (options.isRemoving) {
    classes.push(PREVIEW_STATE_CLASSES.REMOVING);
  }

  if (options.boundaryStart) {
    classes.push(PREVIEW_STATE_CLASSES.BOUNDARY_START);
  }

  if (options.boundaryEnd) {
    classes.push(PREVIEW_STATE_CLASSES.BOUNDARY_END);
  }

  if (options.isOriginalText) {
    classes.push(ORIGINAL_TEXT_CLASS);
  }

  return classes.join(' ');
}

/**
 * Get the styling configuration for a preview type
 * @param {string} type - Preview type
 * @returns {Object} Styling configuration
 */
export function getPreviewStyling(type) {
  const previewType = PREVIEW_TYPES[type.toUpperCase()];
  if (!previewType) {
    console.warn(`Unknown preview type: ${type}`);
    return PREVIEW_TYPES.SUGGESTION;
  }

  return {
    backgroundColor: previewType.backgroundColor,
    borderColor: previewType.borderColor,
    textColor: previewType.textColor,
    className: previewType.className,
    label: previewType.label
  };
}

/**
 * Get all available preview types
 * @returns {Array<string>} Array of preview type names
 */
export function getAvailablePreviewTypes() {
  return Object.keys(PREVIEW_TYPES).map(key => PREVIEW_TYPES[key].type);
}

/**
 * Validate if a preview type is supported
 * @param {string} type - Preview type to validate
 * @returns {boolean} Whether the type is supported
 */
export function isValidPreviewType(type) {
  if (!type || typeof type !== 'string') {
    return false;
  }
  return Object.values(PREVIEW_TYPES).some(
    previewType => previewType.type === type.toLowerCase()
  );
}