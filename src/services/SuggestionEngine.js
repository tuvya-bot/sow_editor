/**
 * SuggestionEngine - Industry-specific best practice suggestions for SOW content
 * Provides contextual suggestions with direct editor integration
 */
export class SuggestionEngine {
  constructor(bedrockService) {
    this.bedrockService = bedrockService;
    this.suggestionMetrics = new Map(); // Track accept/reject rates
    this.bestPracticeDatabase = this.initializeBestPractices();
  }

  /**
   * Initialize industry-specific best practice database
   */
  initializeBestPractices() {
    return {
      // Project Scope Section
      scope: {
        patterns: [
          {
            trigger: /\b(deliverable|outcome|result)\b/i,
            suggestions: [
              {
                text: "• Specific deliverable with acceptance criteria",
                explanation: "Adding measurable acceptance criteria reduces scope ambiguity",
                category: "clarity"
              },
              {
                text: "• Timeline-bound deliverable with milestone checkpoints",
                explanation: "Time-bound deliverables improve project tracking",
                category: "timeline"
              }
            ]
          },
          {
            trigger: /\b(requirement|need|must)\b/i,
            suggestions: [
              {
                text: "SHALL [specific action] WHEN [condition] TO ACHIEVE [outcome]",
                explanation: "Using SHALL creates clear contractual obligations",
                category: "legal"
              }
            ]
          }
        ],
        templates: [
          {
            name: "Scope Definition Template",
            content: `## Project Scope

### In Scope:
• [Specific deliverable 1] - [Acceptance criteria]
• [Specific deliverable 2] - [Acceptance criteria]
• [Specific deliverable 3] - [Acceptance criteria]

### Out of Scope:
• [Explicitly excluded item 1]
• [Explicitly excluded item 2]

### Assumptions:
• [Key assumption 1]
• [Key assumption 2]`,
            explanation: "Structured scope definition prevents scope creep"
          }
        ]
      },

      // Timeline Section
      timeline: {
        patterns: [
          {
            trigger: /\b(deadline|due|complete|finish)\b/i,
            suggestions: [
              {
                text: "by [specific date] at [specific time] in [timezone]",
                explanation: "Specific timestamps prevent timezone confusion",
                category: "precision"
              },
              {
                text: "within [X] business days of [trigger event]",
                explanation: "Event-based timelines are more flexible and realistic",
                category: "flexibility"
              }
            ]
          }
        ],
        templates: [
          {
            name: "Milestone Timeline Template",
            content: `## Project Timeline

| Phase | Deliverable | Due Date | Dependencies |
|-------|-------------|----------|--------------|
| Phase 1 | [Deliverable] | [Date] | [Dependencies] |
| Phase 2 | [Deliverable] | [Date] | [Dependencies] |
| Phase 3 | [Deliverable] | [Date] | [Dependencies] |

### Key Milestones:
• Project Kickoff: [Date]
• Mid-project Review: [Date]
• Final Delivery: [Date]`,
            explanation: "Tabular timeline format improves clarity and tracking"
          }
        ]
      },

      // Payment Terms Section
      payment: {
        patterns: [
          {
            trigger: /\b(payment|invoice|billing|cost)\b/i,
            suggestions: [
              {
                text: "Net [X] days from invoice date",
                explanation: "Standard payment terms reduce disputes",
                category: "standard"
              },
              {
                text: "50% upfront, 50% upon completion and acceptance",
                explanation: "Milestone-based payments protect both parties",
                category: "risk-management"
              }
            ]
          }
        ]
      },

      // Risk Management Section
      risks: {
        patterns: [
          {
            trigger: /\b(risk|issue|problem|challenge)\b/i,
            suggestions: [
              {
                text: "Risk: [Description] | Impact: [High/Medium/Low] | Mitigation: [Strategy]",
                explanation: "Structured risk documentation improves project planning",
                category: "structure"
              }
            ]
          }
        ]
      },

      // Quality Assurance Section
      quality: {
        patterns: [
          {
            trigger: /\b(quality|standard|review|approval)\b/i,
            suggestions: [
              {
                text: "Subject to [specific standard/framework] compliance verification",
                explanation: "Referencing industry standards ensures quality",
                category: "compliance"
              },
              {
                text: "Requires stakeholder approval within [X] business days",
                explanation: "Time-bound approvals prevent project delays",
                category: "efficiency"
              }
            ]
          }
        ]
      }
    };
  }

