import { BedrockService } from '../bedrockService';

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

describe('BedrockService - Clarification System', () => {
  let bedrockService;
  let mockClientSend;

  beforeEach(() => {
    jest.clearAllMocks();
    
    process.env.REACT_APP_AWS_ACCESS_KEY_ID = 'test-key';
    process.env.REACT_APP_AWS_SECRET_ACCESS_KEY = 'test-secret';
    process.env.REACT_APP_AWS_REGION = 'us-east-1';

    bedrockService = new BedrockService();
    mockClientSend = jest.fn();
    bedrockService.client.send = mockClientSend;
  });

  describe('clarifyRequirements', () => {
    it('should request clarification for ambiguous text', async () => {
      const mockResponse = {
        body: new TextEncoder().encode(JSON.stringify({
          content: [{
            text: `CLARIFICATION_QUESTIONS:
- What specific deliverables are expected?
- What is the exact timeline for completion?
- Who are the key stakeholders involved?

SUGGESTED_REVISIONS:
- "Deliver comprehensive project documentation including technical specifications, user guides, and testing reports within 30 business days"
- "Complete all project phases with defined milestones and stakeholder approval gates"
- "Provide detailed project deliverables as outlined in Appendix A by March 15, 2024"

CHAT_COMMENT:
This text is too vague and could lead to scope creep and timeline disputes. More specific language is needed.`
          }]
        }))
      };

      mockClientSend.mockResolvedValue(mockResponse);

      const result = await bedrockService.clarifyRequirements('complete the project deliverables');

      expect(result.type).toBe('clarification');
      expect(result.clarificationQuestions).toHaveLength(3);
      expect(result.clarificationQuestions[0]).toContain('specific deliverables');
      expect(result.suggestedRevisions).toHaveLength(3);
      expect(result.suggestedRevisions[0]).toContain('comprehensive project documentation');
      expect(result.chatComment).toContain('too vague');
      expect(result.requiresConfirmation).toBe(false);
    });

    it('should handle malformed clarification responses', async () => {
      const mockResponse = {
        body: new TextEncoder().encode(JSON.stringify({
          content: [{
            text: 'This is just a plain response without the expected format.'
          }]
        }))
      };

      mockClientSend.mockResolvedValue(mockResponse);

      const result = await bedrockService.clarifyRequirements('ambiguous text');

      expect(result.type).toBe('clarification');
      expect(result.clarificationQuestions).toEqual([]);
      expect(result.suggestedRevisions).toEqual([]);
      expect(result.chatComment).toContain('plain response');
    });

    it('should handle API errors', async () => {
      mockClientSend.mockRejectedValue(new Error('API Error'));

      await expect(bedrockService.clarifyRequirements('text'))
        .rejects.toThrow('API Error');
    });
  });

  describe('parseClarificationResponse', () => {
    it('should parse structured clarification response', () => {
      const responseText = `CLARIFICATION_QUESTIONS:
- What is the expected timeline?
- Who will review the deliverables?

SUGGESTED_REVISIONS:
- "Complete within 2 weeks with stakeholder review"
- "Deliver by Friday with manager approval"

CHAT_COMMENT:
The original text lacks specificity and clear accountability.`;

      const result = bedrockService.parseClarificationResponse(responseText);

      expect(result.type).toBe('clarification');
      expect(result.clarificationQuestions).toHaveLength(2);
      expect(result.clarificationQuestions[0]).toBe('What is the expected timeline?');
      expect(result.suggestedRevisions).toHaveLength(2);
      expect(result.suggestedRevisions[0]).toBe('Complete within 2 weeks with stakeholder review');
      expect(result.chatComment).toBe('The original text lacks specificity and clear accountability.');
    });

    it('should handle responses with quoted revisions', () => {
      const responseText = `CLARIFICATION_QUESTIONS:
- What is needed?

SUGGESTED_REVISIONS:
- "First revision with quotes"
- 'Second revision with single quotes'

CHAT_COMMENT:
Test comment.`;

      const result = bedrockService.parseClarificationResponse(responseText);

      expect(result.suggestedRevisions[0]).toBe('First revision with quotes');
      expect(result.suggestedRevisions[1]).toBe('Second revision with single quotes');
    });

    it('should handle malformed responses gracefully', () => {
      const responseText = 'Just a plain text response';

      const result = bedrockService.parseClarificationResponse(responseText);

      expect(result.type).toBe('clarification');
      expect(result.clarificationQuestions).toEqual([]);
      expect(result.suggestedRevisions).toEqual([]);
      expect(result.chatComment).toBe('Just a plain text response');
    });

    it('should handle object responses', () => {
      const responseObject = {
        chatComment: 'This is a comment from an object'
      };

      const result = bedrockService.parseClarificationResponse(responseObject);

      expect(result.chatComment).toBe('This is a comment from an object');
    });
  });
});