Statement of Work Agreement Date of Agreement DDdd MMM YYYY Date of Commencement DDdd MMM YYYY Project Duration X Weeks from the Date of Commencement

### Table 1 (Page 1)

| Date of Agreement | DDdd MMM YYYY |
| --- | --- |
| Date of Commencement | DDdd MMM YYYY |
| Project Duration | X Weeks from the Date of Commencement |


---

Revision History Version Date Description Author Reviewer v0.1 DD-MMM-YYYY Initial Draft ● Aligned ● Senior SA Engineer ● Project ● PreSales Manager Team Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 2

### Table 1 (Page 2)

| Version | Date | Description | Author | Reviewer |
| --- | --- | --- | --- | --- |
| v0.1 | DD-MMM-YYYY | Initial Draft | ● Aligned
Engineer
● PreSales
Team | ● Senior SA
● Project
Manager |


### Table 2 (Page 2)

| ● Senior SA |
| --- |
| ● Project |


### Table 3 (Page 2)

|  | Engineer |
| --- | --- |
| ● PreSales |  |


---

Table of Content 1. Project Overview 4 1.1. Executive Summary 4 1.2. About <<Client Name>> 4 1.4. Purpose & Objectives 4 2. Project Approach 4 2.1. Migration Strategy 4 2.2. AWS Account Strategy 5 2.3. Networking Strategy 7 2.4. Security Strategy 9 3. Project Requirements 9 4. Project Success Criteria 16 5. Pre-Requisites 17 6. Dependencies 18 7. Assumptions 18 8. Service Deliverables 19 8.1. Service Delivery Location 19 8.2. Implementation Methodology 19 9. Scope of Work 19 9.1. Environment Qualification 19 9.2. Activities that are in scope 19 9.3. Activities that are out of scope 19 9.4. Project Schedule (Weekwise) 20 10. Risks and Mitigation 21 11. Team Contacts 21 11.1. Company Team 21 11.2. Client Team 22 12. RACI Matrix 22 13. Responsibilities 25 13.1. Responsibilities of the Company 25 13.2. Responsibilities of Client 25 14. Change Management 25 15. Standard Business Needs 25 15.1. NDA 25 15.2. Force Majeure 26 15.3. No, Hire 26 15.4. Working Hours 26 15.5. Holidays 26 16. Commercials 26 16.1. Professional Fee 26 16.2. Payment Terms 26 17. Existing Bill of Material (BOM) 26 18. AWS Cost Link 26 19. Architecture Diagram 26 Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 3

---

1. Project Overview 1.1. Executive Summary This Statement of Work (SOW) details the migration of <<Client Name>>'s infrastructure from <<existing platform name>> to Amazon Web Services (AWS), aiming to enhance scalability, efficiency, and cost-effectiveness. The migration will be executed with a focus on minimal disruption, data integrity, and adherence to security standards as prescribed by AWS. By using AWS's advanced cloud infrastructure, <<Client Name>> will achieve greater agility and future-proofing of its IT environment, ensuring alignment with business goals within the set timeline and budget. 1.2. About <<Client Name>> <<Client Name>>, a company incorporated under the Companies Act, 1956, has its registered office at the address <<Client Address>> <<Client Name>> operates in the <<Industry/Sector>> sector, providing <<Brief description of products/services>>. The company specializes in <<Key focus areas>>, offering solutions that cater to <<Target audience/market>> (hereinafter referred to as “Client”) 1.3. About Comprinno Comprinno Technologies Pvt. Ltd. is a company registered in India and has its corporate office at #77, Ground Floor, 4th Cross, Reliable Tranquil, Harlur, Bangalore KA 560102, India. Comprinno is a team of cloud orchestration and management experts. They specialize in cloud setup for highly regulated and fast-growing enterprises. Comprinno has a deep understanding of challenges faced by high-growth companies and has the necessary expertise to design & devolve solutions for such challenges. (hereinafter referred to as “Company”) 1.4. Purpose & Objectives This agreement articulates the project requirements for the migration of application/software workloads from <<existing platform name>> to AWS to support the business objectives of resilience, cost-effectiveness, and security as described by the Client representative (point of contact) and services offered by the Company, commercials, business terms & conditions, and other relevant terms as per the suitability. 1. 2. Project Approach 2.1. Migration Strategy The migration strategy for this project will adopt a Rehosting approach, where existing workloads and applications from existing infrastructure will be moved to AWS with minimal or no modifications to the application architecture. [For Database Migration select one of the below strategies] 2.1.1. For data migration, AWS Database Migration Service (DMS) will be used to securely and efficiently migrate databases from existing infrastructure to AWS with minimal downtime. 2.1.2. For data migration, a backup and restore mechanism will be used to securely and efficiently migrate the database from existing infrastructure to Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 4

### Table 1 (Page 4)

| <<Client Name>> | operates in the |  |  | <<Industry/Sector>> | sector, providing |  | <<Brief |
| --- | --- | --- | --- | --- | --- | --- | --- |
| description of products/services>> |  |  | . The company specializes in |  |  | <<Key focus areas>>, |  |
| offering solutions that cater to |  | <<Target audience/market>> |  |  |  |  |  |


### Table 2 (Page 4)

|  | resilience, cost-effectiveness, and security |  |
| --- | --- | --- |


---

AWS with minimal downtime. During the downtime, the application will be stopped and the Client will take a backup of the operational database using the CLI command. The company will restore the data in the target database and the application will then be restarted. [For migration of file systems of object storage select one of the below strategies] 2.1.3. Additionally, AWS DataSync will be employed to automate and accelerate the transfer of large datasets, such as file systems or object storage, from existing environments to AWS storage services like S3 or EFS, optimizing data transfer speeds and reducing operational overhead. 2.1.4. To transfer large datasets, such as file systems or object storage, from existing environments to AWS storage services like S3 or EFS, a cross-region replica will be created. 2.2. AWS Account Strategy The client has production and non-production environments which will be migrated to AWS. To create better governance and a centralized way of managing the cost and access to the various environments, the following AWS account strategy will be implemented: 2.2.1. Management Account Management Account is created for the landing zone and has the following services enabled: 2.2.1.1. AWS Organization will be enabled. Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 5

---

2.2.1.2. This account will act as a centralized billing account for all the child accounts. 2.2.1.3. AWS IAM Identity Centre (SSO) will be enabled on this account to manage access. 2.2.1.3.1. Enable multi-factor authentication 2.2.1.3.2. Create user groups 2.2.1.3.3. Create Permission set with the least access privilege policy for individual groups 2.2.1.3.4. Create Users 2.2.1.4. AWS Control Tower will be enabled and child accounts for production, development, staging, security, and audit will be created through the AWS Account factory. 2.2.1.5. All the Organization units will be registered with the AWS Control Tower. 2.2.1.6. Security guard rails will be enforced through the Control Tower. 2.2.1.7. AWS Config 2.2.1.8. Deploy AWS Config rules 2.2.1.9. Monitor resource configurations 2.2.1.9.1. A budget will be created on the management account for monitoring costs. 2.2.1.9.2. CloudTrail will be enabled on the management account for all child accounts at the org level and logs will be shipped to the S3 bucket in the audit account. 2.2.2. Production OU This organization unit will contain all the production environment applications and enforce restrictions at the account level using service control policies. 2.2.3. Development OU This organization unit will contain all the development environment applications and enforce restrictions at the account level using service control policies. 2.2.4. Staging OU This organization unit will contain all the staging environment applications and enforce restrictions at the account level using service control policies. 2.2.5. Security OU This organization unit will contain an AWS security account for centralized security event monitoring and an AWS audit account for hosting an S3 bucket for storing Cloudtrail logs from the management account. This account has very restrictive access and is not accessible to everyone. 2.3. Networking Strategy 2.3.1. VPC Design VPC is created for each environment with a decided size. The VPC CIDR will be unique across all the environments and no overlapping VPC with the same or overlapping CIDR will be created across different environments. Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 6

---

2.3.2. Production VPC CIDR Design Sr. Component CIDR Comment No. 1 VPC 2 Public subnet 1 3 Public subnet 2 4 Public subnet 3 5 Application subnet 1 6 Application subnet 2 7 Application subnet 3 8 DB subnet 1 9 DB subnet 2 10 DB subnet 3 2.3.2.1. Subnet Distribution 2.3.2.2. 3 public subnets 2.3.2.3. 6 private subnets (3 app subnets + 3 DB subnets) 2.3.2.4. Only app subnets associated with the NAT gateway 2.3.2.5. Service Endpoints in VPC 2.3.2.6. Gateway endpoint for S3 2.3.2.7. Interface endpoint for other services like SNS, CloudWatch logs 2.3.3. Development VPC CIDR Design Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 7

### Table 1 (Page 7)

| Sr.
No. | Component |  | CIDR | Comment |
| --- | --- | --- | --- | --- |
| 1 | VPC |  |  |  |
| 2 | Public subnet 1 |  |  |  |
| 3 | Public subnet 2 |  |  |  |
| 4 | Public subnet 3 |  |  |  |
| 5 | Application subnet
1 |  |  |  |
| 6 | Application subnet
2 |  |  |  |
| 7 | Application subnet
3 |  |  |  |
| 8 | DB subnet 1 |  |  |  |
| 9 | DB subnet 2 |  |  |  |
| 10 | DB subnet 3 |  |  |  |


---

