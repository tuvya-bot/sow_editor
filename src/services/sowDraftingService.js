import BedrockService from './bedrockService';

export class SOWDraftingService extends BedrockService {
  constructor() {
    super();
    this.sowTemplateKnowledge = this.loadSOWTemplateKnowledge();
  }

  loadSOWTemplateKnowledge() {
    return {
      mapTemplate: {
        sections: [
          'Executive Summary',
          'Project Scope and Objectives',
          'Deliverables and Milestones',
          'Timeline and Phases',
          'Assumptions and Dependencies',
          'Success Criteria and KPIs',
          'Roles and Responsibilities',
          'Risk Management',
          'Communication Plan',
          'Change Management',
          'Cost Structure',
          'Terms and Conditions'
        ],
        bestPractices: [
          'Follow AWS Well-Architected Framework principles',
          'Include security and compliance considerations',
          'Define clear success metrics and KPIs',
          'Establish proper governance and communication',
          'Plan for change management and training',
          'Consider cost optimization strategies',
          'Include disaster recovery and business continuity',
          'Define clear roles and responsibilities'
        ]
      },
      commonServices: {
        compute: ['EC2', 'ECS', 'EKS', 'Lambda', 'Fargate'],
        storage: ['S3', 'EBS', 'EFS', 'FSx'],
        database: ['RDS', 'DynamoDB', 'Aurora', 'Redshift'],
        networking: ['VPC', 'CloudFront', 'Route 53', 'Direct Connect'],
        security: ['IAM', 'KMS', 'Secrets Manager', 'WAF', 'Shield'],
        monitoring: ['CloudWatch', 'X-Ray', 'Config', 'CloudTrail'],
        migration: ['DMS', 'SMS', 'DataSync', 'Snow Family']
      }
    };
  }

  async analyzeProblemStatement(problemStatement) {
    const prompt = `
As an AWS Solutions Architect and SOW expert, analyze this problem statement and provide structured guidance:

Problem Statement: "${problemStatement}"

Please provide:

1. **Project Classification**: Identify the primary project type (Migration, Modernization, New Development, Data Analytics, etc.)

2. **Key AWS Services**: Suggest 5-7 most relevant AWS services based on the problem

3. **Critical Information Needed**: List 4-5 specific questions to gather essential client information for SOW creation

4. **Estimated Complexity**: Assess project complexity (Simple/Medium/Complex) and reasoning

5. **Recommended Approach**: Suggest the best methodology (Lift-and-shift, Re-architect, Hybrid, etc.)

Format your response as a conversational analysis that acknowledges the client's needs while gathering essential information for SOW creation.

Keep it professional but approachable, and focus on understanding their specific requirements, timeline, budget considerations, and technical constraints.
`;

    try {
      const response = await this.sendMessage(prompt, {
        context: 'problem_analysis',
        stage: 'initial_assessment'
      });
      
      return this.parseAnalysisResponse(response);
    } catch (error) {
      console.error('Error analyzing problem statement:', error);
      return this.getFallbackAnalysis(problemStatement);
    }
  }

