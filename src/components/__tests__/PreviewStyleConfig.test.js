import {
  PREVIEW_TYPES,
  PREVIEW_STATE_CLASSES,
  ORIGINAL_TEXT_CLASS,
  getPreviewClasses,
  getPreviewStyling,
  getAvailablePreviewTypes,
  isValidPreviewType
} from '../PreviewStyleConfig';

describe('PreviewStyleConfig', () => {
  describe('PREVIEW_TYPES', () => {
    test('should have all required preview types', () => {
      expect(PREVIEW_TYPES.SUGGESTION).toBeDefined();
      expect(PREVIEW_TYPES.CLARIFICATION).toBeDefined();
      expect(PREVIEW_TYPES.TEMPLATE).toBeDefined();
      expect(PREVIEW_TYPES.REPLACEMENT).toBeDefined();
    });

    test('should have correct color schemes for each type', () => {
      // AI suggestions should be blue-tinted
      expect(PREVIEW_TYPES.SUGGESTION.backgroundColor).toBe('#e0f2fe');
      expect(PREVIEW_TYPES.SUGGESTION.borderColor).toBe('#0ea5e9');
      
      // Template insertions should be green-tinted
      expect(PREVIEW_TYPES.TEMPLATE.backgroundColor).toBe('#dcfce7');
      expect(PREVIEW_TYPES.TEMPLATE.borderColor).toBe('#10b981');
      
      // Clarification revisions should be yellow-tinted
      expect(PREVIEW_TYPES.CLARIFICATION.backgroundColor).toBe('#fef3c7');
      expect(PREVIEW_TYPES.CLARIFICATION.borderColor).toBe('#f59e0b');
      
      // Replacements should be pink-tinted
      expect(PREVIEW_TYPES.REPLACEMENT.backgroundColor).toBe('#fce7f3');
      expect(PREVIEW_TYPES.REPLACEMENT.borderColor).toBe('#ec4899');
    });

    test('should have consistent structure for all types', () => {
      Object.values(PREVIEW_TYPES).forEach(type => {
        expect(type).toHaveProperty('className');
        expect(type).toHaveProperty('baseClassName');
        expect(type).toHaveProperty('backgroundColor');
        expect(type).toHaveProperty('borderColor');
        expect(type).toHaveProperty('textColor');
        expect(type).toHaveProperty('label');
        expect(type).toHaveProperty('type');
      });
    });
  });

  describe('getPreviewClasses', () => {
    test('should return base classes for simple preview', () => {
      const classes = getPreviewClasses('suggestion');
      expect(classes).toContain('preview-base');
      expect(classes).toContain('preview-suggestion');
    });

    test('should add state classes when options are provided', () => {
      const classes = getPreviewClasses('suggestion', {
        focused: true,
        active: true,
        isNew: true
      });
      
      expect(classes).toContain('preview-base');
      expect(classes).toContain('preview-suggestion');
      expect(classes).toContain('preview-focused');
      expect(classes).toContain('preview-active');
      expect(classes).toContain('preview-new');
    });

    test('should add boundary classes', () => {
      const classes = getPreviewClasses('template', {
        boundaryStart: true,
        boundaryEnd: true
      });
      
      expect(classes).toContain('preview-boundary-start');
      expect(classes).toContain('preview-boundary-end');
    });

    test('should add original text class for replacements', () => {
      const classes = getPreviewClasses('replacement', {
        isOriginalText: true
      });
      
      expect(classes).toContain('preview-original-text');
    });

    test('should handle case insensitive type names', () => {
      const classes1 = getPreviewClasses('SUGGESTION');
      const classes2 = getPreviewClasses('suggestion');
      const classes3 = getPreviewClasses('Suggestion');
      
      expect(classes1).toBe(classes2);
      expect(classes2).toBe(classes3);
    });

    test('should fallback to suggestion for unknown types', () => {
      const classes = getPreviewClasses('unknown');
      expect(classes).toBe('preview-base');
    });
  });

  describe('getPreviewStyling', () => {
    test('should return correct styling for each type', () => {
      const suggestionStyling = getPreviewStyling('suggestion');
      expect(suggestionStyling.backgroundColor).toBe('#e0f2fe');
      expect(suggestionStyling.borderColor).toBe('#0ea5e9');
      expect(suggestionStyling.className).toBe('preview-suggestion');
      expect(suggestionStyling.label).toBe('AI Suggestion');
    });

    test('should handle case insensitive type names', () => {
      const styling1 = getPreviewStyling('TEMPLATE');
      const styling2 = getPreviewStyling('template');
      
      expect(styling1).toEqual(styling2);
    });

    test('should fallback to suggestion for unknown types', () => {
      const styling = getPreviewStyling('unknown');
      expect(styling.backgroundColor).toBe('#e0f2fe');
      expect(styling.borderColor).toBe('#0ea5e9');
      expect(styling.textColor).toBe('#0c4a6e');
      expect(styling.className).toBe('preview-suggestion');
      expect(styling.label).toBe('AI Suggestion');
    });
  });

  describe('getAvailablePreviewTypes', () => {
    test('should return all available preview types', () => {
      const types = getAvailablePreviewTypes();
      expect(types).toContain('suggestion');
      expect(types).toContain('clarification');
      expect(types).toContain('template');
      expect(types).toContain('replacement');
      expect(types).toHaveLength(4);
    });
  });

  describe('isValidPreviewType', () => {
    test('should return true for valid types', () => {
      expect(isValidPreviewType('suggestion')).toBe(true);
      expect(isValidPreviewType('clarification')).toBe(true);
      expect(isValidPreviewType('template')).toBe(true);
      expect(isValidPreviewType('replacement')).toBe(true);
    });

    test('should handle case insensitive validation', () => {
      expect(isValidPreviewType('SUGGESTION')).toBe(true);
      expect(isValidPreviewType('Template')).toBe(true);
    });

    test('should return false for invalid types', () => {
      expect(isValidPreviewType('unknown')).toBe(false);
      expect(isValidPreviewType('')).toBe(false);
      expect(isValidPreviewType(null)).toBe(false);
    });
  });
});