Sr. No. Component CIDR Comment 1 VPC 2 Public subnet 1 3 Public subnet 2 4 Public subnet 3 5 Application subnet 1 6 Application subnet 2 7 Application subnet 3 8 DB subnet 1 9 DB subnet 2 10 DB subnet 3 2.3.3.1. Subnet Distribution 2.3.3.1.1. 3 public subnets 2.3.3.1.2. 6 private subnets (3 app subnets + 3 DB subnets) 2.3.3.1.3. Only app subnets associated with NAT gateway 2.3.3.2. Service Endpoints in VPC 2.3.3.2.1. Gateway endpoint for S3 2.3.3.2.2. Interface endpoint for other services like SNS, CloudWatch logs 2.3.4. Staging VPC CIDR Design Sr. No. Component CIDR Comment 1 VPC 2 Public subnet 1 3 Public subnet 2 4 Public subnet 3 5 Application subnet 1 6 Application subnet 2 7 Application subnet 3 8 DB subnet 1 9 DB subnet 2 10 DB subnet 3 2.3.4.1. Subnet Distribution 2.3.4.1.1. 3 public subnets 2.3.4.1.2. 6 private subnets (3 app subnets + 3 DB subnets) 2.3.4.1.3. Only app subnets associated with the NAT gateway 2.3.4.2. Service Endpoints in VPC Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 8

### Table 1 (Page 8)

| Sr. No. | Component | CIDR | Comment |
| --- | --- | --- | --- |
| 1 | VPC |  |  |
| 2 | Public subnet 1 |  |  |
| 3 | Public subnet 2 |  |  |
| 4 | Public subnet 3 |  |  |
| 5 | Application subnet 1 |  |  |
| 6 | Application subnet 2 |  |  |
| 7 | Application subnet 3 |  |  |
| 8 | DB subnet 1 |  |  |
| 9 | DB subnet 2 |  |  |
| 10 | DB subnet 3 |  |  |


### Table 2 (Page 8)

| Sr. No. | Component | CIDR | Comment |
| --- | --- | --- | --- |
| 1 | VPC |  |  |
| 2 | Public subnet 1 |  |  |
| 3 | Public subnet 2 |  |  |
| 4 | Public subnet 3 |  |  |
| 5 | Application subnet 1 |  |  |
| 6 | Application subnet 2 |  |  |
| 7 | Application subnet 3 |  |  |
| 8 | DB subnet 1 |  |  |
| 9 | DB subnet 2 |  |  |
| 10 | DB subnet 3 |  |  |


---

2.3.4.2.1. Gateway endpoint for S3 2.3.4.2.2. Interface endpoint for other services like SNS, CloudWatch logs 2.3.5. Security Group Design Security groups will control access to the resources within VPC. 2.4. Security Strategy 2.4.1. Identity and Access Management 2.4.1.1. Access to all AWS accounts through the IAM Identity Center 2.4.1.2. MFA enabled 2.4.1.3. Password policy enforced 2.4.1.4. All AWS resource access through IAM Roles 2.4.2. Guard Rails 2.4.2.1. Restrict root access using SCP. 2.4.2.2. Create SCP to restrict the region 2.4.2.3. Create SCP to enforce tagging 2.4.3. Encryption 2.4.3.1. Create SSL certificate in certificate manager to be used on load balancers for encryption in transit 2.4.3.2. Create Customer Managed keys in AWS KMS to be used for encryption at rest for EBS volumes, RDS, S3 buckets & ElastiCache 2.4.4. Detective Controls Below detective controls will be implemented in the infrastructure. 2.4.4.1.1. AWS Security Hub 2.4.4.1.2. Amazon GuardDuty 2.4.4.1.3. Amazon Inspector 2.4.4.1.4. IAM Access Analyzer 2.4.4.1.5. Amazon Macie 2.4.4.1.6. AWS Firewall Manager 3. Project Requirements This section articulates the technical requirements of the client as discussed in the pre-sales. 1. Understanding Client requirements and creating initial Low-Level and High-Level Diagrams. 2. Management and Governance 2.1. Create a landing zone as described in section xx 2.2. Onboard the AWS Management account on Tevico 3. Creation of Networking & Content Delivery Resources 3.1. VPC 3.1.1. Create VPC 3.1.2. Attach Internet Gateway to VPC 3.1.3. Create 3 Public Subnets 3.1.4. Create 3 Private Subnets 3.1.5. Create EIP for NAT Gateway 3.1.6. Create NAT Gateway 3.1.7. Create a Route table for Public subnets 3.1.8. Create a Route table for Private Subnets 3.1.9. Associate Internet Gateway with public route table 3.1.10. Associate NAT Gateway with Private route table 3.2. Create API Gateway 3.2.1. Create Resource 3.2.2. Create Methods 3.2.3. Create integration 3.2.4. Create VPC Link 3.2.5. Create Relevant IAM roles 3.3. AWS CloudFront Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 9

### Table 1 (Page 9)

| This section articulates the technical requirements of the client as discussed in the |
| --- |
| pre-sales. |


### Table 2 (Page 9)

| 1. | Understanding Client requirements and creating initial Low-Level and High-Level |  |  |  |  |  |  |  |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  | Diagrams. |  |  |  |  |  |  |
| 2. | Management and Governance |  |  |  |  |  |  |  |
|  |  |  | Creat |  | e a landing zone as described in section |  | xx |  |
|  |  |  | Onboard the AWS Management account on Tevico |  |  |  |  |  |


### Table 3 (Page 9)

| 3.1. | VPC |  |  |  |  |  |  |  |  |  |  |  |  |  |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  | 3.1.1. | Create VPC |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 3.1.2. | Attach Internet Gateway to VPC |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 3.1.3. | Create 3 | Public Subnets |  |  |  |  |  |  |  |  |  |  |
|  |  | 3.1.4. | Create 3 | Private Subnets |  |  |  |  |  |  |  |  |  |  |
|  |  | 3.1.5. | Create EIP for NAT Gateway |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 3.1.6. | Create NAT Gateway |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 3.1.7. | Create a Route table for Public subnets |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 3.1.8. | Create a Route table for Private Subnets |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 3.1.9. | Associate Internet Gateway with public route table |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 3.1.10. | Associate NAT Gateway with Private route table |  |  |  |  |  |  |  |  |  |  |  |


### Table 4 (Page 9)

| 3.2.1. Create Resourc |  |  |
| --- | --- | --- |
| 3.2.2. Create Methods |  |  |
| 3.2.3. Create integration |  |  |
| 3.2.4. Create VPC Link |  |  |
| 3.2.5. | Create Relevant IAM roles |  |


---

3.3.1. Create S3 Origins 3.3.2. Create CloudFront distributions 3.3.3. Create relevant S3 buckets 3.3.4. Configure Caching mechanism 3.3.5. Create Relevant IAM roles 3.4. AWS Route53 3.4.1. Create a zone (private/ public) 3.4.2. Create record sets 3.4.3. Migrate DNS to AWS Route53 4. Creation of Compute Resources 4.1. [Migration to EC2] 4.1.1. Create security groups for instance 4.1.2. Launch and configure EC2 instances. 4.1.3. Configure the EC2 instances with application packages 4.2. Launch Template and ASG: 4.2.1. Create Launch Template 4.2.2. Create Autoscaling Scaling Group 4.2.3. Create Scaling Policy 4.2.4. Create a load balancer for exposing the application 4.2.5. Integrating SSL certificate with the load balancer 4.2.6. Create load balancer routing rules 4.2.7. Create relevant security group rules for the load balancer 4.2.8. Create a target group with the health check 4.2.9. Associate the application with the target group 4.2.10. Create Listener and listener rules 4.3. [Migration to ECS on EC2] 4.3.1. Creation of ECS resources 4.3.1.1. Create a new ECS cluster configured to run EC2 instances 4.3.1.2. Configure capacity provider for the cluster (EC2) 4.3.1.3. Choose an instance type, AMI (Amazon ECS-optimized AMI), and configure networking for the EC2 instances (attach to a VPC and subnets) 4.3.1.4. Set desired capacity, min/max number of instances, and instance role (ECSInstanceRole) 4.3.1.5. Create ECR repositories 4.3.1.6. Create CloudwatchLog group 4.3.1.7. Create Task Definitions IAM role 4.3.1.8. Create Task Definition 4.3.1.9. Creation of security groups for the services. 4.3.1.10. Create ECS Services 4.3.1.11. Create scaling policies on CPU & memory 4.4. [Migration to ECS on Fargate] 4.4.1. Creation of ECS resources 4.4.1.1. Creation of Fargate cluster 4.4.1.2. Configure capacity provider for the cluster (Fargate) 4.4.1.3. Creation of ECR repositories. 4.4.1.4. Create CloudwatchLog group 4.4.1.5. Create Task Definitions IAM role 4.4.1.6. Create Task Definition 4.4.1.7. Creation of security groups. 4.4.1.8. Create ECS Services 4.4.1.9. Configure a load balancer with the ECS service 4.4.1.10. Enable Service Discovery in services 4.4.1.11. Create scaling policies on CPU, memory, and number of requests on target 4.5. [Migration to EKS] 4.5.1. Create AWS EKS cluster 4.5.2. Create IAM Policies for EKS-related roles 4.5.3. Create IAM Roles for the EKS cluster 4.5.4. Create security groups. 4.5.5. Enable Audit logs 4.5.6. Create a custom launch template with AMI for node groups 4.5.7. Create Auto Scaling Group for Nodes Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 10