  async generateComprehensiveSOW(problemStatement, clientInfo, analysisData = {}) {
    const prompt = `
Create a comprehensive, professional Statement of Work (SOW) following AWS best practices and the MAP (Migration Acceleration Program) methodology.

**Project Information:**
- Problem Statement: ${problemStatement}
- Client Information: ${JSON.stringify(clientInfo, null, 2)}
- Analysis Data: ${JSON.stringify(analysisData, null, 2)}

**Requirements:**
Generate a complete SOW with the following structure, using professional language and specific AWS expertise:

# Statement of Work Agreement

## 1. Executive Summary
- Brief project overview (2-3 paragraphs)
- Key objectives and expected outcomes
- High-level timeline and investment

## 2. Project Scope and Objectives
### 2.1 In Scope
- Detailed list of what's included
- Specific AWS services and components
- Deliverables and activities

### 2.2 Out of Scope
- Clear exclusions to manage expectations
- Future phase considerations

### 2.3 Success Criteria
- Measurable KPIs and metrics
- Technical performance targets
- Business outcome goals

## 3. Deliverables and Milestones
### Phase 1: Assessment and Planning
- Current state assessment
- Architecture design
- Migration/implementation strategy
- Risk assessment and mitigation plan

### Phase 2: Implementation
- Infrastructure setup
- Application migration/development
- Security implementation
- Testing and validation

### Phase 3: Optimization and Handover
- Performance optimization
- Documentation and training
- Go-live support
- Knowledge transfer

## 4. Timeline and Project Phases
- Detailed timeline with milestones
- Dependencies and critical path
- Resource allocation by phase

## 5. Assumptions and Dependencies
- Technical assumptions
- Client responsibilities
- External dependencies
- Risk factors

## 6. Roles and Responsibilities
### AWS Team Responsibilities
- Technical leadership and architecture
- Implementation and configuration
- Testing and validation
- Documentation and training

### Client Team Responsibilities
- Business requirements and decisions
- Access and permissions
- Testing and acceptance
- Change management

## 7. Technical Architecture
- High-level architecture overview
- Key AWS services and their purpose
- Security and compliance framework
- Integration points and data flow

## 8. Risk Management
- Identified risks and impact assessment
- Mitigation strategies
- Contingency planning
- Communication protocols

## 9. Communication and Governance
- Meeting cadence and structure
- Reporting and status updates
- Escalation procedures
- Change request process

## 10. Investment and Commercial Terms
- Professional services investment
- AWS infrastructure costs (estimates)
- Payment terms and milestones
- Additional services and support

**Guidelines:**
- Use specific AWS service names and technical terminology
- Include realistic timelines based on project complexity
- Provide actionable deliverables and clear acceptance criteria
- Follow AWS Well-Architected Framework principles
- Include security, compliance, and cost optimization considerations
- Make it comprehensive but readable
- Use professional SOW language and structure
- Include specific technical details relevant to the problem statement

Generate a complete, production-ready SOW that could be used immediately with a client.
`;

    try {
      const response = await this.sendMessage(prompt, {
        context: 'sow_generation',
        stage: 'comprehensive_generation',
        problemStatement,
        clientInfo,
        analysisData
      });
      
      return this.formatSOWResponse(response);
    } catch (error) {
      console.error('Error generating comprehensive SOW:', error);
      return this.getFallbackSOW(problemStatement, clientInfo);
    }
  }

  async refineSOWSection(sowContent, sectionName, refinementRequest) {
    const prompt = `
You are an expert AWS Solutions Architect reviewing and refining a Statement of Work.

**Current SOW Content:**
${sowContent}

**Section to Refine:** ${sectionName}

**Refinement Request:** ${refinementRequest}

Please provide an improved version of the specified section that:
1. Addresses the specific refinement request
2. Maintains consistency with the rest of the SOW
3. Follows AWS best practices and professional SOW standards
4. Includes specific, actionable content
5. Uses appropriate technical terminology

Provide only the refined section content, properly formatted in markdown.
`;

    try {
      const response = await this.sendMessage(prompt, {
        context: 'sow_refinement',
        stage: 'section_improvement',
        sectionName,
        refinementRequest
      });
      
      return response.content || response;
    } catch (error) {
      console.error('Error refining SOW section:', error);
      throw new Error('Unable to refine SOW section. Please try again.');
    }
  }

  parseAnalysisResponse(response) {
    const content = response.content || response;
    
    // Extract structured information from the response
    const analysis = {
      projectType: this.extractProjectType(content),
      suggestedServices: this.extractAWSServices(content),
      questionsToAsk: this.extractQuestions(content),
      complexity: this.extractComplexity(content),
      approach: this.extractApproach(content),
      fullResponse: content
    };
    
    return analysis;
  }

  extractProjectType(content) {
    const typeMatch = content.match(/Project Classification[:\s]*([^\n]+)/i);
    return typeMatch ? typeMatch[1].trim() : 'General AWS Project';
  }

  extractAWSServices(content) {
    const servicesSection = content.match(/Key AWS Services[:\s]*([^]*?)(?=\n\n|\n[0-9]\.|\n\*\*|$)/i);
    if (servicesSection) {
      const services = servicesSection[1].match(/\b(EC2|S3|RDS|Lambda|VPC|CloudFront|Route 53|ECS|EKS|DynamoDB|Aurora|Redshift|CloudWatch|IAM|KMS|WAF|Shield|DMS|SMS|DataSync|EBS|EFS|FSx|Fargate|Secrets Manager|X-Ray|Config|CloudTrail|Direct Connect|Snow Family)\b/gi);
      return services ? [...new Set(services)] : [];
    }
    return [];
  }

  extractQuestions(content) {
    const questionsSection = content.match(/Critical Information Needed[:\s]*([^]*?)(?=\n\n|\n[0-9]\.|\n\*\*|$)/i);
    if (questionsSection) {
      const questions = questionsSection[1].split(/\n/).filter(line => 
        line.trim() && (line.includes('?') || line.match(/^\s*[-•*]\s*/))
      );
      return questions.map(q => q.replace(/^\s*[-•*]\s*/, '').trim());
    }
    return [];
  }

