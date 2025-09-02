// AWS Configuration for Advanced SOW System
// This file will be populated with actual resource names after CloudFormation deployment

const AWS_CONFIG = {
  // AWS Region
  region: process.env.REACT_APP_AWS_REGION || 'us-east-1',
  
  // S3 Bucket Names (will be populated after deployment)
  buckets: {
    templates: process.env.REACT_APP_TEMPLATE_BUCKET || '',
    sessions: process.env.REACT_APP_SESSION_BUCKET || '',
    embeddings: process.env.REACT_APP_EMBEDDINGS_BUCKET || '',
    auditLogs: process.env.REACT_APP_AUDIT_LOGS_BUCKET || ''
  },
  
  // IAM Role ARN (will be populated after deployment)
  roleArn: process.env.REACT_APP_IAM_ROLE_ARN || '',
  
  // Bedrock Model IDs
  bedrock: {
    models: {
      claude3Sonnet: 'anthropic.claude-3-sonnet-20240229-v1:0',
      claude3Haiku: 'anthropic.claude-3-haiku-20240307-v1:0',
      titanEmbed: 'amazon.titan-embed-text-v1',
      cohereEmbed: 'cohere.embed-english-v3'
    }
  },
  
  // Cache settings
  cache: {
    templateTTL: 300000, // 5 minutes in milliseconds
    embeddingTTL: 600000, // 10 minutes in milliseconds
    sessionTTL: 1800000  // 30 minutes in milliseconds
  }
};

export default AWS_CONFIG;