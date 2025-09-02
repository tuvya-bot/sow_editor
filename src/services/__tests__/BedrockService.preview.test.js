/**
 * Tests for BedrockService preview system integration
 */

import { BedrockService } from '../bedrockService';
import { PreviewController } from '../PreviewController';
import { EditorController } from '../editorController';

// Mock AWS SDK
jest.mock('@aws-sdk/client-bedrock-runtime', () => ({
  BedrockRuntimeClient: jest.fn().mockImplementation(() => ({
    send: jest.fn()
  })),
  InvokeModelCommand: jest.fn()
}));

describe('BedrockService Preview System Integration', () => {
  let bedrockService;
  let mockEditorController;
  let mockPreviewController;

  beforeEach(() => {
    // Mock environment variables
    process.env.REACT_APP_AWS_ACCESS_KEY_ID = 'test-key';
    process.env.REACT_APP_AWS_SECRET_ACCESS_KEY = 'test-secret';
    process.env.REACT_APP_AWS_REGION = 'us-east-1';

    bedrockService = new BedrockService();

    // Create mock controllers
    mockEditorController = {
      insertTextAsPreview: jest.fn().mockReturnValue({
        success: true,
        previewId: 'test-preview-1',
        range: { anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 10 } }
      }),
      replaceTextAsPreview: jest.fn().mockReturnValue({
        success: true,
        previewId: 'test-preview-2',
        range: { anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 15 } }
      }),
      deleteTextAsPreview: jest.fn().mockReturnValue({
        success: true,
        previewId: 'test-preview-3',
        range: { anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 5 } }
      }),
      getPlainText: jest.fn().mockReturnValue('Test document content'),
      selection: { anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 0 } }
    };

    mockPreviewController = {
      createPreview: jest.fn().mockReturnValue({
        success: true,
        previewId: 'test-preview-1',
        preview: { id: 'test-preview-1', type: 'suggestion' }
      }),
      getPreviewCount: jest.fn().mockReturnValue(0),
      hasActivePreviews: jest.fn().mockReturnValue(false)
    };

    bedrockService.setEditorController(mockEditorController);
    bedrockService.setPreviewController(mockPreviewController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Preview System Setup', () => {
    test('should set preview controller correctly', () => {
      expect(bedrockService.previewController).toBe(mockPreviewController);
    });

    test('should check if preview system is ready', () => {
      expect(bedrockService.isPreviewSystemReady()).toBe(true);
    });

    test('should return preview system status', () => {
      const status = bedrockService.getPreviewSystemStatus();
      expect(status).toEqual({
        editorController: true,
        previewController: true,
        ready: true,
        pendingPreviews: 0
      });
    });
  });

  describe('Preview Command Parsing', () => {
    test('should parse editor commands as previews', () => {
      const commandsText = `INSERT: New content here
REPLACE: old text WITH new text
DELETE: unnecessary text`;
      
      const context = { cursorPosition: 'end' };
      const previewCommands = bedrockService.parseEditorCommandsAsPreview(commandsText, context);

      expect(previewCommands).toHaveLength(3);
      
      expect(previewCommands[0]).toEqual({
        type: 'insert_preview',
        text: 'New content here',
        previewType: 'suggestion',
        position: 'end',
        reasoning: 'Adding new content',
        metadata: {
          source: 'ai',
          operation: 'insert',
          confidence: 0.8
        }
      });

      expect(previewCommands[1]).toEqual({
        type: 'replace_preview',
        oldText: 'old text',
        newText: 'new text',
        previewType: 'replacement',
        reasoning: 'Improving existing content',
        metadata: {
          source: 'ai',
          operation: 'replace',
          confidence: 0.9
        }
      });

      expect(previewCommands[2]).toEqual({
        type: 'delete_preview',
        text: 'unnecessary text',
        previewType: 'suggestion',
        reasoning: 'Removing unnecessary content',
        metadata: {
          source: 'ai',
          operation: 'delete',
          confidence: 0.8
        }
      });
    });

    test('should parse simple response as preview', () => {
      const responseText = `EDITOR_CONTENT:
• Project Overview
• Scope Definition
• Timeline and Milestones

CHAT_COMMENT:
I've added a structured outline to organize your SOW sections.`;

      const context = { cursorPosition: 'end' };
      const result = bedrockService.parseDirectEditResponseAsPreview(responseText, context);

      expect(result.type).toBe('preview_edit');
      expect(result.previewChanges).toHaveLength(1);
      expect(result.previewChanges[0]).toEqual({
        type: 'insert_preview',
        text: '• Project Overview\n• Scope Definition\n• Timeline and Milestones',
        previewType: 'suggestion',
        position: 'end',
        reasoning: 'AI-generated content improvement',
        metadata: {
          source: 'ai',
          operation: 'insert',
          confidence: 0.8
        }
      });
      expect(result.chatComment).toBe('I\'ve added a structured outline to organize your SOW sections.');
    });
  });

  describe('Preview Execution', () => {
    test('should execute insert preview changes', async () => {
      const previewChanges = [{
        type: 'insert_preview',
        text: 'New content',
        previewType: 'suggestion',
        position: 'end',
        reasoning: 'Adding content',
        metadata: { source: 'ai', operation: 'insert', confidence: 0.8 }
      }];

      // Mock findTextRange to return null (not needed for insert)
      bedrockService.findTextRange = jest.fn().mockReturnValue(null);

      const results = await bedrockService.executeEditorChangesAsPreview(previewChanges);

      expect(results).toHaveLength(1);
      expect(results[0].result.success).toBe(true);
      expect(mockEditorController.insertTextAsPreview).toHaveBeenCalledWith(
        'New content',
        'suggestion',
        {
          at: 'end',
          metadata: { source: 'ai', operation: 'insert', confidence: 0.8 }
        }
      );
      expect(mockPreviewController.createPreview).toHaveBeenCalled();
    });

    test('should execute replace preview changes', async () => {
      const previewChanges = [{
        type: 'replace_preview',
        oldText: 'old content',
        newText: 'new content',
        previewType: 'replacement',
        reasoning: 'Improving content',
        metadata: { source: 'ai', operation: 'replace', confidence: 0.9 }
      }];

      // Mock findTextRange to return a valid range
      const mockRange = { anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 11 } };
      bedrockService.findTextRange = jest.fn().mockReturnValue(mockRange);

      const results = await bedrockService.executeEditorChangesAsPreview(previewChanges);

      expect(results).toHaveLength(1);
      expect(results[0].result.success).toBe(true);
      expect(mockEditorController.replaceTextAsPreview).toHaveBeenCalledWith(
        'new content',
        mockRange,
        'replacement',
        {
          metadata: { source: 'ai', operation: 'replace', confidence: 0.9 }
        }
      );
      expect(mockPreviewController.createPreview).toHaveBeenCalled();
    });

    test('should handle text not found for replace operations', async () => {
      const previewChanges = [{
        type: 'replace_preview',
        oldText: 'nonexistent text',
        newText: 'new content',
        previewType: 'replacement',
        reasoning: 'Improving content',
        metadata: { source: 'ai', operation: 'replace', confidence: 0.9 }
      }];

      // Mock findTextRange to return null (text not found)
      bedrockService.findTextRange = jest.fn().mockReturnValue(null);

      const results = await bedrockService.executeEditorChangesAsPreview(previewChanges);

      expect(results).toHaveLength(1);
      expect(results[0].result.success).toBe(false);
      expect(results[0].result.error).toBe('Text to replace not found');
    });
  });

  describe('Template Preview Application', () => {
    test('should apply template content as preview', async () => {
      const templateContent = 'Template content here';
      const insertionPoint = { anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 0 } };

      const result = await bedrockService.applyTemplateAsPreview(templateContent, insertionPoint);

      expect(result.success).toBe(true);
      expect(result.type).toBe('template_preview');
      expect(mockEditorController.insertTextAsPreview).toHaveBeenCalledWith(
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
      expect(mockPreviewController.createPreview).toHaveBeenCalled();
    });

    test('should handle template preview errors', async () => {
      mockEditorController.insertTextAsPreview.mockReturnValue({
        success: false,
        error: 'Insert failed'
      });

      const result = await bedrockService.applyTemplateAsPreview('Template content');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Insert failed');
    });
  });

  describe('Error Handling', () => {
    test('should handle missing preview controller', async () => {
      bedrockService.setPreviewController(null);

      await expect(
        bedrockService.executeEditorChangesAsPreview([])
      ).rejects.toThrow('Both editor controller and preview controller must be set for preview operations.');
    });

    test('should handle missing editor controller', async () => {
      bedrockService.setEditorController(null);

      await expect(
        bedrockService.executeEditorChangesAsPreview([])
      ).rejects.toThrow('Both editor controller and preview controller must be set for preview operations.');
    });
  });
});