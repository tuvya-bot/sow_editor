import { SuggestionEngine } from '../SuggestionEngine';

describe('SuggestionEngine', () => {
  let suggestionEngine;
  let mockBedrockService;
  let mockEditorController;

  beforeEach(() => {
    mockBedrockService = {
      generateDirectEdit: jest.fn(),
      setEditorController: jest.fn(),
      executeEditorChanges: jest.fn()
    };

    mockEditorController = {
      insertText: jest.fn().mockReturnValue({ success: true, changeId: 'test-id' }),
      applyPendingChange: jest.fn().mockReturnValue({ success: true }),
      rejectPendingChange: jest.fn().mockReturnValue({ success: true })
    };

    suggestionEngine = new SuggestionEngine(mockBedrockService);
  });

  describe('initialization', () => {
    it('should initialize with best practice database', () => {
      expect(suggestionEngine.bestPracticeDatabase).toBeDefined();
      expect(suggestionEngine.bestPracticeDatabase.scope).toBeDefined();
      expect(suggestionEngine.bestPracticeDatabase.timeline).toBeDefined();
      expect(suggestionEngine.bestPracticeDatabase.payment).toBeDefined();
    });

    it('should initialize suggestion metrics map', () => {
      expect(suggestionEngine.suggestionMetrics).toBeInstanceOf(Map);
    });
  });

  describe('detectSectionType', () => {
    it('should detect scope section', () => {
      const content = 'This project scope includes deliverables and outcomes';
      const sectionType = suggestionEngine.detectSectionType(content);
      expect(sectionType).toBe('scope');
    });

    it('should detect timeline section', () => {
      const content = 'The project timeline and schedule are as follows';
      const sectionType = suggestionEngine.detectSectionType(content);
      expect(sectionType).toBe('timeline');
    });

    it('should detect payment section', () => {
      const content = 'Payment terms and cost structure';
      const sectionType = suggestionEngine.detectSectionType(content);
      expect(sectionType).toBe('payment');
    });

    it('should default to general for unrecognized content', () => {
      const content = 'Some random content that does not match patterns';
      const sectionType = suggestionEngine.detectSectionType(content);
      expect(sectionType).toBe('general');
    });
  });

  describe('getPatternBasedSuggestions', () => {
    it('should return suggestions for matching patterns', () => {
      const content = 'The deliverable must be completed';
      const suggestions = suggestionEngine.getPatternBasedSuggestions(content, 'scope');
      
      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions[0].type).toBe('pattern');
      expect(suggestions[0].sectionType).toBe('scope');
      expect(suggestions[0].source).toBe('best-practice-database');
    });

    it('should return empty array for non-matching patterns', () => {
      const content = 'No matching patterns here';
      const suggestions = suggestionEngine.getPatternBasedSuggestions(content, 'scope');
      
      expect(suggestions).toEqual([]);
    });

    it('should handle unknown section types', () => {
      const content = 'Some content';
      const suggestions = suggestionEngine.getPatternBasedSuggestions(content, 'unknown');
      
      expect(suggestions).toEqual([]);
    });
  });

  describe('getTemplateSuggestions', () => {
    it('should return template suggestions for known section types', () => {
      const suggestions = suggestionEngine.getTemplateSuggestions('scope');
      
      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions[0].type).toBe('template');
      expect(suggestions[0].sectionType).toBe('scope');
      expect(suggestions[0].source).toBe('template-library');
      expect(suggestions[0].name).toBeDefined();
    });

    it('should return empty array for unknown section types', () => {
      const suggestions = suggestionEngine.getTemplateSuggestions('unknown');
      expect(suggestions).toEqual([]);
    });
  });

  describe('getAISuggestions', () => {
    it('should get AI suggestions from Bedrock service', async () => {
      const mockResponse = {
        editorChanges: [
          {
            type: 'insert',
            text: 'AI suggested text',
            reasoning: 'This improves clarity'
          }
        ],
        chatComment: 'AI generated suggestions'
      };

      mockBedrockService.generateDirectEdit.mockResolvedValue(mockResponse);

      const suggestions = await suggestionEngine.getAISuggestions('test content', 'scope', {});
      
      expect(suggestions.length).toBe(1);
      expect(suggestions[0].type).toBe('ai');
      expect(suggestions[0].text).toBe('AI suggested text');
      expect(suggestions[0].explanation).toBe('This improves clarity');
      expect(suggestions[0].source).toBe('claude-ai');
    });

    it('should handle AI service errors gracefully', async () => {
      mockBedrockService.generateDirectEdit.mockRejectedValue(new Error('AI Error'));

      const suggestions = await suggestionEngine.getAISuggestions('test content', 'scope', {});
      
      expect(suggestions).toEqual([]);
    });

    it('should handle responses without editor changes', async () => {
      mockBedrockService.generateDirectEdit.mockResolvedValue({
        chatComment: 'No specific changes suggested'
      });

      const suggestions = await suggestionEngine.getAISuggestions('test content', 'scope', {});
      
      expect(suggestions).toEqual([]);
    });
  });

  describe('generateSuggestions', () => {
    it('should combine pattern, AI, and template suggestions', async () => {
      const mockAIResponse = {
        editorChanges: [
          {
            type: 'insert',
            text: 'AI suggestion',
            reasoning: 'AI reasoning'
          }
        ]
      };

      mockBedrockService.generateDirectEdit.mockResolvedValue(mockAIResponse);

      const suggestions = await suggestionEngine.generateSuggestions(
        'The deliverable must be completed', 
        { sectionType: 'scope' }
      );
      
      expect(suggestions.length).toBeGreaterThan(0);
      
      // Should have different types of suggestions
      const types = suggestions.map(s => s.type);
      expect(types).toContain('pattern');
      expect(types).toContain('template');
      expect(types).toContain('ai');
    });

    it('should auto-detect section type when not provided', async () => {
      mockBedrockService.generateDirectEdit.mockResolvedValue({ editorChanges: [] });

      const suggestions = await suggestionEngine.generateSuggestions('The deliverable must be completed');
      
      // Should detect as scope section and return pattern suggestions
      expect(suggestions.some(s => s.sectionType === 'scope')).toBe(true);
    });
  });

  describe('rankSuggestions', () => {
    it('should rank suggestions by score', () => {
      const suggestions = [
        { confidence: 0.5, type: 'pattern', category: 'test' },
        { confidence: 0.9, type: 'ai', category: 'test' },
        { confidence: 0.7, type: 'template', category: 'test' }
      ];

      const ranked = suggestionEngine.rankSuggestions(suggestions, {});
      
      expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
      expect(ranked[1].score).toBeGreaterThan(ranked[2].score);
    });

    it('should limit results to top 10', () => {
      const suggestions = Array.from({ length: 15 }, (_, i) => ({
        confidence: Math.random(),
        type: 'pattern',
        category: `test${i}`
      }));

      const ranked = suggestionEngine.rankSuggestions(suggestions, {});
      
      expect(ranked.length).toBe(10);
    });
  });

  describe('applySuggestionWithPreview', () => {
    it('should apply suggestion with editor change', async () => {
      const suggestion = {
        editorChange: {
          type: 'insert',
          text: 'Test suggestion'
        }
      };

      mockBedrockService.executeEditorChanges.mockResolvedValue([
        { result: { success: true, changeId: 'test-id' } }
      ]);

      const result = await suggestionEngine.applySuggestionWithPreview(suggestion, mockEditorController);
      
      expect(mockBedrockService.setEditorController).toHaveBeenCalledWith(mockEditorController);
      expect(mockBedrockService.executeEditorChanges).toHaveBeenCalledWith(
        [suggestion.editorChange], 
        { preview: true }
      );
      expect(result.suggestion).toBe(suggestion);
    });

    it('should apply simple text suggestion', async () => {
      const suggestion = {
        text: 'Simple text suggestion'
      };

      const result = await suggestionEngine.applySuggestionWithPreview(suggestion, mockEditorController);
      
      expect(mockEditorController.insertText).toHaveBeenCalledWith(
        suggestion.text, 
        { preview: true }
      );
      expect(result.suggestion).toBe(suggestion);
    });

    it('should throw error when editor controller not available', async () => {
      const suggestion = { text: 'Test' };

      await expect(suggestionEngine.applySuggestionWithPreview(suggestion, null))
        .rejects.toThrow('Editor controller not available');
    });
  });

  describe('acceptSuggestion', () => {
    it('should accept suggestion and track feedback', () => {
      const result = suggestionEngine.acceptSuggestion('test-id', 'preview-id', mockEditorController);
      
      expect(mockEditorController.applyPendingChange).toHaveBeenCalledWith('preview-id');
      expect(result.success).toBe(true);
    });

    it('should throw error when editor controller not available', () => {
      expect(() => suggestionEngine.acceptSuggestion('test-id', 'preview-id', null))
        .toThrow('Editor controller not available');
    });
  });

  describe('rejectSuggestion', () => {
    it('should reject suggestion and track feedback', () => {
      const result = suggestionEngine.rejectSuggestion('test-id', 'preview-id', mockEditorController);
      
      expect(mockEditorController.rejectPendingChange).toHaveBeenCalledWith('preview-id');
      expect(result.success).toBe(true);
    });

    it('should throw error when editor controller not available', () => {
      expect(() => suggestionEngine.rejectSuggestion('test-id', 'preview-id', null))
        .toThrow('Editor controller not available');
    });
  });

  describe('suggestion metrics', () => {
    it('should track suggestion feedback', () => {
      suggestionEngine.trackSuggestionFeedback('test-id', 'accepted');
      suggestionEngine.trackSuggestionFeedback('test-id', 'rejected');
      
      const metrics = suggestionEngine.getSuggestionMetrics();
      expect(metrics.general).toBeDefined();
      expect(metrics.general.accepted).toBe(1);
      expect(metrics.general.rejected).toBe(1);
      expect(metrics.general.acceptanceRate).toBe(0.5);
    });
  });

  describe('custom patterns and templates', () => {
    it('should add custom best practice pattern', () => {
      const pattern = {
        trigger: /test/i,
        suggestions: [{ text: 'Custom suggestion', explanation: 'Custom explanation' }]
      };

      suggestionEngine.addBestPracticePattern('custom', pattern);
      
      expect(suggestionEngine.bestPracticeDatabase.custom).toBeDefined();
      expect(suggestionEngine.bestPracticeDatabase.custom.patterns).toContain(pattern);
    });

    it('should add custom template', () => {
      const template = {
        name: 'Custom Template',
        content: 'Custom template content',
        explanation: 'Custom template explanation'
      };

      suggestionEngine.addTemplate('custom', template);
      
      expect(suggestionEngine.bestPracticeDatabase.custom).toBeDefined();
      expect(suggestionEngine.bestPracticeDatabase.custom.templates).toContain(template);
    });
  });
});