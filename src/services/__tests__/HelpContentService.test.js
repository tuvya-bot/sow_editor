import HelpContentService from '../HelpContentService';

describe('HelpContentService', () => {
  let helpService;

  beforeEach(() => {
    helpService = new HelpContentService();
  });

  describe('getSectionHelp', () => {
    it('should return help content for valid section', () => {
      const help = helpService.getSectionHelp('project-overview');
      
      expect(help).toBeDefined();
      expect(help.title).toBe('Project Overview');
      expect(help.description).toBeDefined();
      expect(help.tips).toBeInstanceOf(Array);
      expect(help.examples).toBeInstanceOf(Array);
      expect(help.bestPractices).toBeInstanceOf(Array);
    });

    it('should return null for invalid section', () => {
      const help = helpService.getSectionHelp('invalid-section');
      expect(help).toBeNull();
    });
  });

  describe('getGeneralHelp', () => {
    it('should return general help content for valid category', () => {
      const help = helpService.getGeneralHelp('clarity');
      
      expect(help).toBeDefined();
      expect(help.title).toBe('Writing Clear Requirements');
      expect(help.tips).toBeInstanceOf(Array);
    });

    it('should return null for invalid category', () => {
      const help = helpService.getGeneralHelp('invalid-category');
      expect(help).toBeNull();
    });
  });

  describe('getTutorial', () => {
    it('should return tutorial content for valid tutorial', () => {
      const tutorial = helpService.getTutorial('getting-started');
      
      expect(tutorial).toBeDefined();
      expect(tutorial.title).toBe('Getting Started with SOW Creation');
      expect(tutorial.steps).toBeInstanceOf(Array);
      expect(tutorial.steps.length).toBeGreaterThan(0);
      expect(tutorial.steps[0]).toHaveProperty('title');
      expect(tutorial.steps[0]).toHaveProperty('description');
      expect(tutorial.steps[0]).toHaveProperty('action');
    });

    it('should return null for invalid tutorial', () => {
      const tutorial = helpService.getTutorial('invalid-tutorial');
      expect(tutorial).toBeNull();
    });
  });

  describe('getAvailableSections', () => {
    it('should return array of available section keys', () => {
      const sections = helpService.getAvailableSections();
      
      expect(sections).toBeInstanceOf(Array);
      expect(sections.length).toBeGreaterThan(0);
      expect(sections).toContain('project-overview');
      expect(sections).toContain('scope-definition');
    });
  });

  describe('getAvailableTutorials', () => {
    it('should return array of available tutorial keys', () => {
      const tutorials = helpService.getAvailableTutorials();
      
      expect(tutorials).toBeInstanceOf(Array);
      expect(tutorials.length).toBeGreaterThan(0);
      expect(tutorials).toContain('getting-started');
      expect(tutorials).toContain('using-ai-assistance');
    });
  });

  describe('searchHelp', () => {
    it('should return relevant results for search query', () => {
      const results = helpService.searchHelp('project');
      
      expect(results).toBeInstanceOf(Array);
      expect(results.length).toBeGreaterThan(0);
      
      const projectResult = results.find(r => r.key === 'project-overview');
      expect(projectResult).toBeDefined();
      expect(projectResult.type).toBe('section');
      expect(projectResult.title).toBe('Project Overview');
      expect(projectResult.relevance).toBeGreaterThan(0);
    });

    it('should return empty array for no matches', () => {
      const results = helpService.searchHelp('nonexistentterm12345');
      expect(results).toBeInstanceOf(Array);
      expect(results.length).toBe(0);
    });

    it('should sort results by relevance', () => {
      const results = helpService.searchHelp('project');
      
      if (results.length > 1) {
        for (let i = 0; i < results.length - 1; i++) {
          expect(results[i].relevance).toBeGreaterThanOrEqual(results[i + 1].relevance);
        }
      }
    });

    it('should search case-insensitively', () => {
      const lowerResults = helpService.searchHelp('project');
      const upperResults = helpService.searchHelp('PROJECT');
      const mixedResults = helpService.searchHelp('Project');
      
      expect(lowerResults.length).toBe(upperResults.length);
      expect(lowerResults.length).toBe(mixedResults.length);
    });
  });

  describe('calculateRelevance', () => {
    it('should give higher score for title matches', () => {
      const content1 = { title: 'Project Overview', description: 'Some description', tips: [] };
      const content2 = { title: 'Other Title', description: 'Project description', tips: [] };
      
      const score1 = helpService.calculateRelevance(content1, 'project');
      const score2 = helpService.calculateRelevance(content2, 'project');
      
      expect(score1).toBeGreaterThan(score2);
    });

    it('should give medium score for description matches', () => {
      const content = { title: 'Title', description: 'Project description', tips: [] };
      const score = helpService.calculateRelevance(content, 'project');
      
      expect(score).toBe(5); // Description match = 5 points
    });

    it('should count tip matches', () => {
      const content = { 
        title: 'Title', 
        description: 'Description', 
        tips: ['Project tip 1', 'Project tip 2', 'Other tip'] 
      };
      const score = helpService.calculateRelevance(content, 'project');
      
      expect(score).toBe(2); // 2 tip matches = 2 points
    });
  });

  describe('getContextualHelp', () => {
    it('should return contextual help for valid section', () => {
      const help = helpService.getContextualHelp('project-overview', 'Some content');
      
      expect(help).toBeDefined();
      expect(help.title).toBe('Project Overview');
      expect(help.contextualTips).toBeInstanceOf(Array);
      expect(help.suggestions).toBeInstanceOf(Array);
    });

    it('should return general help for invalid section', () => {
      const help = helpService.getContextualHelp('invalid-section', 'Some content');
      
      expect(help).toBeDefined();
      expect(help.title).toBe('Writing Clear Requirements');
    });

    it('should provide contextual tips based on content', () => {
      const help = helpService.getContextualHelp('project-overview', '');
      
      expect(help.contextualTips).toContain('Start by writing a brief overview of this section');
    });
  });

  describe('analyzeContent', () => {
    it('should analyze empty content correctly', () => {
      const analysis = helpService.analyzeContent('');
      
      expect(analysis.isEmpty).toBe(true);
      expect(analysis.wordCount).toBe(0);
      expect(analysis.length).toBe(0);
    });

    it('should analyze content with bullet points', () => {
      const content = '• Item 1\n• Item 2';
      const analysis = helpService.analyzeContent(content);
      
      expect(analysis.hasBulletPoints).toBe(true);
      // Count actual words (splitting by whitespace and filtering empty strings)
      const expectedWordCount = content.split(/\s+/).filter(word => word.length > 0).length;
      expect(analysis.wordCount).toBe(expectedWordCount);
    });

    it('should detect numbers in content', () => {
      const analysis = helpService.analyzeContent('Phase 1 will take 2 weeks');
      
      expect(analysis.hasNumbers).toBe(true);
      expect(analysis.wordCount).toBe(6);
    });

    it('should detect questions', () => {
      const analysis = helpService.analyzeContent('What is the timeline?');
      
      expect(analysis.hasQuestions).toBe(true);
    });

    it('should count sentences correctly', () => {
      const analysis = helpService.analyzeContent('First sentence. Second sentence! Third sentence?');
      
      expect(analysis.sentences).toBe(3);
    });
  });

  describe('getContextualTips', () => {
    it('should suggest starting for empty content', () => {
      const analysis = { isEmpty: true, wordCount: 0 };
      const tips = helpService.getContextualTips('project-overview', analysis);
      
      expect(tips).toContain('Start by writing a brief overview of this section');
    });

    it('should suggest more detail for short content', () => {
      const analysis = { isEmpty: false, wordCount: 5 };
      const tips = helpService.getContextualTips('project-overview', analysis);
      
      expect(tips).toContain('Consider adding more detail to make this section more comprehensive');
    });

    it('should suggest breaking up long content', () => {
      const analysis = { isEmpty: false, wordCount: 250 };
      const tips = helpService.getContextualTips('project-overview', analysis);
      
      expect(tips).toContain('This section is getting long - consider breaking it into subsections');
    });

    it('should suggest bullet points for deliverables', () => {
      const analysis = { isEmpty: false, wordCount: 50, hasBulletPoints: false };
      const tips = helpService.getContextualTips('deliverables', analysis);
      
      expect(tips).toContain('Consider using bullet points to list deliverables clearly');
    });

    it('should suggest numbers for timeline', () => {
      const analysis = { isEmpty: false, wordCount: 50, hasNumbers: false };
      const tips = helpService.getContextualTips('timeline', analysis);
      
      expect(tips).toContain('Include specific dates or durations to make the timeline concrete');
    });
  });

  describe('getContentSuggestions', () => {
    it('should suggest template for empty content', () => {
      const analysis = { isEmpty: true };
      const suggestions = helpService.getContentSuggestions('project-overview', analysis);
      
      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions[0].type).toBe('template');
      expect(suggestions[0].title).toBe('Use Example Template');
      expect(suggestions[0].content).toBeDefined();
    });

    it('should return empty suggestions for non-empty content', () => {
      const analysis = { isEmpty: false };
      const suggestions = helpService.getContentSuggestions('project-overview', analysis);
      
      expect(suggestions).toBeInstanceOf(Array);
      expect(suggestions.length).toBe(0);
    });
  });
});