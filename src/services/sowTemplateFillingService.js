import BedrockService from './bedrockService';

class SOWTemplateFillingService {
  constructor() {
    this.bedrockService = new BedrockService();
    this.placeholderMap = new Map();
    this.conversationHistory = [];
    this.currentStage = 'greeting';
    this.extractedInfo = {};
  }

  // Extract placeholders from template content
  extractPlaceholders(templateContent) {
    const placeholderRegex = /<<([^>]+)>>/g;
    const placeholders = new Set();
    let match;
    
    while ((match = placeholderRegex.exec(templateContent)) !== null) {
      placeholders.add(match[1].trim());
    }
    
    return Array.from(placeholders);
  }

  // Extract bracketed instructions from template
  extractInstructions(templateContent) {
    const instructionRegex = /\[([^\]]+)\]/g;
    const instructions = [];
    let match;
    
    while ((match = instructionRegex.exec(templateContent)) !== null) {
      instructions.push(match[1].trim());
    }
    
    return instructions;
  }

  // Generate greeting message
  generateGreeting() {
    return {
      type: 'greeting',
      message: `Hey 👋! I'm Claude, your AI assistant for filling out the MAP Mobilize SOW template.

I'll help you automatically populate all the placeholders in your Statement of Work based on your project details.

To get started, please provide a brief problem statement about your migration project. For example:
• "We're a fintech startup migrating from on-prem SQL Server to AWS RDS"
• "Healthcare company moving VMware workloads to AWS with compliance requirements"
• "E-commerce platform modernizing from monolith to microservices on AWS"

What's your migration challenge?`
    };
  }

  // Process user's problem statement and extract information
  async processProblemStatement(userInput, templateContent) {
    const placeholders = this.extractPlaceholders(templateContent);

    const prompt = `Extract information from user input and return JSON mapping to template placeholders.

User input: "${userInput}"

Template placeholders: ${placeholders.join(', ')}

Return JSON with exact placeholder names as keys. Only include information explicitly mentioned by the user.

Special extraction rules:
- Look for project duration mentions (e.g., "12 weeks", "3 months", "6-week project") and map to "Project Duration"
- Convert duration to format "X Weeks from the Date of Commencement" (e.g., "12 Weeks from the Date of Commencement")

Also generate based on context:
- "Business Objectives": 3 specific business outcomes for this migration
- "Migration Approach": Choose most suitable approach (Rehosting, Replatforming, Refactoring, or Repurchasing) based on the scenario

Migration approaches:
- Rehosting: Lift-and-shift, minimal changes
- Replatforming: Minor optimizations for cloud
- Refactoring: Significant re-architecting for cloud-native
- Repurchasing: Moving to SaaS solutions

Example:
{
  "Client Name": "TechCorp",
  "Industry/Sector": "Financial Services",
  "existing platform name": "Azure",
  "Business Objectives": "improved scalability, reduced operational costs, enhanced security posture",
  "Migration Approach": "Replatforming",
  "Project Duration": "12 Weeks from the Date of Commencement"
}

Return empty {} if no relevant information found.`;

    try {
      const response = await this.bedrockService.sendMessage(prompt, {});
      const extractedInfo = this.parseJsonResponse(response);
      
      console.log('=== SOW SERVICE DEBUG ===');
      console.log('User input:', userInput);
      console.log('AI response:', response);
      console.log('Extracted info:', extractedInfo);
      console.log('Project Duration extracted:', extractedInfo['Project Duration']);
      
      this.extractedInfo = { ...this.extractedInfo, ...extractedInfo };
      this.currentStage = 'gathering_info';
      
      // Check what placeholders are still missing (excluding migration strategies and optional environments)
      const preProjectPlaceholders = placeholders.filter(p => 
        !p.includes('Migration Strategy') && 
        !p.includes('Database Migration') && 
        !p.includes('File Migration') &&
        !p.includes('Environment')
      );
      const missingPlaceholders = preProjectPlaceholders.filter(p => !this.extractedInfo[p]);
      
      if (missingPlaceholders.length > 0) {
        const missingList = missingPlaceholders.map(p => `• ${p}`).join('\n');
        return {
          type: 'missing_placeholders',
          extractedInfo: this.extractedInfo,
          message: Object.keys(extractedInfo).length > 0 
            ? `Great! I extracted: ${Object.keys(extractedInfo).join(', ')}.\n\nI still need:\n${missingList}\n\nCould you provide these details?`
            : `I need some specific information to fill the template:\n\n${missingList}\n\nCould you tell me about these aspects of your project?`
        };
      }
      
      // All basic placeholders filled, move to migration strategies
      const instructions = this.extractInstructions(templateContent);
      const needsDbStrategy = instructions.some(inst => inst.includes('Database Migration'));
      
      if (needsDbStrategy && !this.extractedInfo['Database Migration Strategy']) {
        return {
          type: 'strategy_question',
          message: `Perfect! All basic information is complete. Now let's configure your migration strategies.\n\nFor database migration, which strategy would you prefer?\n\n1. **AWS DMS (Database Migration Service)** - Minimal downtime, continuous replication\n2. **Backup/Restore** - Simple approach, requires maintenance window\n\nWhich option works better for your requirements?`,
          extractedInfo: this.extractedInfo,
          shouldUpdateTemplate: true
        };
      }
      
      return {
        type: 'info_extraction',
        extractedInfo: this.extractedInfo,
        message: `Excellent! I have all the information needed. Your SOW template is ready!`
      };
    } catch (error) {
      console.error('Error processing problem statement:', error);
      return {
        type: 'error',
        message: 'I encountered an error processing your request. Please try again.'
      };
    }
  }

  // Parse JSON response from Claude
  parseJsonResponse(response) {
    try {
      let responseText = typeof response === 'string' ? response : response?.chatComment || JSON.stringify(response);
      
      // Clean and extract JSON
      responseText = responseText.replace(/```json\s*/, '').replace(/```\s*$/, '');
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      
      return {};
    } catch (error) {
      console.error('Error parsing JSON response:', error);
      return {};
    }
  }

  // Normalize key names to match template placeholders
  normalizeKey(key) {
    const keyMappings = {
      'client address': 'Client Address',
      'clientaddress': 'Client Address',
      'address': 'Client Address',
      'existing platform': 'existing platform name',
      'existingplatform': 'existing platform name',
      'platform': 'existing platform name',
      'current platform': 'existing platform name'
    };
    
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
    return keyMappings[normalizedKey] || key;
  }

  // Generate follow-up message based on extracted information
  generateFollowUpMessage(parsed) {
    let message = "Great! I've extracted some information from your description.\n\n";
    
    // Ask follow-up questions
    if (parsed.followUpQuestions && parsed.followUpQuestions.length > 0) {
      message += "To complete the template, I need some specific details:\n";
      parsed.followUpQuestions.forEach((question, index) => {
        message += `${index + 1}. ${question}\n`;
      });
      message += "\nPlease provide as much detail as you can - I'll use this information to automatically fill out your SOW template.";
    }

    return message;
  }

  // Process additional information from user
  async processAdditionalInfo(userInput, templateContent) {
    const placeholders = this.extractPlaceholders(templateContent);
    const instructions = this.extractInstructions(templateContent);
    
    const prompt = `Extract information from user input and map to template placeholders.

User input: "${userInput}"
Template placeholders: ${placeholders.join(', ')}

Extract any mentioned information and return JSON. Be flexible with matching:
- "client address", "address" → "Client Address"
- "existing platform", "platform", "current platform" → "existing platform name"
- "azure", "AWS", "on-premises" → "existing platform name"
- "bond street", "123 Main St" → "Client Address"

Example input: "client address is bond street and existing platform is azure"
Example output:
{
  "Client Address": "Bond Street",
  "existing platform name": "Azure"
}

Return only JSON with extracted values.`;

    try {
      const response = await this.bedrockService.sendMessage(prompt, {});
      const rawInfo = this.parseJsonResponse(response);
      
      // Normalize keys
      const newInfo = {};
      Object.entries(rawInfo).forEach(([key, value]) => {
        const normalizedKey = this.normalizeKey(key);
        newInfo[normalizedKey] = value;
      });
      
      console.log('=== ADDITIONAL INFO DEBUG ===');
      console.log('User input:', userInput);
      console.log('Raw extracted:', rawInfo);
      console.log('Normalized info:', newInfo);
      
      this.extractedInfo = { ...this.extractedInfo, ...newInfo };
      
      // Check placeholder completion status
      const preProjectPlaceholders = placeholders.filter(p => 
        !p.includes('Migration Strategy') && 
        !p.includes('Database Migration') && 
        !p.includes('File Migration') &&
        !p.includes('Environment')
      );
      
      const missingPlaceholders = preProjectPlaceholders.filter(p => !this.extractedInfo[p]);
      
      // If there are missing placeholders, ask for them
      if (missingPlaceholders.length > 0) {
        const missingList = missingPlaceholders.map(p => `• ${p}`).join('\n');
        return {
          type: 'missing_placeholders',
          message: `I still need some information to complete the template:\n\n${missingList}\n\nCould you provide these details?`,
          extractedInfo: this.extractedInfo,
          shouldUpdateTemplate: Object.keys(newInfo).length > 0
        };
      }
      
      // Always check Database Migration Strategy after basic placeholders
      if (!this.extractedInfo['Database Migration Strategy']) {
        return {
          type: 'strategy_question',
          message: `Perfect! All basic information is complete. Now for **database migration**, which strategy would you prefer?\n\n1. **AWS DMS (Database Migration Service)** – Minimal downtime, continuous replication\n2. **Backup/Restore** – Simple approach, requires maintenance window\n\nWhich option works better for your requirements?`,
          extractedInfo: this.extractedInfo,
          shouldUpdateTemplate: true
        };
      }
      
      // 3. File + Compute strategies handled in chat panel flow
      return {
        type: 'complete',
        message: `Excellent! Your SOW template is now fully configured. All placeholders have been filled and migration strategies are set. Is there anything else you'd like to modify?`,
        extractedInfo: this.extractedInfo,
        shouldUpdateTemplate: true
      };
    } catch (error) {
      console.error('Error processing additional info:', error);
      return {
        type: 'error',
        message: 'I encountered an error. Please try again.'
      };
    }
  }

  // Fill placeholders in the template
  async fillTemplate(templateContent, placeholderMap = null) {
    const infoToUse = placeholderMap || this.extractedInfo;
    let filledContent = templateContent;

    // Replace placeholders
    Object.entries(infoToUse).forEach(([key, value]) => {
      const placeholder = `<<${key}>>`;
      const regex = new RegExp(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
      filledContent = filledContent.replace(regex, value);
    });

    // Replace highlighted business objective placeholders
    filledContent = await this.replaceBusinessObjectives(filledContent, infoToUse);

    return filledContent;
  }

  // Replace highlighted business objective placeholders with AI-generated content
  async replaceBusinessObjectives(content, extractedInfo) {
    const businessObjectivePlaceholders = [
      'resilience, cost-effectiveness, and security',
      'scalability, performance, and reliability',
      'innovation, agility, and competitive advantage'
    ];

    let updatedContent = content;

    for (const placeholder of businessObjectivePlaceholders) {
      if (content.includes(placeholder)) {
        try {
          const objectives = await this.generateBusinessObjectives(extractedInfo);
          updatedContent = updatedContent.replace(new RegExp(placeholder, 'g'), objectives);
          console.log('🎯 Replaced business objectives:', { placeholder, objectives });
        } catch (error) {
          console.error('Error generating business objectives:', error);
        }
      }
    }

    return updatedContent;
  }

  // Generate contextual business objectives using AI
  async generateBusinessObjectives(extractedInfo) {
    const context = Object.entries(extractedInfo).map(([key, value]) => `${key}: ${value}`).join(', ');
    
    const prompt = `Generate 3 specific business objectives for an AWS migration project based on this context: ${context || 'general cloud migration'}.

Return only the objectives as a comma-separated list (e.g., "improved scalability, reduced operational costs, enhanced security posture").

Focus on concrete, measurable business outcomes relevant to cloud migration.`;

    try {
      const response = await this.bedrockService.sendMessage(prompt, {});
      const objectives = this.parseJsonResponse(response) || response;
      return typeof objectives === 'string' ? objectives.trim() : 'improved scalability, reduced costs, enhanced security';
    } catch (error) {
      console.error('Error generating objectives:', error);
      return 'improved scalability, reduced costs, enhanced security';
    }
  }

  // Generate placeholder mapping for editor
  generatePlaceholderMapping() {
    return this.extractedInfo;
  }

  // Reset the service for a new session
  reset() {
    this.placeholderMap.clear();
    this.conversationHistory = [];
    this.currentStage = 'greeting';
    this.extractedInfo = {};
  }

  // Get current stage
  getCurrentStage() {
    return this.currentStage;
  }

  // Set current stage
  setCurrentStage(stage) {
    this.currentStage = stage;
  }

  // Get extracted information
  getExtractedInfo() {
    return this.extractedInfo;
  }

  // Analyze placeholders from transcript for chat initialization
  analyzePlaceholdersFromTranscript(templateContent) {
    const placeholders = this.extractPlaceholders(templateContent);
    const extracted = this.getExtractedInfo();
    const missing = placeholders.filter(p => !extracted[p] && !p.includes('Environment'));

    return {
      extracted,
      missing,
      message: missing.length
        ? `I identified these placeholders from your transcript:\n${Object.keys(extracted).map(k => `• ${k}`).join('\n')}\n\nI still need:\n${missing.map(m => `• ${m}`).join('\n')}\n\nCould you provide these details?`
        : `✅ All placeholders were filled from your transcript. Next, let's configure your migration strategies.`
    };
  }

  // Generate contextual strategy content
  async generateStrategyContent(strategy, type) {
    // For compute strategies, return the strategy name to keep original implementation steps
    if (type === 'compute') {
      return strategy;
    }
    
    const context = Object.entries(this.extractedInfo).map(([key, value]) => `${key}: ${value}`).join(', ');
    
    const prompt = `Generate a concise description for ${strategy} migration strategy.

Project context: ${context}
Strategy type: ${type} migration
Selected strategy: ${strategy}

Generate a brief paragraph (50-75 words) that:
1. Explains why ${strategy} fits this project
2. Mentions key implementation approach
3. Lists main benefits

Keep it concise and professional. Return only the paragraph, no JSON or formatting.`;

    try {
      const response = await this.bedrockService.sendMessage(prompt, {});
      return typeof response === 'string' ? response.trim() : response?.chatComment || strategy;
    } catch (error) {
      console.error('Error generating strategy content:', error);
      return strategy;
    }
  }

  async enhanceExecutiveSummary(original, mapping = {}) {
    const context = Object.entries(mapping)
      .map(([k, v]) => `${k}: ${v}`).join(', ');
    const prompt = `You are drafting an Executive Summary for an AWS MAP Mobilize SOW.

Original:
"""${original}"""

Known context (use only if explicitly present):
${context || '(none)'}

Write a single 150–200 word paragraph that:
- Uses AWS Migration Acceleration Program (MAP) and AWS best practices knowledge.
- Explains readiness, governance, security & compliance alignment, landing zone fundamentals, and migration planning.
- Is professional, outcome-focused, and avoids any fabricated client facts.
- If placeholders like <<Client Name>> exist and values are in context, replace them. Otherwise leave them as-is.

Return only the improved paragraph.`;

    try {
      const res = await this.bedrockService.sendMessage(prompt, {});
      return (typeof res === 'string' ? res : res?.chatComment || original).trim();
    } catch (e) {
      console.error('Error enhancing Executive Summary:', e);
      return original;
    }
  }

  async enhanceAboutClient(original, mapping = {}) {
    const context = Object.entries(mapping)
      .map(([k, v]) => `${k}: ${v}`).join(', ');
    const prompt = `You are writing the "About Client" section for an SOW.

Original:
"""${original}"""

Known context (use only if explicitly present):
${context || '(none)'}

Write a single 100–150 word paragraph that:
- States the client at a neutral, professional level.
- If Industry/Sector or products/services are provided, add general (non-fabricated) industry framing.
- Do not invent addresses, years, or legal facts if not present.
- Replace any <<placeholder>> only when a matching value exists in context, otherwise leave as-is.

Return only the improved paragraph.`;

    try {
      const res = await this.bedrockService.sendMessage(prompt, {});
      return (typeof res === 'string' ? res : res?.chatComment || original).trim();
    } catch (e) {
      console.error('Error enhancing About Client:', e);
      return original;
    }
  }

  // Process transcript automatically and extract all information
  async processTranscriptAutomatically(transcript, templateContent) {
    const placeholders = this.extractPlaceholders(templateContent);

    const prompt = `Extract information from this transcript for an AWS migration SOW template.

Transcript:
"""${transcript}"""

Return ONLY a JSON object with these fields:
{
  "Client Name": "company name from transcript",
  "Industry/Sector": "industry type",
  "Business Objectives": "3 business goals for migration",
  "Migration Approach": "Rehosting, Replatforming, Refactoring, or Repurchasing",
  "Project Duration": "X Weeks from the Date of Commencement",
  "Database Migration Strategy": "AWS DMS or Backup/Restore",
  "File Migration Strategy": "AWS DataSync or Cross-region replication",
  "Compute Migration Strategy": "EC2, ECS on EC2, ECS on Fargate, EKS, or Lambda",
  "Brief description of products/services": "what the client company does/offers",
  "Key focus areas": "main business focus areas or specialties",
  "Target audience/market": "who the client serves or targets"
}

Analyze the transcript carefully to infer:
- What products/services the client offers based on discussion context
- Their key business focus areas from the conversation topics
- Their target market from any mentions of customers, users, or market segments
- Make intelligent inferences even if not explicitly stated

IMPORTANT: Comprinno is the service provider/consultant, NOT the client. The client is the company being discussed in the transcript (e.g., Carbon Minus).`;

    try {
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Request timeout')), 30000)
      );
      
      const response = await Promise.race([
        this.bedrockService.sendMessage(prompt, {}),
        timeoutPromise
      ]);
      
      // Log complete response structure
      console.log('🔍 COMPLETE RESPONSE OBJECT:');
      console.log('Type:', typeof response);
      console.log('Keys:', Object.keys(response || {}));
      console.log('Full response:', JSON.stringify(response, null, 2));
      
      let extractedInfo = {};
      
      // Extract JSON from response
      let responseText = '';
      if (response && response.newContent) {
        responseText = response.newContent;
      } else if (response && response.chatComment) {
        responseText = response.chatComment;
      }
      
      if (responseText) {
        console.log('🔍 Response text:', responseText);
        const jsonMatch = responseText.match(/\{[\s\S]*?\}/);
        if (jsonMatch) {
          extractedInfo = JSON.parse(jsonMatch[0]);
        }
      }
      
      console.log('🔍 Final extracted info:', extractedInfo);
      
      this.extractedInfo = extractedInfo;
      this.currentStage = 'completed';
      
      return {
        type: 'transcript_processed',
        extractedInfo: this.extractedInfo,
        message: 'Transcript processed successfully! Template filled automatically.'
      };
    } catch (error) {
      console.error('Error processing transcript:', error);
      return {
        type: 'error',
        message: 'Error processing transcript. Please try again.'
      };
    }
  }
}

export default SOWTemplateFillingService;