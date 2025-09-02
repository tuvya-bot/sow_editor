/**
 * Service for managing contextual help content
 */
class HelpContentService {
  constructor() {
    this.helpContent = {
      // Section-specific help content
      sections: {
        'project-overview': {
          title: 'Project Overview',
          description: 'Define the high-level goals and scope of your project',
          tips: [
            'Start with a clear problem statement',
            'Define measurable success criteria',
            'Include key stakeholders and their roles'
          ],
          examples: [
            'This project aims to modernize the customer onboarding process by implementing a digital workflow that reduces processing time by 50%.'
          ],
          bestPractices: [
            'Keep the overview concise but comprehensive',
            'Use business language that stakeholders understand',
            'Include both functional and non-functional requirements'
          ]
        },
        'scope-definition': {
          title: 'Scope Definition',
          description: 'Clearly define what is included and excluded from the project',
          tips: [
            'Be explicit about what is NOT included',
            'Define boundaries clearly',
            'Consider dependencies and constraints'
          ],
          examples: [
            'In Scope: User registration, profile management, password reset\nOut of Scope: Payment processing, third-party integrations'
          ],
          bestPractices: [
            'Use bullet points for clarity',
            'Include both functional and technical scope',
            'Address integration points explicitly'
          ]
        },
        'deliverables': {
          title: 'Deliverables',
          description: 'List all tangible outputs and outcomes of the project',
          tips: [
            'Include both technical and business deliverables',
            'Specify formats and quality criteria',
            'Consider documentation and training materials'
          ],
          examples: [
            '• Web application with user authentication\n• API documentation\n• User training materials\n• Deployment guide'
          ],
          bestPractices: [
            'Make deliverables measurable and testable',
            'Include acceptance criteria for each deliverable',
            'Consider maintenance and support deliverables'
          ]
        },
        'timeline': {
          title: 'Timeline & Milestones',
          description: 'Define project phases, milestones, and key dates',
          tips: [
            'Include buffer time for unexpected issues',
            'Align milestones with business needs',
            'Consider dependencies between phases'
          ],
          examples: [
            'Phase 1: Requirements & Design (4 weeks)\nPhase 2: Development (8 weeks)\nPhase 3: Testing & Deployment (2 weeks)'
          ],
          bestPractices: [
            'Use realistic time estimates',
            'Include review and approval gates',
            'Plan for iterative feedback cycles'
          ]
        },
        'assumptions': {
          title: 'Assumptions & Dependencies',
          description: 'Document key assumptions and external dependencies',
          tips: [
            'List all critical assumptions',
            'Identify external dependencies',
            'Consider what could change or go wrong'
          ],
          examples: [
            'Assumptions:\n• Existing database schema will remain stable\n• Third-party API will maintain current functionality\n\nDependencies:\n• IT team will provide server access by Week 2'
          ],
          bestPractices: [
            'Validate assumptions with stakeholders',
            'Have contingency plans for key dependencies',
            'Review and update assumptions regularly'
          ]
        }
      },
      
      // General writing tips
      general: {
        clarity: {
          title: 'Writing Clear Requirements',
          tips: [
            'Use active voice instead of passive voice',
            'Avoid jargon and technical terms when possible',
            'Be specific and measurable',
            'Use consistent terminology throughout'
          ]
        },
        structure: {
          title: 'Document Structure',
          tips: [
            'Use clear headings and subheadings',
            'Number requirements for easy reference',
            'Group related items together',
            'Include a table of contents for long documents'
          ]
        },
        collaboration: {
          title: 'Collaborative Writing',
          tips: [
            'Use comments to explain complex decisions',
            'Track changes and version history',
            'Get regular feedback from stakeholders',
            'Review and approve major changes'
          ]
        }
      },
      
      // Interactive tutorials
      tutorials: {
        'getting-started': {
          title: 'Getting Started with SOW Creation',
          steps: [
            {
              title: 'Choose a Template',
              description: 'Select an appropriate template based on your project type',
              action: 'Click the template selector in the sidebar'
            },
            {
              title: 'Fill in Project Overview',
              description: 'Start with a high-level description of your project',
              action: 'Click on the Project Overview section'
            },
            {
              title: 'Define Scope',
              description: 'Clearly outline what is included and excluded',
              action: 'Use the scope definition template'
            },
            {
              title: 'Add Deliverables',
              description: 'List all expected outputs and outcomes',
              action: 'Use bullet points for clarity'
            },
            {
              title: 'Set Timeline',
              description: 'Define phases, milestones, and key dates',
              action: 'Include realistic time estimates'
            }
          ]
        },
        'using-ai-assistance': {
          title: 'Working with AI Suggestions',
          steps: [
            {
              title: 'Select Text for Help',
              description: 'Highlight any text you want to improve',
              action: 'Click and drag to select text'
            },
            {
              title: 'Use Inline Controls',
              description: 'Access AI suggestions through the popup controls',
              action: 'Click "Ask Claude" for contextual help'
            },
            {
              title: 'Review Suggestions',
              description: 'Evaluate AI recommendations in the chat panel',
              action: 'Accept, modify, or reject suggestions'
            },
            {
              title: 'Track Changes',
              description: 'Monitor your document evolution',
              action: 'Use the change history to see improvements'
            }
          ]
        }
      }
    };
  }

  /**
   * Get help content for a specific section
   */
  getSectionHelp(sectionKey) {
    return this.helpContent.sections[sectionKey] || null;
  }

