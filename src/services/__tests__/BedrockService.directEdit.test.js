import { BedrockService } from '../bedrockService';
import { EditorController } from '../editorController';

// Mock TextEncoder for Node.js environment
global.TextEncoder = global.TextEncoder || require('util').TextEncoder;
global.TextDecoder = global.TextDecoder || require('util').TextDecoder;

// Mock AWS SDK
jest.mock('@aws-sdk/client-bedrock-runtime', () => ({
  BedrockRuntimeClient: jest.fn().mockImplementation(() => ({
    send: jest.fn()
  })),
  InvokeModelCommand: jest.fn()
}));

describe('BedrockService - Direct Editor Integration', () => {
  let bedrockService;
  let mockEditorController;
  let mockClientSend;

  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();
    
    // Mock environment variables
    process.env.REACT_APP_AWS_ACCESS_KEY_ID = 'test-key';
    process.env.REACT_APP_AWS_SECRET_ACCESS_KEY = 'test-secret';
    process.env.REACT_APP_AWS_REGION = 'us-east-1';

    bedrockService = new BedrockService();
    
    // Mock the client's send method
    mockClientSend = jest.fn();
    bedrockService.client.send = mockClientSend;
    
    // Mock editor controller
    mockEditorController = {
      insertText: jest.fn().mockReturnValue({ success: true }),
      replaceText: jest.fn().mockReturnValue({ success: true }),
      highlightText: jest.fn().mockReturnValue({ success: true }),
      getPlainText: jest.fn().mockReturnValue('Sample document content'),
      getSelectedText: jest.fn().mockReturnValue('selected text')
    };

    bedrockService.setEditorController(mockEditorController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('setEditorController', () => {
    it('should set the editor controller', () => {
      const controller = new EditorController();
      bedrockService.setEditorController(controller);
      expect(bedrockService.editorController).toBe(controller);
    });
  });

  describe('generateDirectEdit', () => {
    it('should generate direct editor changes', async () => {
      const mockResponse = {
        body: new TextEncoder().encode(JSON.stringify({
          content: [{
            text: `EDITOR_COMMANDS:
INSERT: • Project Overview
REPLACE: vague requirements WITH specific requirements
HIGHLIGHT: unclear timeline

CHAT_COMMENT:
I've improved the structure and highlighted areas needing clarification.`
          }]
        }))
      };

      mockClientSend.mockResolvedValue(mockResponse);

      const result = await bedrockService.generateDirectEdit('Some content', {
        sectionType: 'scope',
        documentTitle: 'Test SOW'
      });

      expect(result.type).toBe('direct_edit');
      expect(result.editorChanges).toHaveLength(3);
      expect(result.editorChanges[0].type).toBe('insert');
      expect(result.editorChanges[1].type).toBe('replace');
      expect(result.editorChanges[2].type).toBe('highlight');
      expect(result.chatComment).toContain('improved the structure');
      expect(result.requiresConfirmation).toBe(true);
    });

    it('should handle API errors gracefully', async () => {
      mockClientSend.mockRejectedValue(new Error('API Error'));

      await expect(bedrockService.generateDirectEdit('content'))
        .rejects.toThrow('Failed to generate direct edit: API Error');
    });
  });

  describe('parseEditorCommands', () => {
    it('should parse INSERT commands', () => {
      const commandsText = 'INSERT: New content here';
      const commands = bedrockService.parseEditorCommands(commandsText, {});
      
      expect(commands).toHaveLength(1);
      expect(commands[0].type).toBe('insert');
      expect(commands[0].text).toBe('New content here');
    });

    it('should parse REPLACE commands', () => {
      const commandsText = 'REPLACE: old text WITH new text';
      const commands = bedrockService.parseEditorCommands(commandsText, {});
      
      expect(commands).toHaveLength(1);
      expect(commands[0].type).toBe('replace');
      expect(commands[0].oldText).toBe('old text');
      expect(commands[0].newText).toBe('new text');
    });

    it('should parse HIGHLIGHT commands', () => {
      const commandsText = 'HIGHLIGHT: ambiguous text';
      const commands = bedrockService.parseEditorCommands(commandsText, {});
      
      expect(commands).toHaveLength(1);
      expect(commands[0].type).toBe('highlight');
      expect(commands[0].text).toBe('ambiguous text');
    });

    it('should parse DELETE commands', () => {
      const commandsText = 'DELETE: unnecessary text';
      const commands = bedrockService.parseEditorCommands(commandsText, {});
      
      expect(commands).toHaveLength(1);
      expect(commands[0].type).toBe('delete');
      expect(commands[0].text).toBe('unnecessary text');
    });

    it('should parse multiple commands', () => {
      const commandsText = `INSERT: New section
REPLACE: old WITH new
HIGHLIGHT: unclear part`;
      const commands = bedrockService.parseEditorCommands(commandsText, {});
      
      expect(commands).toHaveLength(3);
      expect(commands[0].type).toBe('insert');
      expect(commands[1].type).toBe('replace');
      expect(commands[2].type).toBe('highlight');
    });
  });

  describe('executeEditorChanges', () => {
    it('should execute INSERT changes', async () => {
      const changes = [{
        type: 'insert',
        text: 'New content',
        position: 'end'
      }];

      const results = await bedrockService.executeEditorChanges(changes);
      
      expect(mockEditorController.insertText).toHaveBeenCalledWith('New content', {
        at: 'end',
        preview: true
      });
      expect(results).toHaveLength(1);
      expect(results[0].result.success).toBe(true);
    });

    it('should execute REPLACE changes', async () => {
      const changes = [{
        type: 'replace',
        oldText: 'old text',
        newText: 'new text'
      }];

      // Mock findTextRange to return a valid range
      bedrockService.findTextRange = jest.fn().mockReturnValue({
        anchor: { path: [0, 0], offset: 0 },
        focus: { path: [0, 0], offset: 8 }
      });

      const results = await bedrockService.executeEditorChanges(changes);
      
      expect(mockEditorController.replaceText).toHaveBeenCalledWith('new text', {
        at: { anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 8 } },
        preview: true
      });
      expect(results).toHaveLength(1);
      expect(results[0].result.success).toBe(true);
    });

    it('should execute HIGHLIGHT changes', async () => {
      const changes = [{
        type: 'highlight',
        text: 'text to highlight',
        highlightType: 'suggestion'
      }];

      bedrockService.findTextRange = jest.fn().mockReturnValue({
        anchor: { path: [0, 0], offset: 0 },
        focus: { path: [0, 0], offset: 17 }
      });

      const results = await bedrockService.executeEditorChanges(changes);
      
      expect(mockEditorController.highlightText).toHaveBeenCalledWith(
        { anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 17 } },
        { type: 'suggestion' }
      );
      expect(results).toHaveLength(1);
      expect(results[0].result.success).toBe(true);
    });

    it('should throw error when editor controller not set', async () => {
      bedrockService.setEditorController(null);
      
      await expect(bedrockService.executeEditorChanges([]))
        .rejects.toThrow('Editor controller not set');
    });
  });

  describe('createConfirmationWorkflow', () => {
    it('should create confirmation workflow structure', () => {
      const editorChanges = [{ type: 'insert', text: 'test' }];
      const chatComment = 'Test comment';
      
      const workflow = bedrockService.createConfirmationWorkflow(editorChanges, chatComment);
      
      expect(workflow.type).toBe('editor_confirmation');
      expect(workflow.editorChanges).toBe(editorChanges);
      expect(workflow.chatComment).toBe(chatComment);
      expect(workflow.status).toBe('pending');
      expect(workflow.actions).toHaveLength(3);
      expect(workflow.actions[0].type).toBe('accept_all');
      expect(workflow.actions[1].type).toBe('accept_selective');
      expect(workflow.actions[2].type).toBe('reject_all');
    });
  });

  describe('generateContextualPrompt', () => {
    it('should generate contextual prompt for improve_content intent', () => {
      const editorState = {
        documentTitle: 'Test SOW',
        content: 'Some content',
        selectedText: 'selected',
        sectionType: 'scope'
      };

      const prompt = bedrockService.generateContextualPrompt(editorState, 'improve_content');
      
      expect(prompt).toContain('analyze and improve the current content');
      expect(prompt).toContain('Test SOW');
      expect(prompt).toContain('EDITOR_COMMANDS:');
    });

    it('should generate contextual prompt for add_structure intent', () => {
      const editorState = {
        documentTitle: 'Test SOW',
        content: 'Some content'
      };

      const prompt = bedrockService.generateContextualPrompt(editorState, 'add_structure');
      
      expect(prompt).toContain('add proper structure');
      expect(prompt).toContain('headings, bullet points');
    });
  });

  describe('buildDirectEditSystemPrompt', () => {
    it('should build system prompt with context', () => {
      const context = {
        documentTitle: 'Test SOW',
        sectionType: 'scope',
        selectedText: 'some text',
        cursorPosition: 'end'
      };

      const prompt = bedrockService.buildDirectEditSystemPrompt(context);
      
      expect(prompt).toContain('EDITOR_COMMANDS:');
      expect(prompt).toContain('CHAT_COMMENT:');
      expect(prompt).toContain('Test SOW');
      expect(prompt).toContain('scope');
      expect(prompt).toContain('some text');
      expect(prompt).toContain('INSERT:');
      expect(prompt).toContain('REPLACE:');
      expect(prompt).toContain('HIGHLIGHT:');
      expect(prompt).toContain('DELETE:');
    });
  });
});