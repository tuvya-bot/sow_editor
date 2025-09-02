import { S3Client, GetObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import MarkdownFormatter from './MarkdownFormatter';

/**
 * S3TemplateService - Handles retrieval of SOW templates from S3
 * Implements basic RAG (Retrieval-Augmented Generation) for template management
 * Now includes automatic formatting fixes for better presentation
 */
export class S3TemplateService {
  constructor() {
    // Initialize S3 client with credentials from environment
    const credentials = {
      accessKeyId: process.env.REACT_APP_AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.REACT_APP_AWS_SECRET_ACCESS_KEY,
    };

    if (process.env.REACT_APP_AWS_SESSION_TOKEN) {
      credentials.sessionToken = process.env.REACT_APP_AWS_SESSION_TOKEN;
    }

    this.s3Client = new S3Client({
      region: process.env.REACT_APP_AWS_REGION || 'us-east-1',
      credentials: credentials,
    });

    // S3 bucket configuration
    this.bucketName = process.env.REACT_APP_S3_TEMPLATES_BUCKET || 'sow-templates-bucket';
    this.templatesPrefix = 'templates/';
  }

  /**
   * Get list of available templates from S3
   * @returns {Promise<Array>} Array of template metadata
   */
  async getAvailableTemplates() {
    try {
      console.log('Fetching available templates from S3...');
      
      const command = new ListObjectsV2Command({
        Bucket: this.bucketName,
        Prefix: this.templatesPrefix,
        Delimiter: '/'
      });

      const response = await this.s3Client.send(command);
      
      if (!response.Contents) {
        console.log('No templates found in S3');
        return this.getDefaultTemplates();
      }

      const templates = [];
      
      for (const object of response.Contents) {
        // Skip folder markers
        if (object.Key.endsWith('/')) continue;
        
        console.log(`Processing template: ${object.Key}`);
        
        const templateName = object.Key.replace(this.templatesPrefix, '').replace(/\.(md|pdf)$/, '');
        console.log(`Template name: ${templateName}`);
        
        try {
          const description = await this.getTemplateDescription(object.Key);
          console.log(`Got description for ${templateName}: ${description}`);
          
          const template = {
            id: templateName.toLowerCase().replace(/\s+/g, '-'),
            name: this.formatTemplateName(templateName),
            description: description,
            s3Key: object.Key,
            fileType: object.Key.endsWith('.pdf') ? 'pdf' : 'markdown',
            lastModified: object.LastModified,
            size: object.Size
          };
          
          templates.push(template);
          console.log(`Added template: ${template.name} (${template.id})`);
        } catch (error) {
          console.error(`Failed to process template ${templateName}:`, error);
          // Continue processing other templates instead of failing completely
        }
      }

      console.log(`Found ${templates.length} templates in S3`);
      return templates;
      
    } catch (error) {
      console.error('Error fetching templates from S3:', error);
      console.log('Falling back to default templates');
      return this.getDefaultTemplates();
    }
  }

  /**
   * Retrieve a specific template content from S3
   * @param {string} templateId - Template identifier
   * @returns {Promise<string>} Template content (automatically formatted)
   */
  async getTemplateContent(templateId) {
    try {
      // Find the template by ID
      const templates = await this.getAvailableTemplates();
      const template = templates.find(t => t.id === templateId);
      
      if (!template) {
        throw new Error(`Template not found: ${templateId}`);
      }

      console.log(`Fetching template content: ${template.name}`);
      
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: template.s3Key
      });

      const response = await this.s3Client.send(command);
      const rawContent = await response.Body.transformToString();
      
      console.log(`Successfully retrieved template: ${template.name}`);
      
      // 🎨 Automatically format the template content
      console.log('🔧 Applying automatic formatting fixes...');
      const formattedContent = MarkdownFormatter.formatMarkdown(rawContent);
      
      // Log what changes were made
      const changes = MarkdownFormatter.detectChanges(rawContent, formattedContent);
      if (changes.length > 0) {
        console.log('✅ Applied formatting improvements:', changes.join(', '));
      }
      
      return formattedContent;
      
    } catch (error) {
      console.error('Error fetching template content:', error);
      
      // Fallback to default template
      const defaultTemplates = this.getDefaultTemplates();
      const defaultTemplate = defaultTemplates.find(t => t.id === templateId);
      
      if (defaultTemplate) {
        // Also format default templates
        return MarkdownFormatter.formatMarkdown(defaultTemplate.content);
      }
      
      throw new Error(`Template not available: ${templateId}`);
    }
  }

  /**
   * Get template description from metadata or first few lines
   * @param {string} s3Key - S3 object key
   * @returns {Promise<string>} Template description
   */
  async getTemplateDescription(s3Key) {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: s3Key,
        Range: 'bytes=0-500' // Get first 500 bytes for description
      });

      const response = await this.s3Client.send(command);
      const content = await response.Body.transformToString();
      
      // Extract description from first comment or heading
      const lines = content.split('\n');
      for (const line of lines) {
        if (line.startsWith('# ') || line.startsWith('## ')) {
          return line.replace(/^#+\s*/, '').trim();
        }
        if (line.startsWith('<!--') && line.includes('Description:')) {
          return line.replace(/<!--.*Description:\s*/, '').replace(/-->.*/, '').trim();
        }
      }
      
      return 'Professional SOW template';
      
    } catch (error) {
      return 'Professional SOW template';
    }
  }

  /**
   * Format template name for display
   * @param {string} fileName - Raw file name
   * @returns {string} Formatted name
   */
  formatTemplateName(fileName) {
    return fileName
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase())
      .trim();
  }

  /**
   * Get default templates when S3 is not available
   * @returns {Array} Default template options
   */
  getDefaultTemplates() {
    return [
      {
        id: 'software-development',
        name: 'Software Development SOW',
        description: 'Complete template for software development projects',
        content: `# Software Development Statement of Work

## 1. Project Overview
This Statement of Work outlines the development of a custom software solution to meet the client's specific business requirements.

### 1.1 Project Objectives
- Develop a scalable software application
- Implement modern development practices
- Ensure high-quality deliverables
- Provide comprehensive documentation

## 2. Scope of Work

### 2.1 Deliverables
- **Requirements Analysis Document**
  - Functional requirements specification
  - Technical requirements specification
  - User stories and acceptance criteria

- **System Design**
  - Architecture documentation
  - Database design
  - API specifications
  - UI/UX mockups

- **Software Development**
  - Frontend application development
  - Backend API development
  - Database implementation
  - Third-party integrations

- **Testing & Quality Assurance**
  - Unit testing implementation
  - Integration testing
  - User acceptance testing
  - Performance testing

- **Deployment & Documentation**
  - Production deployment
  - User documentation
  - Technical documentation
  - Training materials

### 2.2 Timeline
- **Phase 1: Discovery & Planning** (2 weeks)
  - Requirements gathering
  - Technical analysis
  - Project planning

- **Phase 2: Design & Architecture** (3 weeks)
  - System design
  - UI/UX design
  - Technical architecture

- **Phase 3: Development** (8 weeks)
  - Core functionality development
  - Feature implementation
  - Integration development

- **Phase 4: Testing & Deployment** (2 weeks)
  - Quality assurance testing
  - Bug fixes and optimization
  - Production deployment

## 3. Responsibilities

### 3.1 Client Responsibilities
- Provide timely feedback on deliverables
- Supply necessary business requirements
- Designate key stakeholders for decision-making
- Provide access to existing systems and data

### 3.2 Development Team Responsibilities
- Deliver high-quality software solutions
- Maintain regular communication
- Provide technical expertise and recommendations
- Ensure adherence to project timeline

## 4. Acceptance Criteria
- All deliverables meet specified requirements
- Software passes all testing phases
- Documentation is complete and accurate
- Client approval on final deliverables

## 5. Payment Terms
- 25% upon project initiation
- 25% upon completion of Phase 2
- 25% upon completion of Phase 3
- 25% upon final delivery and acceptance

## 6. Terms and Conditions
- Changes to scope require written approval
- Intellectual property rights as per master agreement
- Confidentiality and data protection compliance
- Support and maintenance terms to be defined separately`
      },
      {
        id: 'consulting-services',
        name: 'Consulting Services SOW',
        description: 'Template for professional consulting engagements',
        content: `# Consulting Services Statement of Work

## 1. Project Overview
This Statement of Work defines the consulting services to be provided to analyze, recommend, and implement business improvements.

### 1.1 Engagement Objectives
- Assess current business processes
- Identify improvement opportunities
- Provide strategic recommendations
- Support implementation planning

## 2. Scope of Work

### 2.1 Consulting Services
- **Business Process Analysis**
  - Current state assessment
  - Process mapping and documentation
  - Gap analysis and pain point identification
  - Stakeholder interviews and workshops

- **Strategic Recommendations**
  - Best practice research and analysis
  - Solution design and recommendations
  - Implementation roadmap development
  - Risk assessment and mitigation strategies

- **Implementation Support**
  - Change management planning
  - Training program development
  - Progress monitoring and reporting
  - Ongoing advisory support

### 2.2 Deliverables
- Current State Assessment Report
- Gap Analysis and Recommendations
- Implementation Roadmap
- Training Materials and Documentation
- Executive Summary and Presentation

### 2.3 Timeline
- **Week 1-2: Discovery Phase**
  - Stakeholder interviews
  - Process documentation
  - Data collection and analysis

- **Week 3-4: Analysis Phase**
  - Gap analysis
  - Best practice research
  - Solution development

- **Week 5-6: Recommendations Phase**
  - Report preparation
  - Presentation development
  - Implementation planning

## 3. Responsibilities

### 3.1 Client Responsibilities
- Provide access to key stakeholders
- Share relevant documentation and data
- Participate in interviews and workshops
- Review and approve deliverables

### 3.2 Consultant Responsibilities
- Conduct thorough analysis
- Provide expert recommendations
- Deliver high-quality reports
- Support implementation planning

## 4. Success Metrics
- Completion of all deliverables on time
- Client satisfaction with recommendations
- Actionable implementation roadmap
- Clear ROI projections for recommendations

## 5. Investment
- Professional consulting fees: [To be specified]
- Travel and expenses: [As incurred]
- Payment terms: Net 30 days

## 6. Terms and Conditions
- Confidentiality agreement in effect
- Intellectual property rights retained by consultant
- Changes to scope require written approval
- Termination clause as per master agreement`
      },
      {
        id: 'marketing-campaign',
        name: 'Marketing Campaign SOW',
        description: 'Template for marketing and advertising projects',
        content: `# Marketing Campaign Statement of Work

## 1. Campaign Overview
This Statement of Work outlines the development and execution of a comprehensive marketing campaign to achieve specified business objectives.

### 1.1 Campaign Objectives
- Increase brand awareness and visibility
- Generate qualified leads and conversions
- Enhance customer engagement
- Drive measurable business results

## 2. Scope of Work

### 2.1 Campaign Strategy & Planning
- **Market Research & Analysis**
  - Target audience research
  - Competitive analysis
  - Market positioning assessment
  - Customer journey mapping

- **Campaign Strategy Development**
  - Campaign concept and messaging
  - Channel strategy and media planning
  - Budget allocation and optimization
  - Timeline and milestone planning

### 2.2 Creative Development
- **Brand & Creative Assets**
  - Brand guidelines and style guide
  - Logo and visual identity elements
  - Marketing collateral design
  - Digital asset creation

- **Content Creation**
  - Website copy and content
  - Social media content calendar
  - Email marketing templates
  - Video and multimedia content

### 2.3 Campaign Execution
- **Digital Marketing**
  - Search engine optimization (SEO)
  - Pay-per-click advertising (PPC)
  - Social media marketing
  - Email marketing campaigns

- **Traditional Marketing**
  - Print advertising materials
  - Direct mail campaigns
  - Event marketing support
  - Public relations activities

### 2.4 Analytics & Reporting
- Campaign performance tracking
- ROI analysis and reporting
- A/B testing and optimization
- Monthly performance reports

## 3. Timeline

### Phase 1: Strategy & Planning (2 weeks)
- Market research and analysis
- Strategy development
- Campaign planning

### Phase 2: Creative Development (3 weeks)
- Brand asset creation
- Content development
- Creative asset production

### Phase 3: Campaign Launch (1 week)
- Campaign setup and testing
- Launch coordination
- Initial monitoring

### Phase 4: Execution & Optimization (8 weeks)
- Ongoing campaign management
- Performance monitoring
- Optimization and adjustments

## 4. Deliverables
- Campaign Strategy Document
- Creative Asset Library
- Content Calendar and Materials
- Campaign Setup and Configuration
- Weekly Performance Reports
- Final Campaign Analysis Report

## 5. Success Metrics
- Brand awareness increase: [Target %]
- Lead generation: [Target number]
- Conversion rate: [Target %]
- Return on ad spend (ROAS): [Target ratio]
- Customer acquisition cost (CAC): [Target amount]

## 6. Investment
- Strategy and planning: [Amount]
- Creative development: [Amount]
- Campaign execution: [Amount]
- Media and advertising budget: [Amount]
- Total investment: [Total amount]

## 7. Terms and Conditions
- Payment schedule: 50% upfront, 50% upon completion
- Campaign assets ownership rights
- Performance guarantee terms
- Scope change procedures`
      },
      {
        id: 'data-analytics',
        name: 'Data Analytics SOW',
        description: 'Template for data analytics and business intelligence projects',
        content: `# Data Analytics Statement of Work

## 1. Project Overview
This Statement of Work defines the data analytics services to transform raw data into actionable business insights.

### 1.1 Project Objectives
- Implement comprehensive data analytics solution
- Provide actionable business insights
- Enable data-driven decision making
- Establish ongoing analytics capabilities

## 2. Scope of Work

### 2.1 Data Assessment & Strategy
- **Current State Analysis**
  - Data source identification and assessment
  - Data quality evaluation
  - Infrastructure assessment
  - Stakeholder requirements gathering

- **Analytics Strategy Development**
  - Business intelligence roadmap
  - KPI and metrics framework
  - Data governance strategy
  - Technology recommendations

### 2.2 Data Infrastructure
- **Data Pipeline Development**
  - Data extraction and integration
  - Data transformation and cleansing
  - Data warehouse/lake implementation
  - Automated data processing workflows

- **Analytics Platform Setup**
  - Business intelligence tool configuration
  - Dashboard and reporting setup
  - User access and security implementation
  - Performance optimization

### 2.3 Analytics & Insights
- **Descriptive Analytics**
  - Historical data analysis
  - Trend identification and reporting
  - Performance benchmarking
  - Operational dashboards

- **Predictive Analytics**
  - Statistical modeling
  - Machine learning implementation
  - Forecasting and predictions
  - Risk assessment models

### 2.4 Training & Documentation
- User training programs
- Technical documentation
- Best practices guidelines
- Ongoing support procedures

## 3. Deliverables
- Data Assessment Report
- Analytics Strategy Document
- Data Pipeline Implementation
- Business Intelligence Dashboards
- Predictive Models and Algorithms
- Training Materials and Documentation
- Go-Live Support and Handover

## 4. Timeline
- **Phase 1: Assessment & Planning** (2 weeks)
- **Phase 2: Infrastructure Development** (4 weeks)
- **Phase 3: Analytics Implementation** (4 weeks)
- **Phase 4: Testing & Training** (2 weeks)

## 5. Success Criteria
- All data sources successfully integrated
- Dashboards provide real-time insights
- Predictive models achieve target accuracy
- Users trained and system adopted
- Performance meets specified requirements

## 6. Investment & Terms
- Professional services: [Amount]
- Technology licensing: [Amount]
- Training and support: [Amount]
- Payment terms: 30% upfront, 40% at Phase 2 completion, 30% at go-live`
      }
    ];
  }
}

export default S3TemplateService;