  extractComplexity(content) {
    const complexityMatch = content.match(/Estimated Complexity[:\s]*([^\n]+)/i);
    return complexityMatch ? complexityMatch[1].trim() : 'Medium';
  }

  extractApproach(content) {
    const approachMatch = content.match(/Recommended Approach[:\s]*([^\n]+)/i);
    return approachMatch ? approachMatch[1].trim() : 'Phased Implementation';
  }

  formatSOWResponse(response) {
    const content = response.content || response;
    
    // Clean up the response and ensure proper formatting
    let formattedSOW = content
      .replace(/^\s*```\s*markdown\s*/i, '')
      .replace(/\s*```\s*$/, '')
      .trim();
    
    // Ensure proper heading structure
    formattedSOW = formattedSOW.replace(/^#+\s*/gm, (match) => {
      const level = match.trim().length;
      return '#'.repeat(Math.min(level, 6)) + ' ';
    });
    
    return formattedSOW;
  }

  getFallbackAnalysis(problemStatement) {
    return {
      projectType: 'AWS Cloud Project',
      suggestedServices: ['EC2', 'S3', 'VPC', 'IAM', 'CloudWatch'],
      questionsToAsk: [
        'What is your current infrastructure setup?',
        'What is your preferred timeline for this project?',
        'Do you have any specific compliance requirements?',
        'What is your approximate budget range?',
        'Do you have existing AWS experience in your team?'
      ],
      complexity: 'Medium',
      approach: 'Phased Implementation',
      fullResponse: `I understand you're looking to work with AWS for your project. To create the best SOW for your needs, I'd like to gather some additional information about your specific requirements, timeline, and technical constraints.`
    };
  }

  getFallbackSOW(problemStatement, clientInfo) {
    return `# Statement of Work Agreement

## Executive Summary
This Statement of Work outlines the professional services engagement to address the client's cloud infrastructure needs: ${problemStatement}

The project will follow AWS best practices and the Well-Architected Framework to ensure a secure, scalable, and cost-effective solution.

## Project Scope and Objectives

### In Scope
- Current state assessment and analysis
- AWS architecture design and documentation
- Implementation planning and strategy
- Security and compliance framework
- Performance optimization recommendations

### Out of Scope
- Ongoing managed services (separate engagement)
- Third-party software licensing
- Hardware procurement

### Success Criteria
- Successful deployment of AWS infrastructure
- Achievement of performance and security benchmarks
- Knowledge transfer and documentation completion
- Client team enablement and training

## Deliverables and Milestones

### Phase 1: Assessment and Planning (2-3 weeks)
- Current state assessment report
- Target architecture design
- Migration/implementation strategy
- Risk assessment and mitigation plan

### Phase 2: Implementation (4-6 weeks)
- AWS infrastructure setup
- Security implementation
- Application deployment/migration
- Testing and validation

### Phase 3: Optimization and Handover (1-2 weeks)
- Performance optimization
- Documentation and runbooks
- Team training and knowledge transfer
- Go-live support

## Timeline
- **Total Duration**: 8-12 weeks
- **Phase 1**: Weeks 1-3
- **Phase 2**: Weeks 4-9
- **Phase 3**: Weeks 10-12

## Assumptions and Dependencies
- Client will provide timely access to existing systems
- Required AWS accounts and permissions will be available
- Client team will be available for training and knowledge transfer
- No major scope changes during implementation

## Roles and Responsibilities

### AWS Team
- Technical architecture and design
- AWS infrastructure implementation
- Security configuration and testing
- Documentation and training delivery

### Client Team
- Business requirements and decisions
- System access and permissions
- User acceptance testing
- Change management coordination

## Technical Architecture
The solution will leverage core AWS services including:
- **Compute**: EC2, Lambda for scalable processing
- **Storage**: S3, EBS for data storage needs
- **Networking**: VPC, CloudFront for secure connectivity
- **Security**: IAM, KMS, WAF for comprehensive protection
- **Monitoring**: CloudWatch, CloudTrail for operational visibility

## Risk Management
- **Technical Risks**: Mitigated through proven AWS patterns and best practices
- **Timeline Risks**: Managed through phased approach and regular checkpoints
- **Integration Risks**: Addressed through thorough testing and validation

## Next Steps
1. SOW approval and contract execution
2. Project kickoff and team introductions
3. Begin Phase 1 assessment activities
4. Establish regular communication cadence`;
  }
}

export default SOWDraftingService;
