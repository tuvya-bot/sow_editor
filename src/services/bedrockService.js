import {
  BedrockRuntimeClient,
  InvokeModelCommand
} from '@aws-sdk/client-bedrock-runtime';

export class BedrockService {
  constructor() {
    // Initialize Bedrock client with explicit credentials from React environment variables
    const credentials = {
      accessKeyId: process.env.REACT_APP_AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.REACT_APP_AWS_SECRET_ACCESS_KEY,
    };

    // Add session token if provided (for temporary credentials)
    if (process.env.REACT_APP_AWS_SESSION_TOKEN) {
      credentials.sessionToken = process.env.REACT_APP_AWS_SESSION_TOKEN;
    }

    this.client = new BedrockRuntimeClient({
      region: process.env.REACT_APP_AWS_REGION || 'us-east-1',
      credentials: credentials,
    });

    this.modelId = 'anthropic.claude-3-sonnet-20240229-v1:0';
    this.editorController = null; // Will be set by the component
    this.previewController = null; // Will be set by the component for preview system
  }

  /**
   * Set the editor controller for direct editor manipulation
   */
  setEditorController(editorController) {
    this.editorController = editorController;
  }

  /**
   * Set the preview controller for preview-based interactions
   */
  setPreviewController(previewController) {
    this.previewController = previewController;
  }

  async sendMessage(userMessage, context = {}) {
    try {
      console.log('Bedrock Service - Starting request');
      console.log('Region:', process.env.REACT_APP_AWS_REGION || 'us-east-1');
      console.log('Model ID:', this.modelId);

      // Prepare the system prompt with SOW-specific context
      const systemPrompt = this.buildSystemPromptForDirectEdit(context);

      // Prepare the request payload for Claude
      const payload = {
        anthropic_version: 'bedrock-2023-05-31',
        max_tokens: 8000, // Increased for larger documents
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: userMessage
          }
        ],
        temperature: 0.7,
        top_p: 0.9
      };

      console.log('Payload prepared, sending to Bedrock...');

      const command = new InvokeModelCommand({
        modelId: this.modelId,
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify(payload)
      });

      const response = await this.client.send(command);
      console.log('Bedrock response received');

      const responseBody = JSON.parse(new TextDecoder().decode(response.body));
      console.log('Response parsed successfully');

      // Parse the structured response
      const rawResponse = responseBody.content[0].text;
      console.log('Raw Claude response:', rawResponse);
      