### Table 1 (Page 10)

|  |  |  |  | 3.3.1. Create S3 Origins |  |  |  |  |  |  |  |  |  |  |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  | 3.3.2. Create CloudFront distributions |  |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 3.3.3. | Create relevant S3 bucket |  |  |  |  |  | s |  |  |  |
|  |  |  |  | 3.3.4. | Configure Caching mechanism |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 3.3.5. | Create Relevant IAM roles |  |  |  |  |  |  |  |  |  |
|  |  | 3.4. | AWS Route53 |  |  |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 3.4.1. | Create a zone (private/ public) |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 3.4.2. | Create record sets |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 3.4.3. | Migrate DNS to AWS Route53 |  |  |  |  |  |  |  |  |  |
| 4. | Creation of Compute Resources |  |  |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 4.1. | [Migration to EC2] |  |  |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  | Create security groups for instance |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  | Launch and configure EC2 instances. |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 4.1.3. | Configure the EC2 instances with application packages |  |  |  |  |  |  |  |  |  |
|  |  | 4.2. | Launch Template and ASG: |  |  |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  | Create Launch Template |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  | Create Autoscaling Scaling Group |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  | Create Scaling Policy |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  | Create a load balancer for exposing the application |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  | Integrating SSL certificate with the load balancer |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  | Create load balancer routing rules |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  | Create relevant security group rules for the load balancer |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  | Create a target group with the health check |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  | Associate the application with the target group |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  | Create Listener and listener rules |  |  |  |  |  |  |  |  |  |


### Table 2 (Page 10)

| 4.3.1.1. Create a new ECS cluster configured to run EC2 instances |  |
| --- | --- |
| 4.3.1.2. Configure capacity provider for the cluster (EC2) |  |
| 4.3.1.3. Choose an instance type, AMI (Amazon ECS-optimized AMI), |  |
|  | and configure networking for the EC2 instances (attach to a |
|  | VPC and subnets) |


### Table 3 (Page 10)

| 4.3.1.5. Create ECR repositories |
| --- |
| 4.3.1.6. Create CloudwatchLog group |
| 4.3.1.7. Create Task Definitions IAM role |
| 4.3.1.8. Create Task Definition |
| 4.3.1.9. Creation of security groups for the services. |
| 4.3.1.10. Create ECS Services |
| 4.3.1.11. Create scaling policies on CPU & memory |


### Table 4 (Page 10)

| 4.4.1.2. Configure capacity provider for the cluster (Fargate) |
| --- |
| 4.4.1.3. Creation of ECR repositories |
| 4.4.1.4. Create CloudwatchLog group |
| 4.4.1.5. Create Task Definitions IAM role |
| 4.4.1.6. Create Task Definition |
| 4.4.1.7. Creation of security groups. |
| 4.4.1.8. Create ECS Services |
| 4.4.1.9. Configure a load balancer with the ECS service |
| .4.1.10. Enable Service Discovery in services |
| 4.4.1.11. Create scaling policies on CPU, memory, and number of |


### Table 5 (Page 10)

| 4.5.1. Create AWS EKS cluster |
| --- |
| 4.5.2. Create IAM Policies for EKS-related roles |
| 4.5.3. Create IAM Roles for the EKS cluster |
| 4.5.4. Create security groups. |
| 4.5.5. Enable Audit logs |
| 4.5.6. Create a custom launch template with AMI for node groups |
| 4.5.7. Create Auto Scaling Group for Node |


---

4.5.8. Create Node groups (Support for On-demand and Spot instances) 4.5.9. Configure access to the AWS EKS Cluster 4.5.10. EKS Service Infrastructure 4.5.10.1. Cluster Autoscaler with IRSA 4.5.10.2. AWS Load Balancer Controller with IRSA 4.5.10.3. EBS CSI Controller 4.5.10.4. EFS CSI Controller 4.5.10.5. Metrics Server 4.6. [Creating Lambda] 4.6.1. Lambda Setup 4.6.1.1. Create Lambda functions 4.6.1.2. Package and deploy functions 4.6.1.3. Configure network configurations 4.6.1.4. Configure security groups with relevant rules 4.6.1.5. Create IAM roles 4.6.1.6. Configure triggers 4.7. AWS Elastic Beanstalk 4.7.1. Create an application with relevant parameters 4.7.2. Configure Platform parameters 4.7.3. Create relevant roles and policies 4.7.4. Configure relevant instance profiles 4.7.5. Configure web server settings 4.7.6. Enable relevant monitoring parameters 4.8. AWS Batch 4.8.1. Define compute environments 4.8.2. Create job queues 4.8.3. Set up job definitions 4.8.4. Dynamically provision resources 5. Creation of Database resources 5.1. AWS RDS Setup 5.1.1. Create a Parameter group for PostgreSQL/MySQL 5.1.2. Create Subnet Group 5.1.3. Create a security group 5.1.4. Create RDS instance 5.1.5. Configure network configurations 5.1.6. Setup relevant monitoring 5.1.7. Test the connectivity 5.2. Elasticache Setup 5.2.1. Create Amazon Elasticache cluster 5.2.2. Configure Cache Cluster - Memcache/ Redis 5.2.3. Provision relevant Node Types 5.2.4. Configure Replication configurations 5.2.5. Create Subnet Groups and Security Groups 5.2.6. Configuration Management 5.2.7. Create IAM roles 5.2.8. Create Parameter Groups 5.3. DynamoDB 5.3.1. Create tables with partition and sort keys 5.3.2. Define Global and Local Secondary Indexes 5.3.3. Enable Auto Scaling for capacity 5.3.4. Configure backup and restore 5.3.5. Set up DynamoDB Streams 5.4. Amazon Keyspaces 5.4.1. Create Keyspaces and tables with partition keys 5.4.2. Configure read/write capacity 5.4.3. Enable encryption at rest 6. Creation of Storage resources 6.1. Create S3 buckets 6.1.1. Create S3 buckets 6.1.2. Configure Bucket policies 6.1.3. Configure Encryption 6.2. Amazon Elastic File System (EFS) 6.2.1. Create an Amazon EFS file system Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 11

### Table 1 (Page 11)

| 4.5.8. Create Node groups (Support for On-demand and Spot instances) |
| --- |
| 4.5.9. Configure access to the AWS EKS Cluster |
| .5.10. EKS Service Infrastructure |


### Table 2 (Page 11)

| 4.5.10.1. Cluster Autoscaler with IRSA |
| --- |
| 4.5.10.2. AWS Load Balancer Controller with IRSA |
| 4.5.10.3. EBS CSI Controller |
| 4.5.10.4. EFS CSI Controller |
| 4.5.10.5. Metrics Server |


### Table 3 (Page 11)

| 4.8.1. Define compute environments |
| --- |
| 4.8.2. Create job queues |
| 4.8.3. Set up job definitions |
| 4.8.4. Dynamically provision resources |


### Table 4 (Page 11)

| 5.1. | AWS RDS Setup |  |  |  |  |  |  |  |  |  |  |  |  |  |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  | Create a Parameter group for |  |  |  |  |  | PostgreSQL/MySQL |  |  |  |  |  |
|  |  |  | Create Subnet Group |  |  |  |  |  |  |  |  |  |  |  |
|  |  |  | Create a security group |  |  |  |  |  |  |  |  |  |  |  |
|  |  |  | Create RDS instance |  |  |  |  |  |  |  |  |  |  |  |
|  |  |  | Configure network configurations |  |  |  |  |  |  |  |  |  |  |  |
|  |  |  | Setup relevant monitoring |  |  |  |  |  |  |  |  |  |  |  |
|  |  |  | Test the connectivity |  |  |  |  |  |  |  |  |  |  |  |
| 5.2. | Elasticache Setup |  |  |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 5.2.1. | Create Amazon Elasticache cluster |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 5.2.2. | Configure Cache Cluster - Memcache/ Redis |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 5.2.3. | Provision relevant Node Types |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 5.2.4. | Configure Replication configurations |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 5.2.5. | Create Subnet Groups and Security Groups |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 5.2.6. | Configuration Management |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 5.2.7. | Create IAM roles |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 5.2.8. | Create Parameter Group |  |  |  | s |  |  |  |  |  |  |  |


### Table 5 (Page 11)

| 5.3.1. Create tables with partition and sort keys |
| --- |
| 5.3.2. Define Global and Local Secondary Indexes |
| 5.3.3. Enable Auto Scaling for capacity |
| 5.3.4. Configure backup and restore |
| 5.3.5. Set up DynamoDB Streams |


### Table 6 (Page 11)

| 5.4.1. Create Keyspaces and tables with partition keys |
| --- |
| 5.4.2. Configure read/write capacity |
| 5.4.3. Enable encryption at rest |


### Table 7 (Page 11)

| 6. | Creation of Storage resources |  |
| --- | --- | --- |


### Table 8 (Page 11)

| 6.1.1. Create S3 buckets |
| --- |
| 6.1.2. Configure Bucket policies |
| 6.1.3. Configure Encryption |


---

