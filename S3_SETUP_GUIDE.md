# S3 SOW Templates Setup Guide

## Overview
This guide will help you upload your converted SOW templates to S3 and make them accessible from your SOW Editor application.

## Prerequisites
- AWS CLI configured with appropriate permissions
- Existing S3 bucket
- SOW templates converted to Markdown format

## Step 1: Configure Your Bucket Name

### Option A: Using the Shell Script (Recommended)
1. Open `upload-templates.sh`
2. Update the `BUCKET_NAME` variable:
   ```bash
   BUCKET_NAME="your-actual-bucket-name"
   ```

### Option B: Using the Node.js Script
1. Open `upload-sow-templates.js`
2. Update the `BUCKET_NAME` variable:
   ```javascript
   const BUCKET_NAME = 'your-actual-bucket-name';
   ```

### Option C: Using AWS CLI Directly
Update the bucket name in the commands below.

## Step 2: CORS Configuration

The CORS configuration allows your web application to access the S3 files. Use this configuration:

```json
{
    "CORSRules": [
        {
            "AllowedHeaders": ["*"],
            "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
            "AllowedOrigins": [
                "http://localhost:3000",
                "http://localhost:3001",
                "https://localhost:3000", 
                "https://localhost:3001",
                "https://*.amazonaws.com",
                "https://*.amplifyapp.com",
                "*"
            ],
            "ExposeHeaders": ["ETag", "x-amz-meta-*"],
            "MaxAgeSeconds": 3000
        }
    ]
}
```

### Apply CORS Configuration:
```bash
aws s3api put-bucket-cors \
    --bucket your-bucket-name \
    --cors-configuration file://s3-cors-config.json
```

## Step 3: Upload Templates

### Method 1: Using the Shell Script (Easiest)
```bash
# Make sure you've updated the BUCKET_NAME in the script
./upload-templates.sh
```

### Method 2: Using AWS CLI Manually
```bash
# Set your bucket name
BUCKET_NAME="your-actual-bucket-name"

# Upload AWS Migration Template
aws s3 cp "AWS_Migration_SOW_Template_converted.md" \
    "s3://$BUCKET_NAME/sow-templates/aws-migration-template.md" \
    --content-type "text/markdown"

# Upload MAP Mobilize Template
aws s3 cp "MAP_Mobilize_SOW_Template_converted.md" \
    "s3://$BUCKET_NAME/sow-templates/map-mobilize-template.md" \
    --content-type "text/markdown"

# Upload Conversion Summary
aws s3 cp "SOW_Templates_Conversion_Summary.md" \
    "s3://$BUCKET_NAME/sow-templates/conversion-summary.md" \
    --content-type "text/markdown"
```

### Method 3: Using Node.js Script
```bash
# Install dependencies if needed
npm install aws-sdk

# Run the upload script (after updating BUCKET_NAME)
node upload-sow-templates.js
```

## Step 4: Verify Upload

Check that your files were uploaded successfully:
```bash
aws s3 ls s3://your-bucket-name/sow-templates/ --human-readable
```

## Step 5: Generate Access URLs

### For Public Access (if bucket allows):
```bash
# Get public URLs (if bucket policy allows)
echo "https://your-bucket-name.s3.amazonaws.com/sow-templates/aws-migration-template.md"
echo "https://your-bucket-name.s3.amazonaws.com/sow-templates/map-mobilize-template.md"
```

### For Private Access (Presigned URLs):
```bash
# Generate presigned URLs (valid for 1 hour)
aws s3 presign "s3://your-bucket-name/sow-templates/aws-migration-template.md" --expires-in 3600
aws s3 presign "s3://your-bucket-name/sow-templates/map-mobilize-template.md" --expires-in 3600
```

## Step 6: Integrate with SOW Editor

### Update React Component
1. Open `src/components/TemplateLoader.js`
2. Update the `BUCKET_NAME` constant:
   ```javascript
   const BUCKET_NAME = 'your-actual-bucket-name';
   ```

### Add to Your Main Component
```javascript
import TemplateLoader from './components/TemplateLoader';

// In your component
const handleTemplateLoad = (content, templateKey) => {
    // Load the template content into your editor
    console.log('Loaded template:', templateKey);
    console.log('Content:', content);
    // Update your editor state here
};

const handleError = (error) => {
    console.error('Template error:', error);
    // Show error message to user
};

// In your render method
<TemplateLoader 
    onTemplateLoad={handleTemplateLoad}
    onError={handleError}
/>
```

## Step 7: Security Considerations

### For Development:
- Use presigned URLs for secure access
- Keep bucket private and generate URLs as needed

### For Production:
1. **CloudFront Distribution**: Set up CloudFront for better performance and caching
2. **Authentication**: Implement proper user authentication
3. **IAM Roles**: Use IAM roles instead of access keys
4. **Bucket Policies**: Restrict access to specific resources

### Example Bucket Policy (Optional):
```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "AllowSOWTemplateAccess",
            "Effect": "Allow",
            "Principal": "*",
            "Action": "s3:GetObject",
            "Resource": "arn:aws:s3:::your-bucket-name/sow-templates/*"
        }
    ]
}
```

## Step 8: Testing

### Test Template Access:
1. Start your SOW Editor application
2. Use the TemplateLoader component to load templates
3. Verify templates load correctly in your editor

### Test Direct Access:
```bash
# Test with curl
curl -I "https://your-bucket-name.s3.amazonaws.com/sow-templates/aws-migration-template.md"
```

## Troubleshooting

### Common Issues:

1. **CORS Errors**:
   - Verify CORS configuration is applied
   - Check that your domain is in AllowedOrigins
   - Ensure you're using HTTPS in production

2. **Access Denied**:
   - Check bucket permissions
   - Verify IAM user has s3:GetObject permission
   - Ensure bucket policy allows access

3. **File Not Found**:
   - Verify files were uploaded correctly
   - Check file paths and naming
   - Use `aws s3 ls` to list bucket contents

4. **Authentication Issues**:
   - Verify AWS credentials are configured
   - Check IAM permissions
   - Consider using IAM roles for EC2/Lambda

## File Structure After Upload

```
your-s3-bucket/
└── sow-templates/
    ├── aws-migration-template.md
    ├── map-mobilize-template.md
    └── conversion-summary.md
```

## Next Steps

1. **Performance Optimization**: Consider setting up CloudFront
2. **Caching**: Implement client-side caching for templates
3. **Versioning**: Enable S3 versioning for template updates
4. **Monitoring**: Set up CloudWatch for access monitoring
5. **Backup**: Consider cross-region replication for important templates

## Support

If you encounter issues:
1. Check AWS CloudTrail logs for API calls
2. Review S3 access logs
3. Use AWS CLI with `--debug` flag for detailed output
4. Check the browser's developer console for CORS errors

---

*Last updated: August 18, 2025*