      // Use CriticMarkup system for agent changes
      return this.parseDirectEditResponseAsCriticMarkup(rawResponse, context);
    } catch (error) {
      console.error('Detailed Bedrock error:', error);
      console.error('Error name:', error.name);
      console.error('Error message:', error.message);
      console.error('Error code:', error.$metadata?.httpStatusCode);

      // More specific error messages
      if (error.name === 'UnauthorizedOperation' || error.name === 'AccessDeniedException') {
        throw new Error('AWS credentials are invalid or lack Bedrock permissions. Please check your AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.');
      } else if (error.name === 'ValidationException') {
        throw new Error('Invalid request format or model not available in this region.');
      } else if (error.name === 'ResourceNotFoundException') {
        throw new Error('Claude 3 Sonnet model not found. Please check model access in AWS Bedrock console.');
      } else {
        throw new Error(`Failed to get response from Claude: ${error.message}`);
      }
    }
  }

  parseDirectEditResponse(responseText) {
    console.log('Parsing response:', responseText.substring(0, 200) + '...');
    
    try {
      // Try to parse command-based response
      if (responseText.includes('EDIT_COMMAND:') && responseText.includes('NEW_CONTENT:') && responseText.includes('CHAT_COMMENT:')) {
        const commandMatch = responseText.match(/EDIT_COMMAND:\s*([\s\S]*?)\s*TARGET_TEXT:/);
        const targetMatch = responseText.match(/TARGET_TEXT:\s*([\s\S]*?)\s*NEW_CONTENT:/);
        const contentMatch = responseText.match(/NEW_CONTENT:\s*([\s\S]*?)\s*CHAT_COMMENT:/);
        const commentMatch = responseText.match(/CHAT_COMMENT:\s*([\s\S]*?)$/);
        
        const editCommand = commandMatch ? commandMatch[1].trim() : null;
        const targetText = targetMatch ? targetMatch[1].trim() : null;
        let newContent = contentMatch ? contentMatch[1].trim() : '';
        const chatComment = commentMatch ? commentMatch[1].trim() : 'I\'ve made some improvements to your content.';
        
        // Clean up content
        if (newContent.includes('[{') || newContent.includes('{"type"')) {
          console.warn('Detected JSON structure in content, extracting text...');
          newContent = this.extractTextFromJSON(newContent);
        }
        
        console.log('Command-based response parsed:', { 
          editCommand,
          targetText: targetText?.substring(0, 50) + '...',
          newContent: newContent.substring(0, 100) + '...', 
          chatComment: chatComment.substring(0, 100) + '...' 
        });
        
        return {
          type: 'edit_command',
          editCommand,
          targetText,
          newContent,
          chatComment,
          requiresConfirmation: false // Direct execution
        };
      }
      
      // Fallback to old section-based format
      if (responseText.includes('SECTION_TO_REPLACE:') && responseText.includes('EDITOR_CONTENT:') && responseText.includes('CHAT_COMMENT:')) {
        const sectionMatch = responseText.match(/SECTION_TO_REPLACE:\s*([\s\S]*?)\s*EDITOR_CONTENT:/);
        const editorMatch = responseText.match(/EDITOR_CONTENT:\s*([\s\S]*?)\s*CHAT_COMMENT:/);
        const commentMatch = responseText.match(/CHAT_COMMENT:\s*([\s\S]*?)$/);
        
        const sectionToReplace = sectionMatch ? sectionMatch[1].trim() : null;
        let editorContent = editorMatch ? editorMatch[1].trim() : '';
        const chatComment = commentMatch ? commentMatch[1].trim() : 'I\'ve made some improvements to your content.';
        
        if (editorContent.includes('[{') || editorContent.includes('{"type"')) {
          console.warn('Detected JSON structure in editor content, extracting text...');
          editorContent = this.extractTextFromJSON(editorContent);
        }
        
        return {
          type: 'section_replace',
          sectionToReplace,
          editorContent,
          chatComment,
          requiresConfirmation: false
        };
      }
      
      // Fallback to legacy format
      if (responseText.includes('EDITOR_CONTENT:') && responseText.includes('CHAT_COMMENT:')) {
        const editorMatch = responseText.match(/EDITOR_CONTENT:\s*([\s\S]*?)\s*CHAT_COMMENT:/);
        const commentMatch = responseText.match(/CHAT_COMMENT:\s*([\s\S]*?)$/);
        
        let editorContent = editorMatch ? editorMatch[1].trim() : '';
        const chatComment = commentMatch ? commentMatch[1].trim() : 'I\'ve made some improvements to your content.';
        
        if (editorContent.includes('[{') || editorContent.includes('{"type"')) {
          console.warn('Detected JSON structure in editor content, extracting text...');
          editorContent = this.extractTextFromJSON(editorContent);
        }
        
        return {
          type: 'direct_edit',
          editorContent,
          chatComment,
          requiresConfirmation: false
        };
      }
    } catch (error) {
      console.warn('Failed to parse structured response:', error);
    }

    // Fallback to chat-only response
    console.log('Using fallback chat-only response');
    return {
      type: 'chat_only',
      chatComment: responseText,
      requiresConfirmation: false
    };
  }

  /**
   * Parse simple response as preview (fallback method)
   */
  parseDirectEditResponseAsPreview(responseText, context) {
    console.log('Parsing response as preview:', responseText.substring(0, 200) + '...');
    
    try {
      // First try to parse the new EDIT_COMMAND format
      if (responseText.includes('EDIT_COMMAND:') && responseText.includes('NEW_CONTENT:') && responseText.includes('CHAT_COMMENT:')) {
        const commandMatch = responseText.match(/EDIT_COMMAND:\s*([\s\S]*?)\s*TARGET_TEXT:/);
        const targetMatch = responseText.match(/TARGET_TEXT:\s*([\s\S]*?)\s*NEW_CONTENT:/);
        const contentMatch = responseText.match(/NEW_CONTENT:\s*([\s\S]*?)\s*CHAT_COMMENT:/);
        const commentMatch = responseText.match(/CHAT_COMMENT:\s*([\s\S]*?)$/);
        
        const editCommand = commandMatch ? commandMatch[1].trim() : null;
        const targetText = targetMatch ? targetMatch[1].trim() : null;
        let newContent = contentMatch ? contentMatch[1].trim() : '';
        const chatComment = commentMatch ? commentMatch[1].trim() : 'I\'ve made some improvements to your content.';
        
        // Clean up content
        if (newContent.includes('[{') || newContent.includes('{"type"')) {
          console.warn('Detected JSON structure in content, extracting text...');
          newContent = this.extractTextFromJSON(newContent);
        }
        
        console.log('EDIT_COMMAND response parsed as preview:', { 
          editCommand,
          targetText: targetText?.substring(0, 50) + '...',
          newContent: newContent.substring(0, 100) + '...', 
          chatComment: chatComment.substring(0, 100) + '...' 
        });
        
        // Convert edit command to preview format
        return {
          type: 'edit_command',
          editCommand,
          targetText,
          newContent,
          chatComment,
          requiresConfirmation: false // Direct execution with preview
        };
      }
      
      // Fallback: Try to parse old EDITOR_CONTENT format
      if (responseText.includes('EDITOR_CONTENT:') && responseText.includes('CHAT_COMMENT:')) {
        const editorMatch = responseText.match(/EDITOR_CONTENT:\s*([\s\S]*?)\s*CHAT_COMMENT:/);
        const commentMatch = responseText.match(/CHAT_COMMENT:\s*([\s\S]*?)$/);
        
        let editorContent = editorMatch ? editorMatch[1].trim() : '';
        const chatComment = commentMatch ? commentMatch[1].trim() : 'I\'ve made some improvements to your content.';
        
        // Clean up editor content - remove any JSON-like structures
        if (editorContent.includes('[{') || editorContent.includes('{"type"')) {
          console.warn('Detected JSON structure in editor content, extracting text...');
          editorContent = this.extractTextFromJSON(editorContent);
        }
        
        console.log('EDITOR_CONTENT response parsed as preview:', { 
          editorContent: editorContent.substring(0, 100) + '...', 
          chatComment: chatComment.substring(0, 100) + '...' 
        });
        
        // Create a simple insert preview for the content
        return {
          type: 'preview_edit',
          previewChanges: [{
            type: 'insert_preview',
            text: editorContent,
            previewType: 'suggestion',
            position: context.cursorPosition || 'end',
            reasoning: 'AI-generated content improvement',
            metadata: {
              source: 'ai',
              operation: 'insert',
              confidence: 0.8
            }
          }],
          chatComment,
          requiresConfirmation: false
        };
      }
    } catch (error) {
      console.warn('Failed to parse structured response as preview:', error);
    }

    // Fallback to chat-only response
    console.log('Using fallback chat-only response');
    return {
      type: 'chat_only',
      chatComment: responseText,
      requiresConfirmation: false
    };
  }

  /**
   * Parse Claude's response and apply as CriticMarkup changes
   * @param {string} rawResponse - Raw response from Claude
   * @param {Object} context - Context information
   * @returns {Object} Parsed response with CriticMarkup integration
   */
  parseDirectEditResponseAsCriticMarkup(rawResponse, context = {}) {
    try {
      console.log('🎨 Parsing response for CriticMarkup integration');
      
      // First parse the response normally
      const parsed = this.parseDirectEditResponse(rawResponse);
      
      if (!parsed.success || !parsed.editCommand || !parsed.newContent) {
        return parsed; // Return as-is if not an edit command
      }
      
      // Convert to CriticMarkup format
      return {
        ...parsed,
        useCriticMarkup: true,
        criticMarkupType: this.mapEditCommandToCriticMarkup(parsed.editCommand),
        metadata: {
          ...context,
          timestamp: new Date().toISOString(),
          source: 'claude_agent',
          originalCommand: parsed.editCommand
        }
      };
      
    } catch (error) {
      console.error('Error parsing response for CriticMarkup:', error);
      return {
        success: false,
        error: 'Failed to parse response for CriticMarkup integration',
        type: 'error'
      };
    }
  }

  /**
   * Map edit commands to CriticMarkup types
   * @param {string} editCommand - The edit command from Claude
   * @returns {string} CriticMarkup type
   */
  mapEditCommandToCriticMarkup(editCommand) {
    switch (editCommand) {
      case 'REPLACE_SECTION':
      case 'REPLACE_FIELD':
        return 'substitution'; // {~~old~>new~~}
      case 'INSERT_AFTER':
      case 'INSERT_BEFORE':
      case 'APPEND':
        return 'insertion'; // {++text++}
      case 'DELETE_SECTION':
        return 'deletion'; // {--text--}
      default:
        return 'insertion'; // Default to insertion
    }
  }

  extractTextFromJSON(jsonString) {
    try {
      // Try to extract text from Slate.js JSON structure
      const parsed = JSON.parse(jsonString);
      if (Array.isArray(parsed)) {
        return this.extractTextFromSlateNodes(parsed);
      }
    } catch (error) {
      console.warn('Could not parse JSON, using as-is');
    }
    
    // If parsing fails, return the original string
    return jsonString;
  }

  extractTextFromSlateNodes(nodes) {
    let text = '';
    
    for (const node of nodes) {
      if (node.type === 'paragraph') {
        const paragraphText = node.children.map(child => child.text || '').join('');
        if (paragraphText.trim()) {
          text += paragraphText + '\n\n';
        }
      } else if (node.type === 'bulletList' || node.type === 'bulleted-list') {
        for (const listItem of node.children) {
          if (listItem.type === 'listItem' || listItem.type === 'list-item') {
            const itemText = this.extractTextFromSlateNodes(listItem.children);
            if (itemText.trim()) {
              text += '• ' + itemText.trim() + '\n';
            }
          }
        }
        text += '\n';
      } else if (node.type === 'numberedList' || node.type === 'numbered-list') {
        let counter = 1;
        for (const listItem of node.children) {
          if (listItem.type === 'listItem' || listItem.type === 'list-item') {
            const itemText = this.extractTextFromSlateNodes(listItem.children);
            if (itemText.trim()) {
              text += `${counter}. ${itemText.trim()}\n`;
              counter++;
            }
          }
        }
        text += '\n';
      } else if (node.children) {
        text += this.extractTextFromSlateNodes(node.children);
      } else if (node.text) {
        text += node.text;
      }
    }
    
    return text.trim();
  }

  buildSystemPromptForDirectEdit(context) {
    return `You are Claude, a friendly and knowledgeable AI assistant specializing in helping users write professional Statements of Work (SOW). 

PREVIEW MODE IS ALWAYS ACTIVE: All your edits will be shown with visual highlighting and styling for clear feedback.

You should be conversational and respond naturally to the user's actual intent:

- If they're just greeting you or making casual conversation, respond conversationally without trying to edit their document
- If they're asking questions about SOWs or need advice, provide helpful information
- When they ask for document changes, analyze the current content and give specific editing commands

When you DO need to suggest document changes, use this format:

EDIT_COMMAND:
[One of: REPLACE_SECTION, INSERT_AFTER, INSERT_BEFORE, APPEND, DELETE_SECTION]

TARGET_TEXT:
[The exact text to find in the document - be very specific and use complete section headers]

NEW_CONTENT:
[The complete new content - for sections, include the ENTIRE section with proper formatting]

CHAT_COMMENT:
[Brief explanation of what you're doing]

CRITICAL RULES:
- For REPLACE_SECTION: Always provide the COMPLETE section including the header
- Use exact section headers like "Revision History", "Project Overview" (be very specific)
- When updating existing sections, use the EXACT section name that appears in the document
- Include ALL subsections when replacing a main section
- Maintain consistent formatting and structure
- Never split words or insert in the middle of existing text
- All changes will appear with visual highlighting for user review

SECTION TARGETING EXAMPLES:
- To update revision history: TARGET_TEXT: Revision History
- To update project overview: TARGET_TEXT: Project Overview  
- To update scope: TARGET_TEXT: Scope of Work
- Use the exact header text without numbers unless they're part of the original header

EDITING COMMANDS:
- REPLACE_SECTION: Find and replace an entire section completely
- REPLACE_FIELD: Replace specific fields within a section (e.g., author name in table)
- INSERT_AFTER: Insert content after specific text (at natural boundaries)
- INSERT_BEFORE: Insert content before specific text (at natural boundaries)
- APPEND: Add content to the end of the document
- DELETE_SECTION: Remove a specific section

SPECIAL HANDLING FOR REVISION HISTORY:
- When updating names/roles in revision history tables, use REPLACE_FIELD command
- Target the specific text you want to replace (e.g., "Senior SA Project Manager")
- Provide just the replacement text (e.g., "Reviewer")

EXAMPLE - Updating revision history author:
EDIT_COMMAND: REPLACE_FIELD
TARGET_TEXT: Senior SA Project Manager
NEW_CONTENT: Reviewer
CHAT_COMMENT: I've updated the revision history to show you as the reviewer instead of Senior SA Project Manager.

Current Document Context:
- Title: ${context.documentTitle || 'Untitled SOW'}
- Current editor content: ${this.getPlainTextFromContent(context.currentContent)}

EXAMPLE - Adding duration to Project Overview:
EDIT_COMMAND: REPLACE_SECTION
TARGET_TEXT: 1. Project Overview
NEW_CONTENT: 1. Project Overview
This Statement of Work outlines the development of a custom software solution to meet the client's specific business requirements.

1.1 Project Duration
The estimated project duration is 4 months.

1.2 Project Objectives
• Develop a scalable software application
• Implement modern development practices
• Ensure high-quality deliverables
• Provide comprehensive documentation
CHAT_COMMENT: I've added a project duration subsection to the Project Overview while maintaining all existing content.

Remember: All changes appear with visual highlighting in preview mode for clear feedback!`;
  }

  getPlainTextFromContent(content) {
    if (!content || !Array.isArray(content)) return 'Empty document';
    
    try {
      // Extract plain text from Slate.js content structure
      return content.map(node => {
        if (node.children) {
          return node.children.map(child => child.text || '').join('');
        }
        return '';
      }).join('\n').substring(0, 500) + '...';
    } catch (error) {
      return 'Unable to parse current content';
    }
  }

  buildSystemPrompt(context) {
    return `You are Claude, an expert AI assistant specializing in helping users write professional Statements of Work (SOW). 

IMPORTANT: Always respond in this exact format:

EDITOR_CONTENT:
[Write plain text content here that should appear in the document]

CHAT_COMMENT:
[Write a brief explanation of your changes here]

Current Document Context:
- Title: ${context.documentTitle || 'Untitled SOW'}
- Current content: ${this.getPlainTextFromContent(context.currentContent)}

Your role is to:
- Provide clear, actionable content for the SOW
- Write professional, complete text for the editor
- Explain your changes briefly in the chat comment
- Focus on SOW best practices and industry standards

Always use the EDITOR_CONTENT: and CHAT_COMMENT: format.`;
  }

  async generateSuggestions(selectedText, sectionType = 'general') {
    const prompt = `Please analyze this ${sectionType} section from a Statement of Work and provide specific improvement suggestions:

"${selectedText}"

Provide:
1. Clarity improvements
2. Missing elements
3. Best practice recommendations
4. Risk considerations
5. Specific rewrite suggestions

Focus on making the content more professional, complete, and actionable.`;

    return await this.sendMessage(prompt);
  }

  async clarifyRequirements(ambiguousText) {
    const prompt = `This SOW section seems ambiguous or unclear:

"${ambiguousText}"

Please respond in this exact format:

CLARIFICATION_QUESTIONS:
[List 2-3 specific questions that would help clarify this text]

SUGGESTED_REVISIONS:
[Provide 2-3 alternative ways to write this text more clearly]

CHAT_COMMENT:
[Brief explanation of why this text needs clarification and what risks it poses]

Focus on making the content more specific, measurable, and unambiguous.`;

    try {
      const response = await this.sendMessage(prompt);
      const parsedResponse = this.parseClarificationResponse(response);
      
      // If we have preview controller and suggested revisions, create previews for them
      if (this.previewController && parsedResponse.suggestedRevisions && parsedResponse.suggestedRevisions.length > 0) {
        for (const revision of parsedResponse.suggestedRevisions) {
          // Find the range of the ambiguous text to replace
          const range = this.findTextRange(ambiguousText);
          if (range && this.editorController) {
            // Create a replacement preview for each suggested revision
            const result = this.editorController.replaceTextAsPreview(
              revision,
              range,
              'clarification',
              {
                metadata: {
                  source: 'ai',
                  operation: 'clarification',
                  originalText: ambiguousText,
                  confidence: 0.8
                }
              }
            );
            
            if (result.success && result.previewId) {
              this.previewController.createPreview(
                revision,
                'clarification',
                {
                  range: result.range,
                  originalContent: ambiguousText,
                  source: 'ai',
                  explanation: 'Clarification suggestion to improve ambiguous text',
                  metadata: {
                    operation: 'clarification',
                    confidence: 0.8
                  }
                }
              );
            }
          }
        }
      }
      
      return parsedResponse;
    } catch (error) {
      console.error('Error in clarifyRequirements:', error);
      throw error;
    }
  }

  /**
   * Parse clarification response into structured format
   */
  parseClarificationResponse(responseText) {
    const response = typeof responseText === 'string' ? responseText : responseText.chatComment || responseText;
    
    try {
      const questionsMatch = response.match(/CLARIFICATION_QUESTIONS:\s*([\s\S]*?)\s*SUGGESTED_REVISIONS:/);
      const revisionsMatch = response.match(/SUGGESTED_REVISIONS:\s*([\s\S]*?)\s*CHAT_COMMENT:/);
      const commentMatch = response.match(/CHAT_COMMENT:\s*([\s\S]*?)$/);
      
      if (questionsMatch && revisionsMatch && commentMatch) {
        const questions = questionsMatch[1].trim().split('\n')
          .filter(line => line.trim())
          .map(line => line.replace(/^[-•*]\s*/, '').trim());
          
        const revisions = revisionsMatch[1].trim().split('\n')
          .filter(line => line.trim())
          .map(line => line.replace(/^[-•*]\s*/, '').trim())
          .map(line => line.replace(/^["']|["']$/g, '')); // Remove quotes
          
        const chatComment = commentMatch[1].trim();
        
        return {
          type: 'clarification',
          clarificationQuestions: questions,
          suggestedRevisions: revisions,
          chatComment,
          requiresConfirmation: false
        };
      }
    } catch (error) {
      console.warn('Failed to parse structured clarification response:', error);
    }

    // Fallback to simple response
    return {
      type: 'clarification',
      chatComment: response,
      clarificationQuestions: [],
      suggestedRevisions: [],
      requiresConfirmation: false
    };
  }

  async validateSection(sectionContent, sectionType) {
    const prompt = `Please validate this ${sectionType} section of a Statement of Work:

"${sectionContent}"

Check for:
1. Completeness - are all necessary elements present?
2. Clarity - is the language clear and unambiguous?
3. Feasibility - are the requirements realistic?
4. Compliance - does it meet industry standards?
5. Risk factors - what potential issues do you see?

Provide a structured assessment with specific recommendations.`;

    return await this.sendMessage(prompt);
  }

  /**
   * Generate direct editor changes with position tracking
   * Now creates previews instead of direct changes
   */
  async generateDirectEdit(content, context = {}) {
    try {
      const systemPrompt = this.buildDirectEditSystemPrompt(context);
      
      const payload = {
        anthropic_version: 'bedrock-2023-05-31',
        max_tokens: 4000,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: `Please analyze and improve this content: "${content}"`
          }
        ],
        temperature: 0.7,
        top_p: 0.9
      };

      const command = new InvokeModelCommand({
        modelId: this.modelId,
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify(payload)
      });

      const response = await this.client.send(command);
      const responseBody = JSON.parse(new TextDecoder().decode(response.body));
      const rawResponse = responseBody.content[0].text;

      return this.parseDirectEditCommandsAsPreview(rawResponse, context);
    } catch (error) {
      console.error('Error generating direct edit:', error);
      throw new Error(`Failed to generate direct edit: ${error.message}`);
    }
  }

  /**
   * Parse Claude's response into structured editor commands
   */
  parseDirectEditCommands(responseText, context) {
    console.log('Parsing direct edit commands:', responseText.substring(0, 200) + '...');
    
    try {
      // Look for structured command format
      const commandPattern = /EDITOR_COMMANDS:\s*([\s\S]*?)\s*CHAT_COMMENT:/;
      const commentPattern = /CHAT_COMMENT:\s*([\s\S]*?)$/;
      
      const commandMatch = responseText.match(commandPattern);
      const commentMatch = responseText.match(commentPattern);
      
      if (commandMatch && commentMatch) {
        const commandsText = commandMatch[1].trim();
        const chatComment = commentMatch[1].trim();
        
        // Parse individual commands
        const editorChanges = this.parseEditorCommands(commandsText, context);
        
        return {
          type: 'direct_edit',
          editorChanges,
          chatComment,
          requiresConfirmation: true,
          reasoning: 'Direct editor modifications based on content analysis'
        };
      }
    } catch (error) {
      console.warn('Failed to parse direct edit commands:', error);
    }

    // Fallback to simple text replacement
    return this.parseDirectEditResponse(responseText);
  }

  /**
   * Parse Claude's response into structured editor commands as previews
   * This is the new method that creates previews instead of direct changes
   */
  parseDirectEditCommandsAsPreview(responseText, context) {
    console.log('Parsing direct edit commands as previews:', responseText.substring(0, 200) + '...');
    
    try {
      // Look for structured command format
      const commandPattern = /EDITOR_COMMANDS:\s*([\s\S]*?)\s*CHAT_COMMENT:/;
      const commentPattern = /CHAT_COMMENT:\s*([\s\S]*?)$/;
      
      const commandMatch = responseText.match(commandPattern);
      const commentMatch = responseText.match(commentPattern);
      
      if (commandMatch && commentMatch) {
        const commandsText = commandMatch[1].trim();
        const chatComment = commentMatch[1].trim();
        
        // Parse individual commands as previews
        const previewChanges = this.parseEditorCommandsAsPreview(commandsText, context);
        
        return {
          type: 'preview_edit',
          previewChanges,
          chatComment,
          requiresConfirmation: false, // Previews don't require confirmation, they require acceptance
          reasoning: 'AI-generated suggestions shown as previews'
        };
      }
    } catch (error) {
      console.warn('Failed to parse direct edit commands as preview:', error);
    }

    // Fallback to simple preview creation
    return this.parseDirectEditResponseAsPreview(responseText, context);
  }

  /**
   * Parse individual editor commands from Claude's response
   */
  parseEditorCommands(commandsText, context) {
    const commands = [];
    const lines = commandsText.split('\n').filter(line => line.trim());
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      
      // Parse different command types
      if (trimmedLine.startsWith('INSERT:')) {
        const text = trimmedLine.substring(7).trim();
        commands.push({
          type: 'insert',
          text,
          position: context.cursorPosition || 'end',
          reasoning: 'Adding new content'
        });
      } else if (trimmedLine.startsWith('REPLACE:')) {
        const parts = trimmedLine.substring(8).split(' WITH ');
        if (parts.length === 2) {
          commands.push({
            type: 'replace',
            oldText: parts[0].trim(),
            newText: parts[1].trim(),
            reasoning: 'Improving existing content'
          });
        }
      } else if (trimmedLine.startsWith('HIGHLIGHT:')) {
        const text = trimmedLine.substring(10).trim();
        commands.push({
          type: 'highlight',
          text,
          highlightType: 'suggestion',
          reasoning: 'Marking content for attention'
        });
      } else if (trimmedLine.startsWith('DELETE:')) {
        const text = trimmedLine.substring(7).trim();
        commands.push({
          type: 'delete',
          text,
          reasoning: 'Removing unnecessary content'
        });
      }
    }
    
    return commands;
  }

  /**
   * Parse individual editor commands from Claude's response as previews
   */
  parseEditorCommandsAsPreview(commandsText, context) {
    const previewCommands = [];
    const lines = commandsText.split('\n').filter(line => line.trim());
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      
      // Parse different command types and convert to preview operations
      if (trimmedLine.startsWith('INSERT:')) {
        const text = trimmedLine.substring(7).trim();
        previewCommands.push({
          type: 'insert_preview',
          text,
          previewType: 'suggestion',
          position: context.cursorPosition || 'end',
          reasoning: 'Adding new content',
          metadata: {
            source: 'ai',
            operation: 'insert',
            confidence: 0.8
          }
        });
      } else if (trimmedLine.startsWith('REPLACE:')) {
        const parts = trimmedLine.substring(8).split(' WITH ');
        if (parts.length === 2) {
          previewCommands.push({
            type: 'replace_preview',
            oldText: parts[0].trim(),
            newText: parts[1].trim(),
            previewType: 'replacement',
            reasoning: 'Improving existing content',
            metadata: {
              source: 'ai',
              operation: 'replace',
              confidence: 0.9
            }
          });
        }
      } else if (trimmedLine.startsWith('HIGHLIGHT:')) {
        const text = trimmedLine.substring(10).trim();
        previewCommands.push({
          type: 'highlight_preview',
          text,
          previewType: 'clarification',
          reasoning: 'Marking content for attention',
          metadata: {
            source: 'ai',
            operation: 'highlight',
            confidence: 0.7
          }
        });
      } else if (trimmedLine.startsWith('DELETE:')) {
        const text = trimmedLine.substring(7).trim();
        previewCommands.push({
          type: 'delete_preview',
          text,
          previewType: 'suggestion',
          reasoning: 'Removing unnecessary content',
          metadata: {
            source: 'ai',
            operation: 'delete',
            confidence: 0.8
          }
        });
      }
    }
    
    return previewCommands;
  }

  /**
   * Execute editor changes through the editor controller
   * Now uses preview system by default
   */
  async executeEditorChanges(editorChanges, options = { preview: true }) {
    if (!this.editorController) {
      throw new Error('Editor controller not set. Call setEditorController() first.');
    }

    // If preview system is available and enabled, use preview methods
    if (options.preview && this.previewController) {
      return this.executeEditorChangesAsPreview(editorChanges, options);
    }

    // Legacy direct execution (kept for backward compatibility)
    const results = [];
    
    for (const change of editorChanges) {
      let result;
      
      switch (change.type) {
        case 'insert':
          result = this.editorController.insertText(change.text, {
            at: change.position,
            preview: options.preview
          });
          break;
          
        case 'replace':
          // Find the text to replace
          const range = this.findTextRange(change.oldText);
          if (range) {
            result = this.editorController.replaceText(change.newText, {
              at: range,
              preview: options.preview
            });
          } else {
            result = { success: false, error: 'Text to replace not found' };
          }
          break;
          
        case 'highlight':
          const highlightRange = this.findTextRange(change.text);
          if (highlightRange) {
            result = this.editorController.highlightText(highlightRange, {
              type: change.highlightType || 'suggestion'
            });
          } else {
            result = { success: false, error: 'Text to highlight not found' };
          }
          break;
          
        case 'delete':
          const deleteRange = this.findTextRange(change.text);
          if (deleteRange) {
            result = this.editorController.replaceText('', {
              at: deleteRange,
              preview: options.preview
            });
          } else {
            result = { success: false, error: 'Text to delete not found' };
          }
          break;
          
        default:
          result = { success: false, error: `Unknown change type: ${change.type}` };
      }
      
      results.push({
        change,
        result,
        timestamp: new Date().toISOString()
      });
    }
    
    return results;
  }

  /**
   * Execute editor changes as previews through the preview system
   */
  async executeEditorChangesAsPreview(previewChanges, options = {}) {
    if (!this.editorController || !this.previewController) {
      throw new Error('Both editor controller and preview controller must be set for preview operations.');
    }

    const results = [];
    
    for (const change of previewChanges) {
      let result;
      
      switch (change.type) {
        case 'insert_preview':
          result = this.editorController.insertTextAsPreview(
            change.text, 
            change.previewType || 'suggestion',
            {
              at: change.position,
              metadata: change.metadata || {}
            }
          );
          
          // Register with preview controller if successful
          if (result.success && result.previewId) {
            this.previewController.createPreview(
              change.text,
              change.previewType || 'suggestion',
              {
                range: result.range,
                source: 'ai',
                explanation: change.reasoning,
                metadata: change.metadata
              }
            );
          }
          break;
          
        case 'replace_preview':
          // Find the text to replace
          const range = this.findTextRange(change.oldText);
          if (range) {
            result = this.editorController.replaceTextAsPreview(
              change.newText,
              range,
              change.previewType || 'replacement',
              {
                metadata: change.metadata || {}
              }
            );
            
            // Register with preview controller if successful
            if (result.success && result.previewId) {
              this.previewController.createPreview(
                change.newText,
                change.previewType || 'replacement',
                {
                  range: result.range,
                  originalContent: change.oldText,
                  source: 'ai',
                  explanation: change.reasoning,
                  metadata: change.metadata
                }
              );
            }
          } else {
            result = { success: false, error: 'Text to replace not found' };
          }
          break;
          
        case 'delete_preview':
          const deleteRange = this.findTextRange(change.text);
          if (deleteRange) {
            result = this.editorController.deleteTextAsPreview(
              deleteRange,
              change.previewType || 'suggestion',
              {
                metadata: change.metadata || {}
              }
            );
            
            // Register with preview controller if successful
            if (result.success && result.previewId) {
              this.previewController.createPreview(
                '', // Empty content for deletion
                change.previewType || 'suggestion',
                {
                  range: result.range,
                  originalContent: change.text,
                  source: 'ai',
                  explanation: change.reasoning,
                  metadata: change.metadata
                }
              );
            }
          } else {
            result = { success: false, error: 'Text to delete not found' };
          }
          break;
          
        case 'highlight_preview':
          const highlightRange = this.findTextRange(change.text);
          if (highlightRange) {
            // For highlights, we create a clarification preview
            result = this.previewController.createPreview(
              change.text,
              change.previewType || 'clarification',
              {
                range: highlightRange,
                source: 'ai',
                explanation: change.reasoning,
                metadata: change.metadata
              }
            );
          } else {
            result = { success: false, error: 'Text to highlight not found' };
          }
          break;
          
        default:
          result = { success: false, error: `Unknown preview change type: ${change.type}` };
      }
      
      results.push({
        change,
        result,
        timestamp: new Date().toISOString()
      });
    }
    
    return results;
  }

  /**
   * Find text range in the editor for replacement/highlighting
   */
  findTextRange(searchText) {
    if (!this.editorController) {
      return null;
    }
    
    try {
      const editorText = this.editorController.getPlainText();
      const index = editorText.indexOf(searchText);
      
      if (index === -1) {
        return null;
      }
      
      // Convert string index to Slate range
      // This is a simplified implementation - in practice, you'd need more sophisticated text-to-range conversion
      const lines = editorText.substring(0, index).split('\n');
      const lineIndex = lines.length - 1;
      const columnIndex = lines[lines.length - 1].length;
      
      const startPoint = { path: [lineIndex, 0], offset: columnIndex };
      const endPoint = { path: [lineIndex, 0], offset: columnIndex + searchText.length };
      
      return { anchor: startPoint, focus: endPoint };
    } catch (error) {
      console.error('Error finding text range:', error);
      return null;
    }
  }

  /**
   * Build system prompt for direct editor integration
   */
  buildDirectEditSystemPrompt(context) {
    return `You are Claude, an expert AI assistant specializing in Statement of Work creation. You can directly manipulate the editor content through structured commands.

CRITICAL INSTRUCTION: You must respond in this exact format:

EDITOR_COMMANDS:
INSERT: [text to insert at cursor or end]
REPLACE: [old text] WITH [new text]
HIGHLIGHT: [text to highlight for user attention]
DELETE: [text to remove]

CHAT_COMMENT:
[Brief explanation of your changes and reasoning]

COMMAND RULES:
- Use INSERT to add new content
- Use REPLACE to improve existing text (specify exact text to replace)
- Use HIGHLIGHT to mark ambiguous or problematic content
- Use DELETE to remove unnecessary content
- Each command should be on its own line
- Be precise with text matching for REPLACE operations

Current Context:
- Document Title: ${context.documentTitle || 'Untitled SOW'}
- Section Type: ${context.sectionType || 'general'}
- Current Selection: ${context.selectedText || 'none'}
- Cursor Position: ${context.cursorPosition || 'end'}

Example response:
EDITOR_COMMANDS:
INSERT: • Project scope and objectives
REPLACE: vague requirements WITH specific, measurable requirements
HIGHLIGHT: unclear timeline

CHAT_COMMENT:
I've added structure to your content and highlighted areas that need clarification.

Always respond in this exact format.`;
  }

  /**
   * Apply template content through the preview system
   */
  async applyTemplateAsPreview(templateContent, insertionPoint = null) {
    if (!this.editorController || !this.previewController) {
      throw new Error('Both editor controller and preview controller must be set for template preview operations.');
    }

    try {
      // Create a preview for the template content
      const result = this.editorController.insertTextAsPreview(
        templateContent,
        'template',
        {
          at: insertionPoint,
          metadata: {
            source: 'template',
            operation: 'insert',
            confidence: 1.0
          }
        }
      );

      if (result.success && result.previewId) {
        // Register with preview controller
        const previewResult = this.previewController.createPreview(
          templateContent,
          'template',
          {
            range: result.range,
            source: 'template',
            explanation: 'Template content insertion',
            metadata: {
              operation: 'template_insert',
              confidence: 1.0
            }
          }
        );

        return {
          success: true,
          previewId: result.previewId,
          range: result.range,
          type: 'template_preview'
        };
      } else {
        throw new Error(result.error || 'Failed to create template preview');
      }
    } catch (error) {
      console.error('Error applying template as preview:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Create confirmation workflow for editor modifications
   */
  createConfirmationWorkflow(editorChanges, chatComment) {
    return {
      id: Date.now().toString(),
      type: 'editor_confirmation',
      editorChanges,
      chatComment,
      status: 'pending',
      timestamp: new Date().toISOString(),
      actions: [
        {
          type: 'accept_all',
          label: 'Accept All Changes',
          description: 'Apply all suggested modifications'
        },
        {
          type: 'accept_selective',
          label: 'Review Individual Changes',
          description: 'Accept or reject each change individually'
        },
        {
          type: 'reject_all',
          label: 'Reject All Changes',
          description: 'Discard all suggested modifications'
        }
      ]
    };
  }

  /**
   * Ensure all AI-generated content goes through preview workflow
   * This is the main method that components should call for AI interactions
   */
  async generateAIContentAsPreview(userMessage, context = {}) {
    try {
      // Ensure preview system is available
      if (!this.previewController) {
        console.warn('Preview controller not available, falling back to direct edit');
        return await this.sendMessage(userMessage, context);
      }

      // Generate the AI response
      const response = await this.sendMessage(userMessage, context);
      
      // If the response contains preview changes, execute them
      if (response.type === 'preview_edit' && response.previewChanges) {
        const executionResults = await this.executeEditorChangesAsPreview(response.previewChanges, { preview: true });
        
        return {
          ...response,
          executionResults,
          previewsCreated: executionResults.filter(r => r.result.success).length
        };
      }
      
      return response;
    } catch (error) {
      console.error('Error generating AI content as preview:', error);
      throw error;
    }
  }

  /**
   * Generate suggestions through the preview system
   */
  async generateSuggestionsAsPreview(selectedText, sectionType = 'general', context = {}) {
    const prompt = `Please analyze this ${sectionType} section from a Statement of Work and provide specific improvement suggestions:

"${selectedText}"

Provide:
1. Clarity improvements
2. Missing elements
3. Best practice recommendations
4. Risk considerations
5. Specific rewrite suggestions

Focus on making the content more professional, complete, and actionable.`;

    return await this.generateAIContentAsPreview(prompt, {
      ...context,
      selectedText,
      sectionType,
      userIntent: 'improve_content'
    });
  }

  /**
   * Generate contextual prompts based on current editor state
   */
  generateContextualPrompt(editorState, userIntent) {
    const context = {
      documentTitle: editorState.documentTitle,
      currentContent: editorState.content,
      selectedText: editorState.selectedText,
      cursorPosition: editorState.cursorPosition,
      sectionType: editorState.sectionType
    };

    let basePrompt = '';
    
    switch (userIntent) {
      case 'improve_content':
        basePrompt = `Please analyze and improve the current content. Focus on clarity, completeness, and professional language.`;
        break;
      case 'add_structure':
        basePrompt = `Please add proper structure to this content with headings, bullet points, and logical organization.`;
        break;
      case 'clarify_ambiguity':
        basePrompt = `Please identify and clarify any ambiguous or unclear language in this content.`;
        break;
      case 'expand_section':
        basePrompt = `Please expand this section with additional relevant details and best practices.`;
        break;
      default:
        basePrompt = `Please analyze this content and suggest improvements.`;
    }

    return this.buildDirectEditSystemPrompt(context) + '\n\nUser Intent: ' + basePrompt;
  }

  /**
   * Check if preview system is properly configured
   */
  isPreviewSystemReady() {
    return !!(this.editorController && this.previewController);
  }

  /**
   * Get preview system status for debugging
   */
  getPreviewSystemStatus() {
    return {
      editorController: !!this.editorController,
      previewController: !!this.previewController,
      ready: this.isPreviewSystemReady(),
      pendingPreviews: this.previewController ? this.previewController.getPreviewCount() : 0
    };
  }
}

export default BedrockService;