6.2.2. Configure mount targets in each AZ 6.2.3. Mount EFS on EC2 instances and configure it as a shared file system for the application 6.3. AWS FSx 6.3.1. Create and configure the Windows AD server 6.3.2. Create and connect active directory connector 6.3.3. Mount Shared volume on ec2 instances 7. Resilience 7.1. AWS Backup 7.1.1. Create CMK for Backup vault 7.1.2. Update CMK policy for Backup default role 7.1.3. Create a backup vault with CMK 7.1.4. Create a backup job and assign RDS resources to it 7.1.5. Enable AWS backup service to back up critical databases and S3 buckets 7.2. AWS FIS 7.2.1. Designing fault injection simulation 7.2.1.1. Create an Experiment Template for EC2 7.2.1.2. Create an Experiment Template for RDS 7.2.1.3. Create Experiment Template for Network 7.2.1.4. Create an Experiment Template for Cloudwatch 7.2.1.5. Create an Experiment Template for EBS 7.2.1.6. Designing fault injection simulation 7.2.1.7. Execute all the above experiments 7.2.1.8. Create Report 7.3. Validation 7.3.1. Validate infrastructure and connectivity 7.3.2. Sanity testing of the application by the client team 7.4. AWS Resilience Hub 7.4.1. Create application 7.4.2. Schedule Assessment 7.4.3. Setup recommendation 7.4.4. Run Experiment 7.5. CodePipeline for Resilience Hub 7.5.1. Create AWS Step Function to run resilience assessment 7.5.2. Create CodeBuild Project 7.5.3. Create a stage within the code pipeline 7.6. AWS Auto Scaling 7.6.1. Configure Auto Scaling groups 7.6.2. Use CloudWatch metrics to adjust instance count 7.7. Service Quotas 7.7.1. Set up CloudWatch alerts for quotas 7.7.2. Request quota increases as needed 8. Security, Identity, & Compliance 8.1. Enable AWS Security Services 8.1.1. GuardDuty Configuration 8.1.1.1. Enable GuardDuty 8.1.1.2. Create a mechanism to send GuardDuty notifications to Slack 8.1.2. AWS Inspector configuration, report generation, and closure of the finding in collaboration with AWS SME 8.1.2.1. Install inspector agent using System Manager. 8.1.2.2. Run inspector scan. 8.1.2.3. Remediate inspector findings 8.1.3. AWS KMS 8.1.3.1. Create CMKs for Encryption 8.1.3.2. Create a custom policy 8.1.4. AWS Secrets Manager 8.1.4.1. Creating Secrets Manager secrets with an access policy and encryption 8.1.5. AWS Security Hub Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 12

### Table 1 (Page 12)

| 6.2.2. Configure mount targets in each AZ |
| --- |
| 6.2.3. Mount EFS on EC2 instances and configure it as a shared file system |


### Table 2 (Page 12)

|  |  |  |  |  |  |  | for the application |  |  |  |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  | 6.3. | AWS FSx |  |  |  |  |  |  |  |
|  |  |  |  | 6.3.1. |  | Create and configure the Windows AD server |  |  |  |  |
|  |  |  |  | 6.3.2. |  | Create and connect active directory connector |  |  |  |  |
|  |  |  |  | 6.3.3. |  | Mount Shared volume on ec2 instances |  |  |  |  |
| 7. | Resilience |  |  |  |  |  |  |  |  |  |


### Table 3 (Page 12)

| 7.1.1. Create CMK for Backup vault |
| --- |
| 7.1.2. Update CMK policy for Backup default role |
| 7.1.3. Create a backup vault with CMK |
| 7.1.4. Create a backup job and assign RDS resources to it |


### Table 4 (Page 12)

|  | Enable AWS backup service to back up critical databases and S3 |  |
| --- | --- | --- |
|  | buckets |  |
| AWS FIS |  |  |
|  | Designing fault injection simulation |  |
|  |  | Create an Experiment Template for EC2 |
|  |  | Create an Experiment Template for RDS |
|  |  | Create Experiment Template for Network |
|  |  | Create an Experiment Template for Cloudwatch |
|  |  | Create an Experiment Template for EBS |
|  |  | Designing fault injection simulation |
|  |  | Execute all the above experiments |
|  |  | Create Report |
| Validation |  |  |
|  | Validate infrastructure and connectivity |  |
|  | Sanity testing of the application by the client team |  |
| AWS Resilience Hub |  |  |
|  | Create application |  |
|  | Schedule Assessment |  |
|  | Setup recommendation |  |
|  | Run Experiment |  |
| CodePipeline for Resilience Hub |  |  |
|  | Create AWS Step Function to run resilience assessment |  |
|  | Create CodeBuild Project |  |
|  | Create a stage within the code pipeline |  |


### Table 5 (Page 12)

| 7.6.1. Configure Auto Scaling groups |
| --- |
| 7.6.2. Use CloudWatch metrics to adjust instance count |


### Table 6 (Page 12)

| 7.7.1. Set up CloudWatch alerts for quotas |
| --- |
| 7.7.2. Request quota increases as needed |


### Table 7 (Page 12)

| 8. | Security, Identity, & Compliance |  |  |  |  |
| --- | --- | --- | --- | --- | --- |
|  |  | 8.1. | Enable AWS Security Services |  |  |


### Table 8 (Page 12)

| 8.1.1.1. Enable GuardDuty |
| --- |
| 8.1.1.2. Create a mechanism to send GuardDuty notifications to |


### Table 9 (Page 12)

| 8.1.2.1. Install inspector agent using System Manager. |
| --- |
| 8.1.2.2. Run inspector scan. |
| 8.1.2.3. Remediate inspector findings |


### Table 10 (Page 12)

| 8.1.3. | AWS KMS |  |
| --- | --- | --- |


### Table 11 (Page 12)

| 8.1.3.1. Create CMKs for Encryption |
| --- |
| 8.1.3.2. Create a custom policy |


---

8.1.5.1. Enabling AWS security hub and remediating security findings 8.1.6. AWS WAF 8.1.6.1. Create Web ACL 8.1.6.2. Set AWS-managed rules 8.1.6.3. Create Associations 8.2. Configure Access Management 8.2.1. Create Cognito 8.2.1.1. Create a Cognito user pool 8.2.1.2. Create IAM role 8.2.1.3. Configure security requirements 8.2.2. Identity and Access Management 8.2.2.1. Create IAM policies 8.2.2.2. Create IAM roles 8.2.3. Enable Identity Center on management account 8.2.3.1. Enable multi-factor authentication 8.2.3.2. Apply password policies 8.2.3.3. Create user groups 8.2.3.4. Create a Permission set with the least access privilege policy for individual groups 8.2.3.5. Create Users 9. Monitoring Setup 9.1. [Monitoring Setup for EC2] 9.1.1. Metrics selection 9.1.2. Create and configure Alarms 9.1.3. Dashboard creation 9.1.4. Install Cloudwatch agent 9.1.5. CloudWatch setup for application logs 9.1.5.1. Configure CloudWatch for monitoring 9.1.5.2. Create metric dashboards 9.1.5.3. Set up CloudWatch Logs 9.1.5.4. Create alarms and notifications via SNS 9.2. [Monitoring Setup for ECS Fargate] 9.2.1. Metrics selection 9.2.2. Create and configure Alarms 9.2.3. Dashboard creation 9.2.4. CloudWatch setup for application logs 9.2.4.1. Configure CloudWatch for monitoring. 9.2.4.2. Create metric dashboards 9.2.4.3. Set up CloudWatch Logs 9.2.4.4. Create alarms and notifications via SNS 9.3. [Monitoring Setup for EKS - Prometheus & Grafana] 9.3.1. Prometheus & Grafana setup 9.3.1.1. Deploy Prometheus and Grafana on Kubernetes 9.3.1.2. Configure Prometheus to scrape cluster metrics 9.3.1.3. Set up Grafana dashboards using Prometheus data 9.3.2. Enabling User Access to EKS Cluster 9.3.2.1. Configure AWS IAM roles for cluster access 9.3.2.2. Implement Kubernetes RBAC roles and bindings 9.3.3. Fluentbit 9.3.3.1. Deploy Fluentbit as a DaemonSet 9.3.3.2. Forward logs to CloudWatch or another log service 9.3.4. Container Insight 9.3.4.1. Enable AWS Container Insights through CloudWatch 9.3.4.2. Collect metrics, logs, and events from applications 9.3.5. Jaeger 9.3.5.1. Deploy Jaeger for distributed tracing 9.3.5.2. Configure services to send trace data to Jaeger 9.3.6. Kubernetes Dashboards 9.3.6.1. Deploy Kubernetes dashboards 9.3.6.2. Set up user access and permissions for cluster management Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 13

### Table 1 (Page 13)

|  |  | 8.1.6. | AWS WAF |  |  |  |  |  |  |  |  |  |  |  |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  | 8.1.6.1. |  | Create Web ACL |  |  |  |  |  |  |  |  |
|  |  |  |  | 8.1.6.2. | Set AWS-managed rules |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 8.1.6.3. | Create Associations |  |  |  |  |  |  |  |  |  |
| 8.2. | Configure Access Management |  |  |  |  |  |  |  |  |  |  |  |  |  |
|  |  | 8.2.1. | Create Cognito |  |  |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 8.2.1.1. | Create a Cognito user pool |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 8.2.1.2. | Create IAM role |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 8.2.1.3. | Configure security requirements |  |  |  |  |  |  |  |  |  |


### Table 2 (Page 13)

| 8.2.2.1. Create IAM policies |
| --- |
| 8.2.2.2. Create IAM roles |


### Table 3 (Page 13)

