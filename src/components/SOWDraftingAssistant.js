import React, { useState, useEffect, useRef } from 'react';
import { Send, Bot, User, Loader, FileText, CheckCircle, ArrowRight, Lightbulb, Edit3, ArrowLeft, Wand2 } from 'lucide-react';
import BedrockService from '../services/bedrockService';
import './SOWDraftingAssistant.css';

const SOWDraftingAssistant = ({ onSOWGenerated, onSkip }) => {
  const [stage, setStage] = useState('greeting'); // greeting, problem_statement, client_info, generating, review
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [problemStatement, setProblemStatement] = useState('');
  const [clientInfo, setClientInfo] = useState({});
  const [generatedSOW, setGeneratedSOW] = useState('');
  const [sowSections, setSowSections] = useState([]);
  const [mapTemplate, setMapTemplate] = useState('');
  
  const messagesEndRef = useRef(null);
  const bedrockService = new BedrockService();

  // Load MAP template on component mount
  useEffect(() => {
    loadMAPTemplate();
  }, []);

  // Load the MAP template from public folder
  const loadMAPTemplate = async () => {
    try {
      const response = await fetch('/MAPMobilizeSOWTemplate.md');
      if (response.ok) {
        const content = await response.text();
        setMapTemplate(content);
        console.log('✅ MAP template loaded successfully');
      }
    } catch (error) {
      console.error('Error loading MAP template:', error);
    }
  };

  // Initial greeting message
  useEffect(() => {
    const greetingMessage = {
      id: Date.now(),
      type: 'assistant',
      content: `Hello! I'm your SOW Drafting Assistant. I'll help you create a comprehensive Statement of Work based on AWS best practices.

To get started, please provide me with a brief problem statement or project description. For example:
• "We need to migrate our on-premises infrastructure to AWS"
• "Help us modernize our legacy applications using cloud-native services"
• "We want to implement a data analytics platform on AWS"

What project would you like to create a SOW for?`,
      timestamp: new Date()
    };
    setMessages([greetingMessage]);
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const addMessage = (content, type = 'user') => {
    const message = {
      id: Date.now() + Math.random(),
      type,
      content,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, message]);
    return message;
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage = inputValue.trim();
    setInputValue('');
    addMessage(userMessage, 'user');
    setIsLoading(true);

    try {
      if (stage === 'greeting') {
        // Process problem statement
        setProblemStatement(userMessage);
        await handleProblemStatement(userMessage);
      } else if (stage === 'client_info') {
        // Process client information
        await handleClientInfo(userMessage);
      } else if (stage === 'review') {
        // Handle review feedback
        await handleReviewFeedback(userMessage);
      }
    } catch (error) {
      console.error('Error processing message:', error);
      addMessage('I apologize, but I encountered an error. Please try again or contact support if the issue persists.', 'assistant');
    } finally {
      setIsLoading(false);
    }
  };

  const handleProblemStatement = async (statement) => {
    try {
      // Analyze the problem statement and ask for client information
      const analysisPrompt = `
Analyze this project problem statement and determine what additional client information would be most valuable for creating a comprehensive SOW:

Problem Statement: "${statement}"

Based on this, provide:
1. A brief acknowledgment of the project scope
2. 3-5 specific questions to gather essential client information (company size, timeline, budget range, technical requirements, etc.)
3. Keep it conversational and focused

Format your response as a natural conversation, not a list.
`;

      const response = await bedrockService.sendMessage(analysisPrompt, {
        context: 'sow_drafting_analysis',
        stage: 'problem_analysis'
      });

      addMessage(response.content || response, 'assistant');
      setStage('client_info');
    } catch (error) {
      console.error('Error analyzing problem statement:', error);
      addMessage('I understand your project needs. Let me gather some additional information to create the best SOW for you. Could you please tell me about your organization size, preferred timeline, and any specific technical requirements or constraints?', 'assistant');
      setStage('client_info');
    }
  };

  const handleClientInfo = async (info) => {
    try {
      // Process client information and generate SOW
      const clientData = { ...clientInfo, additionalInfo: info };
      setClientInfo(clientData);

      addMessage('Perfect! I have all the information I need. Let me generate a comprehensive SOW based on AWS best practices and your specific requirements. This will take a moment...', 'assistant');
      setStage('generating');

      // Generate the SOW
      await generateSOW(problemStatement, clientData);
    } catch (error) {
      console.error('Error processing client info:', error);
      addMessage('Thank you for the information. Let me generate your SOW now...', 'assistant');
      setStage('generating');
      await generateSOW(problemStatement, { additionalInfo: info });
    }
  };

  const generateSOW = async (problem, client) => {
    try {
      const sowPrompt = `
Create a comprehensive Statement of Work (SOW) based on the following information:

Problem Statement: ${problem}
Client Information: ${JSON.stringify(client, null, 2)}

Generate a complete SOW following the AWS MAP (Migration Acceleration Program) template structure with these sections:

1. **Executive Summary** - Brief overview of the project and objectives
2. **Project Scope** - Detailed scope including what's included and excluded
3. **Deliverables** - Specific deliverables and milestones
4. **Timeline** - Project phases and estimated duration
5. **Assumptions and Dependencies** - Key assumptions and external dependencies
6. **Success Criteria** - Measurable success metrics
7. **Roles and Responsibilities** - Client and AWS team responsibilities
8. **Risk Management** - Identified risks and mitigation strategies

Use AWS best practices and include:
- Specific AWS services relevant to the project
- Security and compliance considerations
- Cost optimization strategies
- Well-Architected Framework principles

Format the output as clean markdown that can be directly used in the SOW editor.
Make it professional, comprehensive, and tailored to the specific project needs.

Include realistic timelines, specific deliverables, and actionable next steps.
`;

      const response = await bedrockService.sendMessage(sowPrompt, {
        context: 'sow_generation',
        stage: 'full_generation',
        problemStatement: problem,
        clientInfo: client
      });

      const sowContent = response.content || response;
      setGeneratedSOW(sowContent);

      // Parse sections for review
      const sections = parseSowSections(sowContent);
      setSowSections(sections);

      addMessage(`Excellent! I've generated a comprehensive SOW for your project. Here's what I've included:

${sections.map(section => `• ${section.title}`).join('\n')}

The SOW is tailored to your specific requirements and follows AWS best practices. Would you like to:

1. **Review and Edit** - I can help you modify any sections
2. **Use This SOW** - Load it into the editor to start working
3. **Start Over** - Create a different SOW

What would you prefer?`, 'assistant');

      setStage('review');
    } catch (error) {
      console.error('Error generating SOW:', error);
      addMessage('I apologize, but I encountered an issue generating the SOW. Let me create a basic structure for you to start with.', 'assistant');
      
      // Fallback SOW structure
      const fallbackSOW = createFallbackSOW(problem, client);
      setGeneratedSOW(fallbackSOW);
      setStage('review');
    }
  };

  const handleReviewFeedback = async (feedback) => {
    const lowerFeedback = feedback.toLowerCase();
    
    if (lowerFeedback.includes('use') || lowerFeedback.includes('load') || lowerFeedback.includes('editor')) {
      // User wants to use the SOW
      addMessage('Perfect! Loading your SOW into the editor now. You can continue editing and refining it there.', 'assistant');
      setTimeout(() => {
        onSOWGenerated(generatedSOW, {
          problemStatement,
          clientInfo,
          sections: sowSections
        });
      }, 1000);
    } else if (lowerFeedback.includes('review') || lowerFeedback.includes('edit') || lowerFeedback.includes('modify')) {
      // User wants to review/edit
      addMessage('I\'d be happy to help you modify the SOW. What specific section would you like to change or what improvements would you like to make?', 'assistant');
    } else if (lowerFeedback.includes('start over') || lowerFeedback.includes('different')) {
      // User wants to start over
      setStage('greeting');
      setProblemStatement('');
      setClientInfo({});
      setGeneratedSOW('');
      setSowSections([]);
      addMessage('No problem! Let\'s start fresh. What new project would you like to create a SOW for?', 'assistant');
    } else {
      // Handle specific modification requests
      try {
        const modificationPrompt = `
The user wants to modify the SOW with this feedback: "${feedback}"

Current SOW:
${generatedSOW}

Please provide a revised version addressing their feedback while maintaining the professional structure and AWS best practices.
`;

        const response = await bedrockService.sendMessage(modificationPrompt, {
          context: 'sow_modification',
          stage: 'revision',
          originalSOW: generatedSOW,
          feedback: feedback
        });

        const revisedSOW = response.content || response;
        setGeneratedSOW(revisedSOW);
        
        addMessage('I\'ve updated the SOW based on your feedback. The changes have been incorporated while maintaining the professional structure. Would you like to use this version or make additional changes?', 'assistant');
      } catch (error) {
        console.error('Error modifying SOW:', error);
        addMessage('I understand your feedback. Would you like to load the current SOW into the editor where you can make detailed modifications?', 'assistant');
      }
    }
  };

  const parseSowSections = (sowContent) => {
    const sections = [];
    const lines = sowContent.split('\n');
    
    lines.forEach((line, index) => {
      if (line.match(/^#+\s+/)) {
        const title = line.replace(/^#+\s+/, '').trim();
        sections.push({
          title,
          level: (line.match(/^#+/) || [''])[0].length,
          lineNumber: index
        });
      }
    });
    
    return sections;
  };

  const createFallbackSOW = (problem, client) => {
    return `# Statement of Work

## Executive Summary
${problem}

## Project Scope
This project will address the client's requirements through a structured approach following AWS best practices.

## Deliverables
- Architecture design and documentation
- Implementation plan
- Migration strategy (if applicable)
- Security and compliance framework
- Cost optimization recommendations

## Timeline
- Phase 1: Assessment and Planning (2-3 weeks)
- Phase 2: Design and Architecture (3-4 weeks)
- Phase 3: Implementation (6-8 weeks)
- Phase 4: Testing and Go-Live (2-3 weeks)

## Success Criteria
- Successful deployment of AWS infrastructure
- Achievement of performance benchmarks
- Security compliance validation
- Cost optimization targets met

## Next Steps
1. Finalize project requirements
2. Conduct detailed assessment
3. Begin architecture design
4. Establish project timeline
`;
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="sow-drafting-assistant">
      {/* Main Panel - matching existing editor-panel */}
      <div className="assistant-main-panel">
        {/* Enhanced Controls - matching existing enhanced-controls */}
        <div className="assistant-controls">
          <div className="assistant-title">
            <Wand2 className="assistant-title-icon" size={20} />
            <span>SOW Drafting Assistant</span>
          </div>
          
          <button 
            onClick={onSkip}
            className="back-to-templates-btn"
            disabled={isLoading}
          >
            <ArrowLeft size={16} />
            Use Templates Instead
          </button>

          {/* Stage indicator matching existing view-mode-toggle */}
          <div className="stage-indicator">
            <button className={`stage-btn ${stage === 'greeting' ? 'active' : stage !== 'greeting' ? 'completed' : ''}`}>
              <CheckCircle size={16} />
              <span>Problem Statement</span>
            </button>
            <button className={`stage-btn ${stage === 'client_info' ? 'active' : ['generating', 'review'].includes(stage) ? 'completed' : ''}`}>
              <CheckCircle size={16} />
              <span>Client Information</span>
            </button>
            <button className={`stage-btn ${['generating', 'review'].includes(stage) ? 'active' : ''}`}>
              <FileText size={16} />
              <span>SOW Generation</span>
            </button>
          </div>
        </div>

        {/* Main Content Area - matching existing editor-content */}
        <div className="assistant-content">
          <div className="chat-messages">
            {messages.map((message) => (
              <div key={message.id} className={`message ${message.type}`}>
                <div className="message-avatar">
                  {message.type === 'assistant' ? <Bot size={16} /> : <User size={16} />}
                </div>
                <div className="message-content">
                  <div className="message-text">
                    {message.content.split('\n').map((line, index) => (
                      <div key={index}>{line}</div>
                    ))}
                  </div>
                  <div className="message-time">
                    {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            ))}
            
            {isLoading && (
              <div className="message assistant">
                <div className="message-avatar">
                  <Bot size={16} />
                </div>
                <div className="message-content">
                  <div className="typing-indicator">
                    <Loader className="spinning" size={16} />
                    <span>Analyzing and generating...</span>
                  </div>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>

          {/* Input area */}
          <div className="chat-input-container">
            <div className="input-wrapper">
              <textarea
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={
                  stage === 'greeting' 
                    ? "Describe your project or problem statement..."
                    : stage === 'client_info'
                    ? "Tell me about your organization, timeline, and requirements..."
                    : "How would you like to modify the SOW?"
                }
                disabled={isLoading}
                rows={3}
              />
              <button 
                onClick={handleSendMessage}
                disabled={!inputValue.trim() || isLoading}
                className="send-button"
              >
                <Send size={16} />
              </button>
            </div>
            
            <div className="input-actions">
              <div className="action-group">
                <button 
                  onClick={onSkip}
                  className="skip-button"
                  disabled={isLoading}
                >
                  Skip Assistant & Start Blank
                </button>
              </div>
              
              {stage === 'review' && generatedSOW && (
                <div className="action-group">
                  <button 
                    onClick={() => onSOWGenerated(generatedSOW, { problemStatement, clientInfo, sections: sowSections })}
                    className="use-sow-button"
                  >
                    <Edit3 size={16} />
                    Use This SOW
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SOWDraftingAssistant;