  /**
   * Get general writing help
   */
  getGeneralHelp(category) {
    return this.helpContent.general[category] || null;
  }

  /**
   * Get tutorial content
   */
  getTutorial(tutorialKey) {
    return this.helpContent.tutorials[tutorialKey] || null;
  }

  /**
   * Get all available section help keys
   */
  getAvailableSections() {
    return Object.keys(this.helpContent.sections);
  }

  /**
   * Get all available tutorial keys
   */
  getAvailableTutorials() {
    return Object.keys(this.helpContent.tutorials);
  }

  /**
   * Search help content
   */
  searchHelp(query) {
    const results = [];
    const searchTerm = query.toLowerCase();

    // Search section help
    Object.entries(this.helpContent.sections).forEach(([key, content]) => {
      if (
        content.title.toLowerCase().includes(searchTerm) ||
        content.description.toLowerCase().includes(searchTerm) ||
        content.tips.some(tip => tip.toLowerCase().includes(searchTerm))
      ) {
        results.push({
          type: 'section',
          key,
          title: content.title,
          description: content.description,
          relevance: this.calculateRelevance(content, searchTerm)
        });
      }
    });

    // Search general help
    Object.entries(this.helpContent.general).forEach(([key, content]) => {
      if (
        content.title.toLowerCase().includes(searchTerm) ||
        content.tips.some(tip => tip.toLowerCase().includes(searchTerm))
      ) {
        results.push({
          type: 'general',
          key,
          title: content.title,
          relevance: this.calculateRelevance(content, searchTerm)
        });
      }
    });

    // Search tutorials
    Object.entries(this.helpContent.tutorials).forEach(([key, content]) => {
      if (
        content.title.toLowerCase().includes(searchTerm) ||
        content.steps.some(step => 
          step.title.toLowerCase().includes(searchTerm) ||
          step.description.toLowerCase().includes(searchTerm)
        )
      ) {
        results.push({
          type: 'tutorial',
          key,
          title: content.title,
          relevance: this.calculateRelevance(content, searchTerm)
        });
      }
    });

    // Sort by relevance
    return results.sort((a, b) => b.relevance - a.relevance);
  }

  /**
   * Calculate relevance score for search results
   */
  calculateRelevance(content, searchTerm) {
    let score = 0;
    
    // Title match gets highest score
    if (content.title.toLowerCase().includes(searchTerm)) {
      score += 10;
    }
    
    // Description match gets medium score
    if (content.description && content.description.toLowerCase().includes(searchTerm)) {
      score += 5;
    }
    
    // Tips/steps match gets lower score
    if (content.tips) {
      score += content.tips.filter(tip => tip.toLowerCase().includes(searchTerm)).length;
    }
    
    if (content.steps) {
      score += content.steps.filter(step => 
        step.title.toLowerCase().includes(searchTerm) ||
        step.description.toLowerCase().includes(searchTerm)
      ).length;
    }
    
    return score;
  }

  /**
   * Get contextual help based on current section and content
   */
  getContextualHelp(sectionType, currentContent = '') {
    const sectionHelp = this.getSectionHelp(sectionType);
    if (!sectionHelp) {
      return this.getGeneralHelp('clarity');
    }

    // Analyze current content to provide more specific help
    const contentAnalysis = this.analyzeContent(currentContent);
    
    return {
      ...sectionHelp,
      contextualTips: this.getContextualTips(sectionType, contentAnalysis),
      suggestions: this.getContentSuggestions(sectionType, contentAnalysis)
    };
  }

  /**
   * Analyze content to provide contextual suggestions
   */
  analyzeContent(content) {
    const analysis = {
      length: content.length,
      wordCount: content.split(/\s+/).filter(word => word.length > 0).length,
      hasNumbers: /\d/.test(content),
      hasBulletPoints: /[•\-\*]/.test(content),
      hasQuestions: /\?/.test(content),
      isEmpty: content.trim().length === 0,
      sentences: content.split(/[.!?]+/).filter(s => s.trim().length > 0).length
    };

    return analysis;
  }

  /**
   * Get contextual tips based on content analysis
   */
  getContextualTips(sectionType, analysis) {
    const tips = [];

    if (analysis.isEmpty) {
      tips.push('Start by writing a brief overview of this section');
    }

    if (analysis.wordCount < 10 && !analysis.isEmpty) {
      tips.push('Consider adding more detail to make this section more comprehensive');
    }

    if (analysis.wordCount > 200) {
      tips.push('This section is getting long - consider breaking it into subsections');
    }

    if (sectionType === 'deliverables' && !analysis.hasBulletPoints) {
      tips.push('Consider using bullet points to list deliverables clearly');
    }

    if (sectionType === 'timeline' && !analysis.hasNumbers) {
      tips.push('Include specific dates or durations to make the timeline concrete');
    }

    return tips;
  }

  /**
   * Get content suggestions based on section type and analysis
   */
  getContentSuggestions(sectionType, analysis) {
    const suggestions = [];

    if (analysis.isEmpty) {
      const sectionHelp = this.getSectionHelp(sectionType);
      if (sectionHelp && sectionHelp.examples.length > 0) {
        suggestions.push({
          type: 'template',
          title: 'Use Example Template',
          content: sectionHelp.examples[0]
        });
      }
    }

    return suggestions;
  }
}

export default HelpContentService;