| Enable Identity Center on management account |  |
| --- | --- |
|  | Enable multi-factor authentication |
|  | Apply password policies |
|  | Create user groups |
|  | Create a Permission set with the least access privilege |
|  | policy for individual groups |
|  | Create Users |


### Table 4 (Page 13)

| 9.1. | [Monitoring Setup for EC2] |  |
| --- | --- | --- |


### Table 5 (Page 13)

| 9.1.1. Metrics selection |
| --- |
| 9.1.2. Create and configure Alarms |
| 9.1.3. Dashboard creation |
| 9.1.4. Install Cloudwatch agen |
| 9.1.5. CloudWatch setup for application logs |


### Table 6 (Page 13)

| 9.1.5.1. | Configure CloudWatch for monitoring |  |  |  |  |
| --- | --- | --- | --- | --- | --- |
| 9.1.5.2. | Create metric dashboards |  |  |  |  |
| 9.1.5.3. | Set up CloudWatch Logs |  |  |  |  |
| 9.1.5.4. | Create alarms and notifications via SNS |  |  |  |  |


### Table 7 (Page 13)

| 9.2.1. Metrics selection |
| --- |
| 9.2.2. Create and configure Alarms |
| 9.2.3. Dashboard creation |
| 9.2.4. CloudWatch setup for application logs |


### Table 8 (Page 13)

| 9.2.4.1. | Configure CloudWatch for monitoring. |  |  |  |  |
| --- | --- | --- | --- | --- | --- |
| 9.2.4.2. | Create metric dashboards |  |  |  |  |
| 9.2.4.3. | Set up CloudWatch Logs |  |  |  |  |
| 9.2.4.4. | Create alarms and notifications via SNS |  |  |  |  |


### Table 9 (Page 13)

| 9.3.1.1. Deploy Prometheus and Grafana on Kubernetes |
| --- |
| 9.3.1.2. Configure Prometheus to scrape cluster metrics |
| 9.3.1.3. Set up Grafana dashboards using Prometheus data |


### Table 10 (Page 13)

| 9.3.2.1. Configure AWS IAM roles for cluster access |
| --- |
| 9.3.2.2. Implement Kubernetes RBAC roles and bindings |


### Table 11 (Page 13)

| 9.3.3.1. Deploy Fluentbit as a DaemonSet |
| --- |
| 9.3.3.2. Forward logs to CloudWatch or another log service |


### Table 12 (Page 13)

| 9.3.4.1. Enable AWS Container Insights through CloudWatch |
| --- |
| 9.3.4.2. Collect metrics, logs, and events from applications |


### Table 13 (Page 13)

| 9.3.5.1. Deploy Jaeger for distributed tracing |
| --- |
| 9.3.5.2. Configure services to send trace data to Jaeger |


### Table 14 (Page 13)

| 9.3.6.1. Deploy Kubernetes dashboards |
| --- |
| 9.3.6.2. Set up user access and permissions for cluster |


---

10. Analytics 10.1. Amazon Kinesis Implementation 10.1.1. Set up Kinesis Data Streams for data ingestion 10.1.2. Develop and deploy Kinesis Data Analytics applications 10.1.3. Configure Kinesis Data Firehose for S3 delivery 10.1.4. Implement Kinesis for real-time data streaming and processing 10.2. Amazon MSK 10.2.1. Create MSK cluster 10.2.2. Configure Network configurations for the cluster 10.2.3. Enable monitoring 10.2.4. Create bootstrap servers 10.2.5. Create roles and security groups 10.3. Amazon OpenSearch Setup 10.3.1. Create OpenSearch cluster 10.3.2. Configure Network configurations for the cluster 10.3.3. Enable monitoring 10.3.4. Create relevant IAM roles and Security groups 10.3.5. Test the connectivity 10.4. Amazon Redshift Setup 10.4.1. Create Redshift Cluster 10.4.2. Configure the cluster settings, including the database name, master username, and password 10.4.3. Configure Network Settings for Redshift 10.4.4. Test the connectivity 11. Application Integration 11.1. Simple Notification Service 11.1.1. Configure topics for notifications 11.1.2. Set up subscription protocols (HTTP/S, email, SMS) 11.2. Simple Queue Service 11.2.1. Create and configure up to 20 queues per environment 11.2.2. Enable encryption at rest for message security 12. Cloud Financial Management 12.1. Billing and Cost Management 12.1.1. Set up AWS Cost Explorer to analyze spending 12.1.2. Configure AWS Budgets with alerts for overspending 12.1.3. Enable detailed billing reports and integrate with AWS Cost and Usage Report (CUR) 12.1.4. Implement cost allocation tags for tracking expenses 12.1.5. Review and optimize Reserved Instances and Savings Plans 12.1.6. Use AWS Cost Anomaly Detection to identify unexpected cost increases 13. Customer Enablement 13.1. Guide the team on enabling the AWS Business/Enterprise Support plan 14. End User Computing 14.1. WorkSpaces 14.1.1. Provision and configure virtual desktops 14.1.2. Manage user access via AWS IAM and the WorkSpaces console 14.1.3. Configure image bundles for standardized environments 14.1.4. Set up network configurations (VPC, subnets, security groups) 14.1.5. Integrate directory services for user authentication 14.1.6. Enable encryption and backup options 14.1.7. Monitor usage and performance with WorkSpaces metrics and CloudWatch 14.2. AppStream 2.0 14.2.1. Set up AppStream 2.0 for cloud-based applications 14.2.2. Create and configure image builders for application testing. 14.2.3. Launch fleets and stacks for managing user sessions 14.2.4. Configure network settings (VPC, subnets, security groups) 14.2.5. SAML 2.0 setup - Integrate with Active Directory for authentication 14.2.6. Monitor usage and performance with CloudWatch 14.2.7. Apply data security policies (clipboard redirection, file transfer controls) Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 14

### Table 1 (Page 14)

| 10. | Analytics |  |  |  |  |  |  |  |  |  |  |  |  |  |  |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  | Amazon Kinesis Implementation |  |  |  |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  |  | Set up Kinesis Data Streams for data ingestion |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  |  | Develop and deploy Kinesis Data Analytics applications |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  |  | Configure Kinesis Data Firehose for S3 delivery |  |  |  |  |  |  |  |  |  |
|  |  |  |  |  |  | Implement Kinesis for real-time data streaming and processing |  |  |  |  |  |  |  |  |  |
|  |  | 0.2. | Amazon MSK |  |  |  |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 10.2.1. |  | Create MSK cluster |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 0.2.2. |  | Configure Network configurations for the cluster |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 0.2.3. |  | Enable monitoring |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 0.2.4. |  | Create bootstrap servers |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 0.2.5. |  | Create roles and security groups |  |  |  |  |  |  |  |  |  |
|  |  | 0.3. | Amazon OpenSearch Setup |  |  |  |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 10.3.1. |  | Create OpenSearch cluster |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 0.3.2. |  | Configure Network configurations for the cluster |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 0.3.3. |  | Enable monitoring |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 0.3.4. |  | Create relevant IAM roles and Security groups |  |  |  |  |  |  |  |  |  |
|  |  |  |  | 0.3.5. |  | Test the connectivity |  |  |  |  |  |  |  |  |  |


### Table 2 (Page 14)

| 11.1.1.
11.1.2. | Configure topics for notifications |  |  |
| --- | --- | --- | --- |
|  | Set up subscription protocols (HTTP/S, email, SMS) |  |  |


### Table 3 (Page 14)

| 11.2.1. Create and configure up to 20 queues per environment |
| --- |
| 11.2.2. Enable encryption at rest for message security |


### Table 4 (Page 14)

| 12.1.1. Set up AWS Cost Explorer to analyze spending |
| --- |
| 12.1.2. Configure AWS Budgets with alerts for overspending |
| 12.1.3. Enable detailed billing reports and integrate with AWS Cost and |


### Table 5 (Page 14)

| 12.1.4. Implement cost allocation tags for tracking expenses |
| --- |
| 12.1.5. Review and optimize Reserved Instances and Savings Plans |
| 12.1.6. Use AWS Cost Anomaly Detection to identify unexpected cost |


### Table 6 (Page 14)

| 14. End User Computing |  |
| --- | --- |
|  | 14.1. WorkSpaces |


### Table 7 (Page 14)

| 14.1.1. Provision and configure virtual desktops |
| --- |
| 14.1.2. Manage user access via AWS IAM and the WorkSpaces consol |
| 14.1.3. Configure image bundles for standardized environments |


### Table 8 (Page 14)

| 14.1.5. Integrate directory services for user authentication |
| --- |
| 14.1.6. Enable encryption and backup options |
| 14.1.7. Monitor usage and performance with WorkSpaces metrics and |


### Table 9 (Page 14)