  /**
   * Analyze content and generate contextual suggestions
   */
  async generateSuggestions(content, context = {}) {
    const suggestions = [];
    const sectionType = context.sectionType || this.detectSectionType(content);
    
    // Get pattern-based suggestions
    const patternSuggestions = this.getPatternBasedSuggestions(content, sectionType);
    suggestions.push(...patternSuggestions);

    // Get AI-powered suggestions from Claude
    const aiSuggestions = await this.getAISuggestions(content, sectionType, context);
    suggestions.push(...aiSuggestions);

    // Get template suggestions
    const templateSuggestions = this.getTemplateSuggestions(sectionType);
    suggestions.push(...templateSuggestions);

    // Rank suggestions by relevance and effectiveness
    return this.rankSuggestions(suggestions, context);
  }

  /**
   * Get pattern-based suggestions from best practice database
   */
  getPatternBasedSuggestions(content, sectionType) {
    const suggestions = [];
    const sectionData = this.bestPracticeDatabase[sectionType];
    
    if (!sectionData || !sectionData.patterns) return suggestions;

    for (const pattern of sectionData.patterns) {
      if (pattern.trigger.test(content)) {
        for (const suggestion of pattern.suggestions) {
          suggestions.push({
            type: 'pattern',
            sectionType,
            ...suggestion,
            confidence: 0.8,
            source: 'best-practice-database'
          });
        }
      }
    }

    return suggestions;
  }

  /**
   * Get AI-powered suggestions from Claude
   */
  async getAISuggestions(content, sectionType, context) {
    try {
      const prompt = this.buildSuggestionPrompt(content, sectionType, context);
      const response = await this.bedrockService.generateDirectEdit(content, {
        ...context,
        sectionType,
        intent: 'generate_suggestions'
      });

      if (response.editorChanges) {
        return response.editorChanges.map(change => ({
          type: 'ai',
          sectionType,
          text: change.text || change.newText,
          explanation: change.reasoning || response.chatComment,
          category: 'ai-generated',
          confidence: 0.9,
          source: 'claude-ai',
          editorChange: change
        }));
      }

      return [];
    } catch (error) {
      console.error('Error getting AI suggestions:', error);
      return [];
    }
  }

  /**
   * Get template suggestions for section type
   */
  getTemplateSuggestions(sectionType) {
    const sectionData = this.bestPracticeDatabase[sectionType];
    
    if (!sectionData || !sectionData.templates) return [];

    return sectionData.templates.map(template => ({
      type: 'template',
      sectionType,
      text: template.content,
      explanation: template.explanation,
      category: 'template',
      confidence: 0.7,
      source: 'template-library',
      name: template.name
    }));
  }

  /**
   * Detect section type from content
   */
  detectSectionType(content) {
    const lowerContent = content.toLowerCase();
    
    if (lowerContent.includes('scope') || lowerContent.includes('deliverable')) {
      return 'scope';
    } else if (lowerContent.includes('timeline') || lowerContent.includes('schedule')) {
      return 'timeline';
    } else if (lowerContent.includes('payment') || lowerContent.includes('cost')) {
      return 'payment';
    } else if (lowerContent.includes('risk') || lowerContent.includes('issue')) {
      return 'risks';
    } else if (lowerContent.includes('quality') || lowerContent.includes('standard')) {
      return 'quality';
    }
    
    return 'general';
  }

  /**
   * Build suggestion prompt for Claude
   */
  buildSuggestionPrompt(content, sectionType, context) {
    return `Analyze this ${sectionType} section and provide specific improvement suggestions:

"${content}"

Focus on:
1. Industry best practices for ${sectionType} sections
2. Clarity and specificity improvements
3. Risk mitigation language
4. Measurable criteria and outcomes
5. Professional SOW standards

Provide direct text suggestions that can be inserted or replace existing content.`;
  }

