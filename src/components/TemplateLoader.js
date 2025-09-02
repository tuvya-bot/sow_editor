import React, { useState, useEffect } from 'react';
import AWS from 'aws-sdk';

// Configure AWS SDK
AWS.config.update({
    region: 'us-east-1',
    // Add your credentials here or use IAM roles
});

const s3 = new AWS.S3();

const TemplateLoader = ({ onTemplateLoad, onError }) => {
    const [templates, setTemplates] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedTemplate, setSelectedTemplate] = useState('');

    // Your S3 bucket configuration
    const BUCKET_NAME = 'your-existing-bucket-name'; // UPDATE THIS
    const PREFIX = 'sow-templates/';

    const templateConfigs = [
        {
            key: 'aws-migration-template.md',
            name: 'AWS Migration SOW Template',
            description: 'Complete template for AWS migration projects'
        },
        {
            key: 'map-mobilize-template.md',
            name: 'MAP Mobilize SOW Template',
            description: 'Template for AWS MAP Mobilize phase projects'
        }
    ];

    useEffect(() => {
        loadAvailableTemplates();
    }, []);

    const loadAvailableTemplates = async () => {
        try {
            setLoading(true);
            
            // List objects in the templates folder
            const params = {
                Bucket: BUCKET_NAME,
                Prefix: PREFIX
            };

            const result = await s3.listObjectsV2(params).promise();
            
            const availableTemplates = templateConfigs.filter(config => 
                result.Contents.some(obj => obj.Key.includes(config.key))
            );

            setTemplates(availableTemplates);
        } catch (error) {
            console.error('Error loading templates:', error);
            if (onError) {
                onError('Failed to load available templates');
            }
        } finally {
            setLoading(false);
        }
    };

    const loadTemplate = async (templateKey) => {
        try {
            setLoading(true);
            
            const params = {
                Bucket: BUCKET_NAME,
                Key: `${PREFIX}${templateKey}`
            };

            const result = await s3.getObject(params).promise();
            const templateContent = result.Body.toString('utf-8');
            
            if (onTemplateLoad) {
                onTemplateLoad(templateContent, templateKey);
            }
            
        } catch (error) {
            console.error('Error loading template:', error);
            if (onError) {
                onError(`Failed to load template: ${templateKey}`);
            }
        } finally {
            setLoading(false);
        }
    };

    const generatePresignedUrl = async (templateKey) => {
        try {
            const params = {
                Bucket: BUCKET_NAME,
                Key: `${PREFIX}${templateKey}`,
                Expires: 3600 // 1 hour
            };

            const url = s3.getSignedUrl('getObject', params);
            return url;
        } catch (error) {
            console.error('Error generating presigned URL:', error);
            return null;
        }
    };

    const downloadTemplate = async (templateKey, templateName) => {
        try {
            const url = await generatePresignedUrl(templateKey);
            if (url) {
                const link = document.createElement('a');
                link.href = url;
                link.download = templateName;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }
        } catch (error) {
            console.error('Error downloading template:', error);
            if (onError) {
                onError('Failed to download template');
            }
        }
    };

    return (
        <div className="template-loader">
            <div className="template-loader-header">
                <h3>SOW Templates</h3>
                <button 
                    onClick={loadAvailableTemplates}
                    disabled={loading}
                    className="refresh-btn"
                >
                    {loading ? '🔄' : '↻'} Refresh
                </button>
            </div>

            {loading && (
                <div className="loading-indicator">
                    <span>Loading templates...</span>
                </div>
            )}

            <div className="templates-list">
                {templates.map((template) => (
                    <div key={template.key} className="template-item">
                        <div className="template-info">
                            <h4>{template.name}</h4>
                            <p>{template.description}</p>
                        </div>
                        
                        <div className="template-actions">
                            <button
                                onClick={() => loadTemplate(template.key)}
                                disabled={loading}
                                className="load-btn primary"
                            >
                                Load Template
                            </button>
                            
                            <button
                                onClick={() => downloadTemplate(template.key, template.name)}
                                disabled={loading}
                                className="download-btn secondary"
                            >
                                Download
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {templates.length === 0 && !loading && (
                <div className="no-templates">
                    <p>No templates found. Make sure templates are uploaded to S3.</p>
                    <button onClick={loadAvailableTemplates} className="retry-btn">
                        Retry
                    </button>
                </div>
            )}

            <style jsx>{`
                .template-loader {
                    padding: 20px;
                    border: 1px solid #ddd;
                    border-radius: 8px;
                    margin: 20px 0;
                }

                .template-loader-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 20px;
                }

                .template-loader-header h3 {
                    margin: 0;
                    color: #333;
                }

                .refresh-btn {
                    padding: 8px 12px;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                    background: white;
                    cursor: pointer;
                }

                .refresh-btn:hover {
                    background: #f5f5f5;
                }

                .loading-indicator {
                    text-align: center;
                    padding: 20px;
                    color: #666;
                }

                .templates-list {
                    display: flex;
                    flex-direction: column;
                    gap: 15px;
                }

                .template-item {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 15px;
                    border: 1px solid #eee;
                    border-radius: 6px;
                    background: #fafafa;
                }

                .template-info h4 {
                    margin: 0 0 5px 0;
                    color: #333;
                }

                .template-info p {
                    margin: 0;
                    color: #666;
                    font-size: 14px;
                }

                .template-actions {
                    display: flex;
                    gap: 10px;
                }

                .load-btn, .download-btn {
                    padding: 8px 16px;
                    border: none;
                    border-radius: 4px;
                    cursor: pointer;
                    font-size: 14px;
                }

                .primary {
                    background: #007bff;
                    color: white;
                }

                .primary:hover {
                    background: #0056b3;
                }

                .secondary {
                    background: #6c757d;
                    color: white;
                }

                .secondary:hover {
                    background: #545b62;
                }

                .no-templates {
                    text-align: center;
                    padding: 40px;
                    color: #666;
                }

                .retry-btn {
                    padding: 10px 20px;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                    background: white;
                    cursor: pointer;
                    margin-top: 10px;
                }

                .retry-btn:hover {
                    background: #f5f5f5;
                }

                button:disabled {
                    opacity: 0.6;
                    cursor: not-allowed;
                }
            `}</style>
        </div>
    );
};

export default TemplateLoader;