| 14.2.1. Set up AppStream 2.0 for cloud-based applications |
| --- |
| 4.2.2. Create and configure image builders for application testing. |
| 4.2.3. Launch fleets and stacks for managing user sessions |
| 4.2.4. Configure network settings (VPC, subnets, security groups) |
| 4.2.5. SAML 2.0 setup - Integrate with Active Directory for authentication |
| 4.2.6. Monitor usage and performance with CloudWatch |
| 14.2.7. Apply data security policies (clipboard redirection, file transfer |


---

15. Internet of Things 15.1. IoT Core 15.1.1. Register devices with unique identifiers and certificates 15.1.2. Configure MQTT or HTTP endpoints 15.1.3. Define rules to route data to AWS services (e.g., DynamoDB, S3, Lambda) 15.1.4. Implement IoT policies and roles for access control 15.1.5. Use IoT Analytics or Kinesis for real-time processing 15.1.6. Enable logging and monitoring with CloudWatch 15.1.7. Manage device states with device shadows 16. Migration & Transfer 16.1. Data migration Service [for migration from GCP to AWS] 16.1.1. Set up SQL proxy server in GCP and verify the connectivity with the DMS service 16.1.2. Create a secure channel using a VPN 16.1.3. Create source and destination endpoints 16.1.4. Create migration tasks 16.2. Data Sync 16.2.1. Create a task for migrating data to S3 <Using AWS CodeBuild, CodeDeploy and CodePipeline> 17. Creation of CI/CD components 17.1. Create GitHub Connection 17.2. Create Service roles for AWS CodeBuild AWS CodeDeploy and AWS CodePipeline 17.3. Continuous Integration using CodeBuild 17.4. Creating build spec file, app sec file, and image definition file 17.5. Continuous Deployment using CodeDeploy 17.5.1. Create Application 17.5.2. Create Deployment groups for each application 17.6. Integrating CodeBuild and CodeDeploy using CodePipeline 18. <Using Jenkins, CodeDeploy> 18.1. Set up Jenkins server on EC2, ECS, or EKS 18.2. Integrate Jenkins with Source Control Management (SCM) tools like Git, GitHub, GitLab, or Bitbucket 18.3. Define and configure Jenkins pipelines using Jenkinsfile, Groovy scripts, or declarative pipelines 18.4. Set up environment-specific pipelines, with separate configurations for lower environments and production 18.5. Implement deployment strategies (e.g, using Helm charts for Kubernetes-based deployments) 18.6. Set up access to the Jenkins UI using SAML authentication or basic authentication (preferred: SAML) 18.7. Integrate security scanning tools (e.g., SonarQube, Snyk) within the pipeline for code analysis 18.8. Configure notifications (e.g., email, Slack) for job status updates 19. ArgoCD Setup 19.1. Install ArgoCD in the cluster 19.2. Sync ArgoCD with Git repositories for automatic deployments 19.3. Create Projects 19.4. Configure source and cluster settings 19.5. Configure deploy settings 20. Calico 20.1. Install Calico 20.2. Network policy enforcement 21. Steps for adding ECR 21.1. Setup ECR service in the identified AWS region 21.1.1. Setup two private test repositories, repository-1 & repository-2 21.1.2. Populate each repository with a test docker image 22. Deployment to production environment using Terraform IaC. 22.1. Terraform code will be provided for: 22.1.1. VPC & related resources 22.1.2. EC2/EKS/ECS cluster and task definitions 22.1.3. CI/CD Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 15

### Table 1 (Page 15)

| 15.1.1. Register devices with unique identifiers and certificates |
| --- |
| 15.1.2. Configure MQTT or HTTP endpoints |
| 15.1.3. Define rules to route data to AWS services (e.g., DynamoDB, S3, |


### Table 2 (Page 15)

| 5.1.4. Implement IoT policies and roles for access control |
| --- |
| 5.1.5. Use IoT Analytics or Kinesis for real-time processing |
| 5.1.6. Enable logging and monitoring with CloudWatch |
| 15.1.7. Manage device states with device shadows |


### Table 3 (Page 15)

| 16.1. Data migration Service | [for migration from GCP to AWS] |
| --- | --- |


### Table 4 (Page 15)

| 16.1.2. Create a secure channel using a VPN |
| --- |
| 16.1.3. Create source and destination endpoints |
| 6.1.4. Create migration tasks |


### Table 5 (Page 15)

| 17.1. Create GitHub Connection |
| --- |
| 17.2. Create Service roles for AWS CodeBuild AWS CodeDeploy and AWS |


### Table 6 (Page 15)

| 17.3. Continuous Integration using CodeBuild |
| --- |
| 17.4. Creating build spec file, app sec file, and image definition file |
| 17.5. Continuous Deployment using CodeDeploy |


### Table 7 (Page 15)

| 17.5.1. Create Application |
| --- |
| 7.5.2. Create Deployment groups for each application |


### Table 8 (Page 15)

| 18.1. Set up Jenkins server on EC2, ECS, or EKS |
| --- |
| 18.2. Integrate Jenkins with Source Control Management (SCM) tools like Git, |


### Table 9 (Page 15)

| 19.1. Install ArgoCD in the cluste |
| --- |
| 19.2. Sync ArgoCD with Git repositories for automatic deployments |
| 19.3. Create Projects |
| 19.4. Configure source and cluster settings |


### Table 10 (Page 15)

| 20.1. Install Calico |
| --- |
| 0.2. Network policy enforceme |


### Table 11 (Page 15)

| 21.1.1. Setup two private test repositories, repository-1 & repository-2 |
| --- |
| 21.1.2. Populate each repository with a test docker image |


### Table 12 (Page 15)

| 22.1.1. VPC & related resources |
| --- |
| 2.1.2. EC2/EKS/ECS cluster and task definitions |
| 2.1.3. CI/CD |


---

22.1.3.1. AWS Code build projects 22.1.3.2. AWS Code pipeline setup 22.1.3.3. AWS ECR 22.1.4. AWS KMS 22.1.4.1. Create KMS keys 22.1.4.2. Relevant Policies 23. KT and documentation understanding. 24. Go-Live Support (2 weeks) 24.1. Consulting for the App Level Changes 4. Project Success Criteria 4.1. Implementing the infrastructure setup of the proposed solution in the following environments 4.1.1. <<Environment 1>> 4.1.2. <<Environment 2>> 4.1.3. <<Environment 3>> 4.2. Completion of Migration Milestones 4.2.1. All pre-identified applications, databases, and infrastructure components are successfully migrated to AWS within the agreed timeline. 4.2.2. All services are operational and meet performance benchmarks in terms of response times and availability. 4.2.3. No data loss during migration, with all data verified post-migration. 4.2.4. The solution can scale automatically based on defined load criteria, ensuring business continuity during peak loads. 4.3. Security and Compliance 4.3.1. AWS security best practices are implemented, and all security requirements (encryption, IAM, monitoring) are met. 4.3.2. The migrated environment complies with applicable regulatory and business standards. 4.4. Cost Optimization and Monitoring 4.4.1. AWS cost-optimization practices (such as instance right-sizing, and using Reserved Instances) are implemented. 4.4.2. Billing is within the forecasted budget, and cost-monitoring tools are set up and handed over to the customer. 4.5. High Availability 4.5.1. High availability architecture is implemented. 4.5.2. Disaster recovery strategies including backups are implemented. 4.6. Knowledge Transfer and Documentation 4.6.1. Knowledge transfer sessions are conducted with the customer’s IT team to ensure smooth operations post-migration. 4.7. Post-Migration Support and Handover 4.7.1. Agreed post-migration support period is completed successfully with no critical issues. 5. Pre-Requisites 5.1. Application Software Architecture diagram, Application workflow, relevant documentation, inventory, and performance details of the existing environment will be made available. 5.2. Client to provide support on understanding the application workflow, application software architecture, and current setup which is in use by the development team. 5.3. List of all the software components and their respective versions used in the application stack e.g. Kubernetes, Operating System, Databases, Kafka, Redis, ElasticSearch, etc. 5.4. Client to provide support on understanding and documentation about all entry points and exit points for application/platform. Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 16

### Table 1 (Page 16)

| 22.1.3.1. AWS Code build projects |
| --- |
| 22.1.3.2. AWS Code pipeline setup |
| 22.1.3.3. AWS ECR |


### Table 2 (Page 16)

|  |  | 22.1.4.1. Create KMS keys |
| --- | --- | --- |
|  |  | 22.1.4.2. Relevant Policies |
| 23. KT and documentation understanding. |  |  |
| 24. |  |  |
|  | 24.1. |  |


### Table 3 (Page 16)

| 4.1.1. <<Environment 1>> |
| --- |
| 4.1.2. <<Environment 2>> |
| 4.1.3. <<Environment 3>> |


---

5.5. Client to provide an understanding of Client’s existing network infrastructure to validate the assumptions about the use of Transit gateway, NAT GW, etc. Also, need access to necessary reference documentation. 5.6. The client provides inputs on CIDR blocks which can be used for network definition of the expected environment. 5.7. List of APIs that need to be configured on API with all details like route name, method name, backend, authentication, etc. 5.8. The client will provide access to mapping development, quality assurance, staging, and production environments in the data center. 5.9. If 3rd party SSL certificates need to be used, the Client provides all the details about the connection points where these certificates need to be used. Also, to provide certificate artifacts like private keys, certificates, certificate chains, etc. 5.10. If AWS private links for the third-party service integration are used or need to be used, the Client to provide all the details to understand the scope of work for the Company’s team. 5.11. Client to provide existing Bill of Material (BOM). 5.12. Necessary access to the Company’s project team to start and work on the project. 5.13. Access to required AWS accounts along with the required access level. The project team would need AWS management console access and programmatic access. 5.14. The project team would be required Administrator-level AWS access during the project execution. 5.15. All potential risks (e.g., network latency, dependency failures, security concerns) should be identified prior to migration. 5.16. Create a detailed rollback plan and contingency strategies to handle unforeseen issues, ensuring that services can be reverted to the original state in case of critical failures. 5.17. Wherever possible, automation should be used for the migration process (e.g., with AWS Migration Hub or AWS Server Migration Service). 5.18. Perform an in-depth analysis of application dependencies, network configurations, and inter-VM communications to ensure all linked components are accounted for during the migration. 5.19. Create a well-defined cutover plan, specifying migration timelines, verification points, and fallback strategies. 5.20. Establish a communication plan to keep all stakeholders informed during the migration phases, especially during cutover. 5.21. Test and validate that latency and bandwidth requirements are met, especially if the VMs need to communicate with on-premises systems or other AWS resources. 5.22. Ensure that the necessary licenses for any operating systems, applications, or middleware are correctly handled post-migration. 5.23. Explore AWS-specific licensing models like BYOL (Bring Your Own License) and validate cost implications. 6. Dependencies 6.1. Access and availability of Client’s network infrastructure, database, and cloud team wherever there is a dependency on these functions. 6.2. Network bandwidth requirements for end-user connectivity to AWS. 6.3. Site-to-site VPN between customer data center to AWS region(if any). 6.4. Integration between AWS Managed Microsoft AD with on-premise Domain Controller situated in customer data center(if any). 6.5. Dependencies from on-premises data center services like a file server, license server, antivirus server, etc. 6.6. WAF setup needs to be thoroughly tested by the application team for any possible blocking of API calls by the service. Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 17

---

7. Assumptions 7.1. SOW is based on the accuracy of information provided by the Client. 7.2. Any additions, changes, or modifications to the services specified herein are outside the scope of this Statement of Work. 7.3. The Client is responsible for creating budgets and billing alerts in all AWS Accounts where the Company will be performing work. The Company will not begin any work until these have been configured and demonstrated by the Client. 7.4. Functional & load testing will be performed by the Client and will be Client’s responsibility. 7.5. Test data setup will be made available by the Client. 7.6. AWS sizing for implementation will be used as per the specifications provided in the BOM. The AWS cost will vary based on the instances/services size, type & quantity. 7.7. During implementation, the Company will launch on-demand instance types. Three weeks after cutover, based on the actual usage right instance type/size would / saving plan will be recommended for further cost optimization. 7.8. License costs for software and tools will be separate / borne by the customer. 7.9. Benchmarking of computing against a fixed volumetric will be provided as an output of this phase, however, actual numbers in existing platforms will be provided by the client's team. 7.10. The information presented in this Statement of Work is based upon information collected and understood from related conversations with the Client Team. To the extent material discrepancies are uncovered, a change request to the Statement of Work will be created to accommodate changes in timeline, resources, and/or cost. 7.11. The Client will create and maintain backup copies of all systems and data before the Company begins work under this Statement of Work. The Client will back up its systems and data as it deems prudent during and after the delivery of this Statement of Work. The client is responsible for any data loss in connection with its failure to back up its data. 8. Service Deliverables 8.1. Service Delivery Location <<Client Name>> <<Client Address>> 8.2. Implementation Methodology 8.2.1. Operations required for service delivery would be performed through remote login to AWS infrastructure. 8.2.2. One Project Manager will be designated as a point-of-contact (POC) who can be reached on working days between working hours for day-to-day support. 8.2.3. The Project Manager will coordinate with the Client Team to collect the required materials and schedule the delivery. 8.2.4. The Company will assign a team of executive consultants as per the need of engagement depending on the skill and capacity requirement. This team’s interaction will be coordinated by the Project Manager. 9. Scope of Work 9.1. Environment Qualification 9.1.1. The following AWS accounts are covered under the scope: 9.1.2. AWS Development Environment Account ID: XXXXXXXXX 9.1.3. AWS Staging Assurance Environment Account ID: XXXXXXXXX Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 18

### Table 1 (Page 18)

| <<Client Name>> |
| --- |
| <<Client Address>> |


---

9.1.4. AWS Sandbox Environment Account ID: XXXXXXXXX 9.1.5. AWS Production Account ID / CDE: XXXXXXXXX 9.2. Activities that are in scope 9.2.1. Assessment of workloads and mapping them to AWS services. 9.2.2. Design and Implement the server architecture. 9.2.3. Configure/set up AWS services. 9.2.4. Address all the requirements listed under Section 2. 9.3. Activities that are out of scope 9.3.1. IT infrastructure implementations or services outside designated AWS accounts. 9.3.2. Environment and Activities that are not mentioned in sections 9.1 and section 9.2 are outside the scope of the project. 9.3.3. Issues related to application configuration, setup, and stability along with application testing. 9.3.4. Any third-party, licensed, or open-source, components deployment or third-party software solution configuration. 9.3.5. Database administration support will be provided by the client’s internal DBA team and is excluded from the scope of this engagement. 9.3.6. Any report generation. 9.3.7. Performance testing on production volume data. 9.3.8. Procurement of any software, tools, or pertinent licenses unless specifically mentioned in this SOW. 9.3.9. Any upgrades required to other systems to enable them to work with the new setup. 9.3.10. Training for client’s team. 9.3.11. Non-functional requirements like application load testing and benchmarking are the responsibility of the client. 9.3.12. No SLAs are defined in terms of application up-time, page load time, throughput estimates, and availability. 9.3.13. Any unplanned changes to the AWS design, new technology stack support, deployment, or infrastructure will be out of scope. If and when so desired, these must go under a Change Management process. 9.3.14. Any licenses/tools cost will be the client’s responsibility. 9.3.15. Any security / legal / compliance audits. 9.3.16. Any application development and Design. 9.3.17. Any application Debugging. 9.3.18. Any DNS service updates. 9.3.19. Any application configuration & updates. 9.3.20. Any application Functional Testing. 9.3.21. Any application Integration Testing. 9.3.22. Any application Regression Testing. 9.3.23. Any application Stress Testing. 9.3.24. Any application Performance Tuning. 9.3.25. Any application Issue Debugging. 9.3.26. Dashboard design for the data visualization. 9.3.27. AWS Direct Connect setup. 9.3.28. IPSec Tunnel / Site-to-Site setup. 9.3.29. Documentation for the compliance standard(s) for example but not limited to policies, procedures, work instructions, etc. 9.3.30. All the design and microservice changes will be adopted only until the Development environment is frozen. 9.3.31. The development environment, once frozen, will be a golden reference for QA, Staging, and Production setup. Any change in the reference will be considered a Change Request. 9.3.32. All AWS accounts, under this scope, have business support activated. 9.3.33. If third-party SSL certificates are used, the client will provide access to these certificates at the beginning of the project. Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 19

---

9.3.34. If certificates from Amazon Certificate Manager ( ACM) are used, validation of these certificates will be handled by the client's team in a timely manner. 9.3.35. In the case of a third-party image repository, the client would make sure that required service limits are in place. 9.3.36. DNS updates, as and when required, will be handled by the client's team in a timely manner. 9.4. Project Schedule (Weekwise) SrNo Activity Week 1 Staging Environment Setup Week 1 - 4 2 Integration Testing and Validation Week 4 3 Development Environment Setup using IaC Week 5 - 8 4 Integration Testing and Validation Week 8 5 Production Environment Setup using IaC Week 8 - 12 6 Integration Testing and Validation Week 12 7 Knowledge Transfer & Handover Week 12 If there is any change to the scope of activities, it would be discussed with the Client, and scope, estimations, commercials, and schedule may be revised accordingly. Upon acceptance, changes will be recorded as change requests and will be tracked accordingly. 10. Risks and Mitigation S.N. Risk Mitigation 01 EC2 instance sizing is not appropriate Currently, no performance stats are available. Like-to-like sizing from the current Dev environment. While executing the project, the Company & Client team will collect statistics in the existing, AWS environment. After running in the development environment, the sizing of EC2 instances will be reassessed to optimize for cost and performance. 02 Change of architecture While moving from a Development Environment to a Production Environment there can be changes in the architecture which may lead to changes in cost. 03 Stringent timelines, any delay will Requested artifacts should be provided have a cascading effect within 2 business days from the day of project initiation. Also, a dedicated PM Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 20

### Table 1 (Page 20)

| SrNo | Activity | Week |
| --- | --- | --- |
| 1 | Staging Environment Setup | Week 1 - 4 |
| 2 | Integration Testing and Validation | Week 4 |
| 3 | Development Environment Setup using IaC | Week 5 - 8 |
| 4 | Integration Testing and Validation | Week 8 |
| 5 | Production Environment Setup using IaC | Week 8 - 12 |
| 6 | Integration Testing and Validation | Week 12 |
| 7 | Knowledge Transfer & Handover | Week 12 |


### Table 2 (Page 20)

| S.N. | Risk | Mitigation |
| --- | --- | --- |
| 01 | EC2 instance sizing is not appropriate | Currently, no performance stats are
available. Like-to-like sizing from the
current Dev environment.
While executing the project, the
Company & Client team will collect
statistics in the existing, AWS
environment.
After running in the development
environment, the sizing of EC2 instances
will be reassessed to optimize for cost
and performance. |
| 02 | Change of architecture | While moving from a Development
Environment to a Production
Environment there can be changes in
the architecture which may lead to
changes in cost. |
| 03 | Stringent timelines, any delay will
have a cascading effect | Requested artifacts should be provided
within 2 business days from the day of
project initiation. Also, a dedicated PM |


---

from the Client would be required for governance activities. 04 Performance bottlenecks impacting Performance testing is to be done by the overall SLA Client team during the implementation phase with production-like data. 05 Lack of support from business and Manage project timelines through existing partners regular governance agreed upon mutually by the Company and the Client at the time of project initiation. Escalate in a timely fashion in case of any issues/risks. 11. Team Contacts 11.1. Company Team Sr Title Role Description Name Contact No 1. Principal Solution Work with the client team to Architect understand the mobilize requirements and plan project activities with the aligned project manager and technical team. 2. Senior DevOps Works in coordination with Engineer the Principal Solution Architect and directs the DevOps team in terms of execution and milestones. 3. DevOps Engineer Works with the Principal Architect, and Senior 4. DevOps Engineer Engineer for the day-to-day execution of technical 5. DevOps Engineer activities, including relevant documentation and 6. DevOps Engineer knowledge transfer. 7. DevOps Engineer 8. Project Manager Project Management, Delivery Sanity Check, Milestone Deliverables. 11.2. Client Team Sr Title Role Description Name Contact No Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 21

### Table 1 (Page 21)

|  |  | from the Client would be required for
governance activities. |
| --- | --- | --- |
| 04 | Performance bottlenecks impacting
overall SLA | Performance testing is to be done by the
Client team during the implementation
phase with production-like data. |
| 05 | Lack of support from business and
existing partners | Manage project timelines through
regular governance agreed upon
mutually by the Company and the Client
at the time of project initiation. Escalate
in a timely fashion in case of any
issues/risks. |


### Table 2 (Page 21)

| Sr
No | Title | Role Description | Name | Contact |
| --- | --- | --- | --- | --- |
| 1. | Principal Solution
Architect | Work with the client team to
understand the mobilize
requirements and plan
project activities with the
aligned project manager
and technical team. |  |  |
| 2. | Senior DevOps
Engineer | Works in coordination with
the Principal Solution
Architect and directs the
DevOps team in terms of
execution and milestones. |  |  |
| 3. | DevOps Engineer | Works with the Principal
Architect, and Senior
Engineer for the day-to-day
execution of technical
activities, including relevant
documentation and
knowledge transfer. |  |  |
| 4. | DevOps Engineer |  |  |  |
| 5. | DevOps Engineer |  |  |  |
| 6. | DevOps Engineer |  |  |  |
| 7. | DevOps Engineer |  |  |  |
| 8. | Project Manager | Project Management,
Delivery Sanity Check,
Milestone Deliverables. |  |  |


### Table 3 (Page 21)

| Sr
No | Title | Role Description | Name | Contact |
| --- | --- | --- | --- | --- |


---

1. Project Sponsor Oversees the project, manages high-level objectives, and facilitates resources and budget approval. 2. IT Outlines detailed Manager/Infrastru infrastructure requirements, cture Lead provides required accesses, and existing documentation 3. Application Owner Validate application functionality post-migration, ensure minimal downtime, and coordinate any changes needed for cloud readiness. 12. RACI Matrix Creating a RACI matrix for AWS migration strategies helps clarify the roles and responsibilities of various stakeholders during the migration process. Below is a high-level RACI (Responsible, Accountable, Consulted, Informed) matrix for common AWS migration strategies: Lift-and-Shift, Re-platforming, and Re-architecting. 12.1. RACI Definitions 12.1.1. R (Responsible): The person(s) who will carry out the task. 12.1.2. A (Accountable): The person who is ultimately accountable for the task being completed. 12.1.3. C (Consulted): People who need to be consulted before a decision is made or action is taken. 12.1.4. I (Informed): People who need to be kept informed of progress and decisions. 12.2. Roles and Stakeholders 12.2.1. Company: The consulting or implementation partner responsible for assessing, designing, and executing the modernization strategy. The Company leads technical activities and deliverables across all phases. 12.2.2. Client: The organization undergoing modernization. The Client is accountable for key milestones like kickoff, approvals, and final sign-off, and provides necessary access, inputs, and business alignment. 12.2.3. AWS: Provides platform guidance, architecture support, and ensures adherence to AWS best practices. AWS may be consulted during design and assessment phases, and informed during execution milestones. This RACI matrix provides a clear understanding of responsibilities for key tasks during the AWS migration across different strategies. It ensures all stakeholders are aware of their roles and the flow of accountability. 12.3. AWS Migration RACI Matrix Phases/Tasks/Activities Responsible Accountable Consulted Informed Project initiation & Kick-off Company Client AWS Client Design Company Company AWS/Client AWS/Client Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 22

### Table 1 (Page 22)

| 1. | Project Sponsor | Oversees the project,
manages high-level
objectives, and facilitates
resources and budget
approval. |  |  |
| --- | --- | --- | --- | --- |
| 2. | IT
Manager/Infrastru
cture Lead | Outlines detailed
infrastructure requirements,
provides required accesses,
and existing documentation |  |  |
| 3. | Application Owner | Validate application
functionality post-migration,
ensure minimal downtime,
and coordinate any
changes needed for cloud
readiness. |  |  |


### Table 2 (Page 22)

| Phases/Tasks/Activities | Responsible | Accountable | Consulted | Informed |
| --- | --- | --- | --- | --- |
| Project initiation & Kick-off | Company | Client | AWS | Client |
| Design | Company | Company | AWS/Client | AWS/Client |


---

Infra setup and Company Company AWS AWS/Client configuration Deploy application Company/ Company/ Client AWS Client Client Knowledge Transfer Company Company Client AWS Go-Live Support Company Company AWS/Client AWS Sign-off Client Client AWS/ AWS/ Company Company 13. Responsibilities 13.1. Responsibilities of the Company 13.1.1. Ensure that the project team adheres to the Client’s Non-Disclosure Agreement. 13.1.2. Deploy the required skills and resources to deliver the agreed services. 13.1.3. Designate the project manager who will be the point of contact for this engagement. 13.1.4. Set up a project governance structure to track the progress. 13.2. Responsibilities of Client 13.2.1. Provide access to resources that are under the scope of this agreement. 13.2.2. Provide contextual product/process knowledge for operational effectiveness. 13.2.3. Identify & Communicate with a Single Point of Contact (POC)/Project Manager(PM) for Interaction with the Company. 13.2.4. Client PM would participate in all project meetings, including daily project tracking, and would involve concerned stakeholders from the Client’s side on a need basis. 13.2.5. Client PM would make all efforts to unblock the project team in case of any dependency on the client's team. 14. Change Management 14.1. In case of a change of scope (Any activity beyond Section 2 and Section 9.3) will be recorded as a change request. 14.2. The Change Request will go through the approval cycle from the Technical Team, Project Managers & Finance. 14.3. The change would be implemented after the signing of a Change Request form as approved by the Change Control Board (CCB). 14.4. New timelines/costs as per the Change Request will be communicated to the relevant stakeholders for understanding. 15. Standard Business Needs 15.1. NDA The formal Non-Disclosure Non-Compete Agreement dated DDdd MMM YYYY is in place between the Company and Client. Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 23

### Table 1 (Page 23)

| Infra setup and
configuration | Company | Company | AWS | AWS/Client |
| --- | --- | --- | --- | --- |
| Deploy application | Company/
Client | Company/
Client | Client | AWS |
| Knowledge Transfer | Company | Company | Client | AWS |
| Go-Live Support | Company | Company | AWS/Client | AWS |
| Sign-off | Client | Client | AWS/
Company | AWS/
Company |


---

15.2. Force Majeure Company shall not be responsible for delays or non-delivery due to contingencies arising out of causes beyond the control of the Company including Acts of God, war, strikes, labor or political agitation, lockouts, fire, acts of government, delays of rail or at sea, breakdown or other causes. 15.3. No, Hire During the Term of this Agreement and for a period of 24 months thereafter, the Client will not, directly or indirectly, hire or engage any of the Company's employees, staff, contractors, or consultants, or solicit or encourage any of the foregoing, to terminate any employment or contract with Company, nor will the Client provide any information concerning such persons to any recruiter or prospective employer without prior written consent from Company. 15.4. Working Hours Working hours are from 9.30 am to 6.30 pm Monday to Friday. 15.5. Holidays Holidays, as declared by the Company, would be applicable to the Company’s staff. 16. Commercials 16.1. Professional Fee S.N. Package Name Description Cost DevOps 1 AWS Migration USD XXXXX Services/Consulting 16.2. Payment Terms 16.2.1. The activity is fully funded by AWS /Partner/Customer. 16.2.2. Payment would be made on Customer Sign-Off of the Project. 16.2.3. The Partner would share customer sign-off on the completion of activities from section 2. 16.2.4. Partner and Customer to abide by the AWS Partner Network deadline. 16.2.5. Any additional activity beyond the scope of work would be charged for. 16.2.6. Any travel, boarding, and per diem expenses for project purposes to locations other than Bangalore, would be charged at actuals. 16.2.7. Taxes extra as applicable at the time of billing. 17. Existing Bill of Material (BOM) 18. AWS Cost Link 19. Architecture Diagram Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 24

### Table 1 (Page 24)

| S.N. | Package Name | Description | Cost |
| --- | --- | --- | --- |
| 1 | DevOps
Services/Consulting | AWS Migration | USD XXXXX |


---

Authorised Signatory Authorised Signatory Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 25

---

For Comprinno Technologies Pvt. Ltd. For <<Client Name>> Name: Prasad Puranik Name:..... Designation: Director Designation:...... Date:....... Date:......... Comprinno Technologies Pvt. Ltd | www.comprinno.net | info@comprinno.net | 26