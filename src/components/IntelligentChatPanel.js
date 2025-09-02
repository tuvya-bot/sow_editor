import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Loader, Wand2, FileText } from 'lucide-react';
import useSowStore from '../stores/sowStore';
import SOWTemplateFillingService from '../services/sowTemplateFillingService';

const IntelligentChatPanel = ({ 
  onTemplateFill,
  templateContent = '',
  editorController = null,
  initialMessage = null
}) => {
  const [inputValue, setInputValue] = useState('');
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [fillingService] = useState(() => new SOWTemplateFillingService());
  const messagesEndRef = useRef(null);

  // Initialize with greeting or transcript-based message
  useEffect(() => {
    if (initialMessage) {
      setMessages([{
        id: Date.now(),
        role: 'assistant',
        content: initialMessage.message,
        type: initialMessage.type,
        extractedInfo: initialMessage.extractedInfo
      }]);
      fillingService.setCurrentStage('gathering_info');
      if (initialMessage.extractedInfo) {
        fillingService.extractedInfo = { ...initialMessage.extractedInfo };
      }
    } else {
      const greeting = fillingService.generateGreeting();
      setMessages([{
        id: Date.now(),
        role: 'assistant',
        content: greeting.message,
        type: greeting.type
      }]);
    }
  }, [fillingService, initialMessage]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const addMessage = (message) => {
    setMessages(prev => [...prev, { ...message, id: Date.now() }]);
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage = {
      role: 'user',
      content: inputValue.trim()
    };

    addMessage(userMessage);
    const userInput = inputValue.trim();
    setInputValue('');
    setIsLoading(true);

    try {
      let response;
      const currentStage = fillingService.getCurrentStage();

      if (currentStage === 'greeting') {
        // Process initial problem statement
        response = await fillingService.processProblemStatement(userInput, templateContent);
      } else if (currentStage === 'gathering_info') {
        // Check for compute migration selection (after file migration is done)
        if (fillingService.extractedInfo['Database Migration Strategy'] && fillingService.extractedInfo['File Migration Strategy'] && !fillingService.extractedInfo['Compute Migration Strategy']) {
          if (userInput.match(/^\s*1\s*$/) || userInput.toLowerCase().includes('ec2')) {
            const strategyContent = await fillingService.generateStrategyContent('EC2', 'compute');
            fillingService.extractedInfo['Compute Migration Strategy'] = strategyContent;
            fillingService.setCurrentStage('completed');
            response = {
              type: 'continue_conversation',
              message: "Excellent! I've configured your compute migration with EC2. Your SOW template is now complete with all migration strategies configured.",
              extractedInfo: fillingService.getExtractedInfo(),
              shouldUpdateTemplate: true
            };
          } else if (userInput.match(/^\s*2\s*$/) || userInput.toLowerCase().includes('ecs') && userInput.toLowerCase().includes('ec2')) {
            const strategyContent = await fillingService.generateStrategyContent('ECS on EC2', 'compute');
            fillingService.extractedInfo['Compute Migration Strategy'] = strategyContent;
            fillingService.setCurrentStage('completed');
            response = {
              type: 'continue_conversation',
              message: "Perfect! I've configured your compute migration with ECS on EC2. Your SOW template is now complete with all migration strategies configured.",
              extractedInfo: fillingService.getExtractedInfo(),
              shouldUpdateTemplate: true
            };
          } else if (userInput.match(/^\s*3\s*$/) || userInput.toLowerCase().includes('fargate')) {
            const strategyContent = await fillingService.generateStrategyContent('ECS on Fargate', 'compute');
            fillingService.extractedInfo['Compute Migration Strategy'] = strategyContent;
            fillingService.setCurrentStage('completed');
            response = {
              type: 'continue_conversation',
              message: "Great! I've configured your compute migration with ECS on Fargate. Your SOW template is now complete with all migration strategies configured.",
              extractedInfo: fillingService.getExtractedInfo(),
              shouldUpdateTemplate: true
            };
          } else if (userInput.match(/^\s*4\s*$/) || userInput.toLowerCase().includes('eks')) {
            const strategyContent = await fillingService.generateStrategyContent('EKS', 'compute');
            fillingService.extractedInfo['Compute Migration Strategy'] = strategyContent;
            fillingService.setCurrentStage('completed');
            response = {
              type: 'continue_conversation',
              message: "Excellent! I've configured your compute migration with EKS. Your SOW template is now complete with all migration strategies configured.",
              extractedInfo: fillingService.getExtractedInfo(),
              shouldUpdateTemplate: true
            };
          } else if (userInput.match(/^\s*5\s*$/) || userInput.toLowerCase().includes('lambda')) {
            const strategyContent = await fillingService.generateStrategyContent('Lambda', 'compute');
            fillingService.extractedInfo['Compute Migration Strategy'] = strategyContent;
            fillingService.setCurrentStage('completed');
            response = {
              type: 'continue_conversation',
              message: "Perfect! I've configured your compute migration with Lambda. Your SOW template is now complete with all migration strategies configured.",
              extractedInfo: fillingService.getExtractedInfo(),
              shouldUpdateTemplate: true
            };
          }
        }
        // Check for file migration selection (if database is done but file isn't)
        else if (fillingService.extractedInfo['Database Migration Strategy'] && !fillingService.extractedInfo['File Migration Strategy'] && userInput.match(/^\s*1\s*$/)) {
          console.log('*** FILE MIGRATION DATASYNC SELECTED ***');
          const strategyContent = await fillingService.generateStrategyContent('AWS DataSync', 'file');
          fillingService.extractedInfo['File Migration Strategy'] = strategyContent;
          response = {
            type: 'compute_strategy_question',
            message: "Excellent! I've configured your file migration with AWS DataSync.\n\nNow let's choose your compute migration strategy:\n\n1. **EC2** - Traditional virtual machines with full control\n2. **ECS on EC2** - Containerized applications on managed EC2\n3. **ECS on Fargate** - Serverless containers\n4. **EKS** - Kubernetes orchestration\n5. **Lambda** - Serverless functions\n\nWhich compute strategy fits your application architecture?",
            extractedInfo: fillingService.getExtractedInfo(),
            shouldUpdateTemplate: true
          };
        } else if (fillingService.extractedInfo['Database Migration Strategy'] && !fillingService.extractedInfo['File Migration Strategy'] && userInput.match(/^\s*2\s*$/)) {
          console.log('*** FILE MIGRATION REPLICATION SELECTED ***');
          const strategyContent = await fillingService.generateStrategyContent('Cross-region replication', 'file');
          fillingService.extractedInfo['File Migration Strategy'] = strategyContent;
          response = {
            type: 'compute_strategy_question',
            message: "Perfect! I've configured your file migration with Cross-region replication.\n\nNow let's choose your compute migration strategy:\n\n1. **EC2** - Traditional virtual machines with full control\n2. **ECS on EC2** - Containerized applications on managed EC2\n3. **ECS on Fargate** - Serverless containers\n4. **EKS** - Kubernetes orchestration\n5. **Lambda** - Serverless functions\n\nWhich compute strategy fits your application architecture?",
            extractedInfo: fillingService.getExtractedInfo(),
            shouldUpdateTemplate: true
          };
        }
        // Check if user is responding to a database strategy question (only if no database strategy set yet)
        else if (!fillingService.extractedInfo['Database Migration Strategy'] && (userInput.toLowerCase().includes('dms') || userInput.toLowerCase().includes('database migration service') || userInput.match(/\b1\b/))) {
          const strategyContent = await fillingService.generateStrategyContent('AWS DMS', 'database');
          fillingService.extractedInfo['Database Migration Strategy'] = strategyContent;
          
          // Check if file migration is needed
          if (!fillingService.extractedInfo['File Migration Strategy']) {
            response = {
              type: 'strategy_question',
              message: "Perfect! I've configured your database migration with AWS DMS.\n\nNow for file system migration, which strategy would you prefer?\n\n1. **AWS DataSync** - Automated transfer for large datasets with ongoing sync\n2. **Cross-region replication** - For disaster recovery scenarios\n\nWhich approach fits your needs better?",
              extractedInfo: fillingService.getExtractedInfo(),
              shouldUpdateTemplate: true
            };
          } else {
            fillingService.setCurrentStage('completed');
            response = {
              type: 'continue_conversation',
              message: "Perfect! I've configured your database migration with AWS DMS. Your SOW template is now complete with all migration strategies configured. What other aspects would you like to discuss?",
              extractedInfo: fillingService.getExtractedInfo(),
              shouldUpdateTemplate: true
            };
          }
        } else if (!fillingService.extractedInfo['Database Migration Strategy'] && (userInput.toLowerCase().includes('backup') || userInput.toLowerCase().includes('restore') || userInput.match(/\b2\b/))) {
          const strategyContent = await fillingService.generateStrategyContent('Backup/Restore', 'database');
          fillingService.extractedInfo['Database Migration Strategy'] = strategyContent;
          
          // Check if file migration is needed
          if (!fillingService.extractedInfo['File Migration Strategy']) {
            response = {
              type: 'strategy_question',
              message: "Got it! I've configured your database migration with Backup/Restore.\n\nNow for file system migration, which strategy would you prefer?\n\n1. **AWS DataSync** - Automated transfer for large datasets with ongoing sync\n2. **Cross-region replication** - For disaster recovery scenarios\n\nWhich approach fits your needs better?",
              extractedInfo: fillingService.getExtractedInfo(),
              shouldUpdateTemplate: true
            };
          } else {
            fillingService.setCurrentStage('completed');
            response = {
              type: 'continue_conversation',
              message: "Got it! I've configured your database migration with Backup/Restore. Your SOW template is now complete with all migration strategies configured. What other aspects would you like to discuss?",
              extractedInfo: fillingService.getExtractedInfo(),
              shouldUpdateTemplate: true
            };
          }

        } else {
          console.log('=== PROCESSING ADDITIONAL INFO ===');
          console.log('User input:', userInput);
          console.log('Current stage:', currentStage);
          // Process additional information normally
          response = await fillingService.processAdditionalInfo(userInput, templateContent);
          console.log('Additional info response:', response);
        }
      } else if (currentStage === 'completed') {
        // Handle conversation after template is complete
        if (userInput.toLowerCase().includes('start over') || userInput.toLowerCase().includes('restart')) {
          fillingService.reset();
          const greeting = fillingService.generateGreeting();
          response = {
            type: 'greeting',
            message: greeting.message
          };
        } else {
          response = {
            type: 'general',
            message: "Your SOW template is complete! All placeholders have been filled and migration strategies are configured. You can continue editing the document or ask me any questions about the migration strategies. If you'd like to start over with a new template, just say 'restart'."
          };
        }
      } else {
        // Handle general conversation or restart
        if (userInput.toLowerCase().includes('start over') || userInput.toLowerCase().includes('restart')) {
          fillingService.reset();
          const greeting = fillingService.generateGreeting();
          response = {
            type: 'greeting',
            message: greeting.message
          };
        } else {
          response = {
            type: 'general',
            message: "I'm here to help you fill out the SOW template. If you'd like to start over, just say 'restart' or 'start over'."
          };
        }
      }

      // Add AI response
      addMessage({
        role: 'assistant',
        content: response.message,
        type: response.type,
        extractedInfo: response.extractedInfo,
        recommendations: response.recommendations
      });

      // Auto-fill template with extracted information
      if (response.extractedInfo && Object.keys(response.extractedInfo).length > 0 && onTemplateFill) {
        console.log('=== IntelligentChatPanel DEBUG ===');
        console.log('🔄 Auto-filling template with:', response.extractedInfo);
        console.log('Project Duration in response:', response.extractedInfo['Project Duration']);
        
        // Set project duration globally and update table data
        if (response.extractedInfo['Project Duration']) {
          console.log('*** SETTING PROJECT DURATION GLOBALLY ***');
          console.log('Duration value:', response.extractedInfo['Project Duration']);
          window.userProjectDuration = response.extractedInfo['Project Duration'];
          // Trigger template update to apply project duration
          setTimeout(() => {
            console.log('*** DISPATCHING updateProjectDuration EVENT ***');
            const event = new CustomEvent('updateProjectDuration', { 
              detail: { duration: response.extractedInfo['Project Duration'] } 
            });
            window.dispatchEvent(event);
          }, 100);
        }
        
        console.log('*** CALLING onTemplateFill ***');
        onTemplateFill(response.extractedInfo, []);
        console.log('=== IntelligentChatPanel DEBUG END ===');
      }

      // Handle continuous conversation updates
      if (response.type === 'continue_conversation' && response.shouldUpdateTemplate && onTemplateFill) {
        const placeholderMapping = fillingService.generatePlaceholderMapping();
        onTemplateFill(placeholderMapping, []);
      }

    } catch (error) {
      console.error('Error processing message:', error);
      addMessage({
        role: 'assistant',
        content: 'I encountered an error processing your request. Please try again or check your AWS configuration.',
        type: 'error'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleRestart = () => {
    fillingService.reset();
    const greeting = fillingService.generateGreeting();
    setMessages([{
      id: Date.now(),
      role: 'assistant',
      content: greeting.message,
      type: greeting.type
    }]);
  };

  const handleFillTemplate = () => {
    if (onTemplateFill) {
      const placeholderMapping = fillingService.generatePlaceholderMapping();
      onTemplateFill(placeholderMapping);
      addMessage({
        role: 'assistant',
        content: "✅ Template filled with current information!",
        type: 'template_filled'
      });
    }
  };

  return (
    <div className="intelligent-chat-panel" style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      background: '#f8f9fa'
    }}>
      {/* Header */}
      <div className="chat-header" style={{
        padding: '16px',
        borderBottom: '1px solid #e2e8f0',
        background: 'white',
        borderRadius: '8px 8px 0 0'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '16px',
              fontWeight: '600'
            }}>
              <Wand2 size={20} />
              SOW Template Assistant
            </h3>
            <p style={{
              margin: '4px 0 0 0',
              fontSize: '14px',
              color: '#6b7280'
            }}>
              AI-powered template filling
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleRestart}
              style={{
                padding: '6px 12px',
                backgroundColor: '#6b7280',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                fontSize: '12px',
                cursor: 'pointer'
              }}
            >
              Restart
            </button>
            {Object.keys(fillingService.getExtractedInfo()).length > 0 && (
              <button
                onClick={handleFillTemplate}
                style={{
                  padding: '6px 12px',
                  backgroundColor: '#3b82f6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  fontSize: '12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <FileText size={14} />
                Fill Template
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="chat-messages" style={{
        flex: 1,
        overflowY: 'auto',
        padding: '16px',
        background: 'white',
        margin: '0 16px 16px 16px',
        borderRadius: '8px',
        border: '1px solid #e2e8f0'
      }}>
        {messages.map((message) => (
          <div
            key={message.id}
            className={`message ${message.role}`}
            style={{
              marginBottom: '16px',
              padding: '12px',
              borderRadius: '8px',
              backgroundColor: message.role === 'user' ? '#eff6ff' : '#f0fdf4',
              marginLeft: message.role === 'user' ? '20%' : '0',
              marginRight: message.role === 'assistant' ? '20%' : '0'
            }}
          >
            <div style={{
              fontWeight: '600',
              fontSize: '14px',
              marginBottom: '4px',
              color: '#374151',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              {message.role === 'user' ? (
                <>
                  <User size={16} />
                  You
                </>
              ) : (
                <>
                  <Bot size={16} />
                  Claude
                </>
              )}
            </div>
            <div style={{
              color: '#1f2937',
              whiteSpace: 'pre-line',
              lineHeight: '1.5'
            }}>
              {message.content}
            </div>


          </div>
        ))}

        {isLoading && (
          <div className="message assistant" style={{
            marginBottom: '16px',
            padding: '12px',
            borderRadius: '8px',
            backgroundColor: '#f0fdf4'
          }}>
            <div style={{
              fontWeight: '600',
              fontSize: '14px',
              marginBottom: '4px',
              color: '#374151',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <Bot size={16} />
              Claude
            </div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: '#1f2937'
            }}>
              <Loader size={16} className="animate-spin" />
              Analyzing your information...
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="chat-input" style={{
        padding: '16px',
        borderTop: '1px solid #e2e8f0',
        background: 'white',
        display: 'flex',
        gap: '8px'
      }}>
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Describe your migration project or provide additional details..."
          disabled={isLoading}
          style={{
            flex: 1,
            padding: '8px 12px',
            border: '1px solid #d1d5db',
            borderRadius: '4px',
            outline: 'none',
            fontSize: '14px'
          }}
        />
        <button
          onClick={handleSendMessage}
          disabled={!inputValue.trim() || isLoading}
          style={{
            padding: '8px 16px',
            backgroundColor: !inputValue.trim() || isLoading ? '#9ca3af' : '#3b82f6',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: !inputValue.trim() || isLoading ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  );
};

export default IntelligentChatPanel;