  /**
   * Rank suggestions by relevance and effectiveness
   */
  rankSuggestions(suggestions, context) {
    return suggestions
      .map(suggestion => ({
        ...suggestion,
        score: this.calculateSuggestionScore(suggestion, context)
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 10); // Limit to top 10 suggestions
  }

  /**
   * Calculate suggestion relevance score
   */
  calculateSuggestionScore(suggestion, context) {
    let score = suggestion.confidence || 0.5;
    
    // Boost score based on historical acceptance rate
    const metrics = this.suggestionMetrics.get(suggestion.category);
    if (metrics) {
      const acceptanceRate = metrics.accepted / (metrics.accepted + metrics.rejected);
      score *= (1 + acceptanceRate);
    }

    // Boost AI suggestions
    if (suggestion.type === 'ai') {
      score *= 1.2;
    }

    // Boost suggestions that match current context
    if (context.sectionType === suggestion.sectionType) {
      score *= 1.1;
    }

    return score;
  }

  /**
   * Apply suggestion with preview
   */
  async applySuggestionWithPreview(suggestion, editorController) {
    if (!editorController) {
      throw new Error('Editor controller not available');
    }

    let result;
    
    if (suggestion.editorChange) {
      // Apply structured editor change
      this.bedrockService.setEditorController(editorController);
      const results = await this.bedrockService.executeEditorChanges([suggestion.editorChange], { preview: true });
      result = results[0];
    } else {
      // Apply simple text insertion
      result = editorController.insertText(suggestion.text, { preview: true });
    }

    // Track the suggestion application
    this.trackSuggestionApplication(suggestion, 'applied');

    return {
      ...result,
      suggestion,
      previewId: result.changeId || Date.now()
    };
  }

  /**
   * Accept suggestion (convert preview to permanent)
   */
  acceptSuggestion(suggestionId, previewId, editorController) {
    if (!editorController) {
      throw new Error('Editor controller not available');
    }

    const result = editorController.applyPendingChange(previewId);
    
    if (result.success) {
      this.trackSuggestionFeedback(suggestionId, 'accepted');
    }

    return result;
  }

  /**
   * Reject suggestion (remove preview)
   */
  rejectSuggestion(suggestionId, previewId, editorController) {
    if (!editorController) {
      throw new Error('Editor controller not available');
    }

    const result = editorController.rejectPendingChange(previewId);
    
    if (result.success) {
      this.trackSuggestionFeedback(suggestionId, 'rejected');
    }

    return result;
  }

  /**
   * Track suggestion application for metrics
   */
  trackSuggestionApplication(suggestion, action) {
    const key = `${suggestion.category}_${suggestion.type}`;
    console.log(`Suggestion ${action}: ${key}`);
  }

  /**
   * Track suggestion feedback for effectiveness metrics
   */
  trackSuggestionFeedback(suggestionId, feedback) {
    // In a real implementation, this would update a database
    // For now, we'll use in-memory tracking
    const suggestion = this.findSuggestionById(suggestionId);
    if (suggestion) {
      const category = suggestion.category;
      const metrics = this.suggestionMetrics.get(category) || { accepted: 0, rejected: 0 };
      
      if (feedback === 'accepted') {
        metrics.accepted++;
      } else if (feedback === 'rejected') {
        metrics.rejected++;
      }
      
      this.suggestionMetrics.set(category, metrics);
      console.log(`Suggestion feedback: ${category} - ${feedback}`, metrics);
    }
  }

  /**
   * Find suggestion by ID (simplified implementation)
   */
  findSuggestionById(suggestionId) {
    // In a real implementation, this would query a database
    return { category: 'general', type: 'pattern' };
  }

  /**
   * Get suggestion effectiveness metrics
   */
  getSuggestionMetrics() {
    const metrics = {};
    
    for (const [category, data] of this.suggestionMetrics.entries()) {
      const total = data.accepted + data.rejected;
      metrics[category] = {
        ...data,
        total,
        acceptanceRate: total > 0 ? (data.accepted / total) : 0
      };
    }

    return metrics;
  }

  /**
   * Add custom best practice pattern
   */
  addBestPracticePattern(sectionType, pattern) {
    if (!this.bestPracticeDatabase[sectionType]) {
      this.bestPracticeDatabase[sectionType] = { patterns: [], templates: [] };
    }

    this.bestPracticeDatabase[sectionType].patterns.push(pattern);
  }

  /**
   * Add custom template
   */
  addTemplate(sectionType, template) {
    if (!this.bestPracticeDatabase[sectionType]) {
      this.bestPracticeDatabase[sectionType] = { patterns: [], templates: [] };
    }

    this.bestPracticeDatabase[sectionType].templates.push(template);
  }
}

export default SuggestionEngine;