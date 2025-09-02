import React, { useState, useMemo } from 'react';
import useSowStore from '../stores/sowStore';

const SuggestionHistoryVisualization = ({ className = '' }) => {
  const [activeTab, setActiveTab] = useState('analytics');
  const [filters, setFilters] = useState({
    userId: '',
    sectionId: '',
    category: '',
    status: '',
    dateFrom: '',
    dateTo: ''
  });

  const { getSuggestionAnalytics, getSuggestionHistory, suggestions } = useSowStore();
  
  const analytics = useMemo(() => getSuggestionAnalytics(), [getSuggestionAnalytics]);
  const history = useMemo(() => getSuggestionHistory(filters), [getSuggestionHistory, filters]);

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const clearFilters = () => {
    setFilters({
      userId: '',
      sectionId: '',
      category: '',
      status: '',
      dateFrom: '',
      dateTo: ''
    });
  };

  const formatPercentage = (value) => {
    return isNaN(value) ? '0%' : `${Math.round(value)}%`;
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'accepted': return 'text-green-600 bg-green-100';
      case 'rejected': return 'text-red-600 bg-red-100';
      case 'modified': return 'text-blue-600 bg-blue-100';
      case 'pending': return 'text-yellow-600 bg-yellow-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  return (
    <div className={`suggestion-history-visualization ${className}`}>
      {/* Tab Navigation */}
      <div className="flex border-b border-gray-200 mb-4">
        <button
          onClick={() => setActiveTab('analytics')}
          className={`px-4 py-2 font-medium text-sm ${
            activeTab === 'analytics'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Analytics
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2 font-medium text-sm ${
            activeTab === 'history'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          History
        </button>
        <button
          onClick={() => setActiveTab('active')}
          className={`px-4 py-2 font-medium text-sm ${
            activeTab === 'active'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Active ({suggestions.active.length})
        </button>
      </div>

      {/* Analytics Tab */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* Overview Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-lg border">
              <div className="text-2xl font-bold text-gray-900">{analytics.totalSuggestions}</div>
              <div className="text-sm text-gray-500">Total Suggestions</div>
            </div>
            <div className="bg-white p-4 rounded-lg border">
              <div className="text-2xl font-bold text-green-600">{analytics.acceptedCount}</div>
              <div className="text-sm text-gray-500">Accepted</div>
            </div>
            <div className="bg-white p-4 rounded-lg border">
              <div className="text-2xl font-bold text-red-600">{analytics.rejectedCount}</div>
              <div className="text-sm text-gray-500">Rejected</div>
            </div>
            <div className="bg-white p-4 rounded-lg border">
              <div className="text-2xl font-bold text-blue-600">{formatPercentage(analytics.acceptanceRate)}</div>
              <div className="text-sm text-gray-500">Acceptance Rate</div>
            </div>
          </div>

          {/* Category Breakdown */}
          {Object.keys(analytics.byCategory).length > 0 && (
            <div className="bg-white p-4 rounded-lg border">
              <h3 className="text-lg font-medium text-gray-900 mb-3">By Category</h3>
              <div className="space-y-2">
                {Object.entries(analytics.byCategory).map(([category, stats]) => (
                  <div key={category} className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-700 capitalize">{category}</span>
                    <div className="flex space-x-4 text-sm">
                      <span className="text-gray-500">Total: {stats.total}</span>
                      <span className="text-green-600">Accepted: {stats.accepted}</span>
                      <span className="text-red-600">Rejected: {stats.rejected}</span>
                      <span className="text-blue-600">Modified: {stats.modified}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* User Breakdown */}
          {Object.keys(analytics.byUser).length > 0 && (
            <div className="bg-white p-4 rounded-lg border">
              <h3 className="text-lg font-medium text-gray-900 mb-3">By User</h3>
              <div className="space-y-2">
                {Object.entries(analytics.byUser).map(([userId, stats]) => (
                  <div key={userId} className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-700">{userId}</span>
                    <div className="flex space-x-4 text-sm">
                      <span className="text-gray-500">Total: {stats.total}</span>
                      <span className="text-green-600">Accepted: {stats.accepted}</span>
                      <span className="text-red-600">Rejected: {stats.rejected}</span>
                      <span className="text-blue-600">Modified: {stats.modified}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* History Tab */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white p-4 rounded-lg border">
            <div className="flex flex-wrap gap-4 items-end">
              <div className="flex-1 min-w-32">
                <label className="block text-sm font-medium text-gray-700 mb-1">User</label>
                <input
                  type="text"
                  value={filters.userId}
                  onChange={(e) => handleFilterChange('userId', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  placeholder="Filter by user..."
                />
              </div>
              <div className="flex-1 min-w-32">
                <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                <select
                  value={filters.category}
                  onChange={(e) => handleFilterChange('category', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                >
                  <option value="">All categories</option>
                  {Object.keys(analytics.byCategory).map(category => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </div>
              <div className="flex-1 min-w-32">
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={filters.status}
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                >
                  <option value="">All statuses</option>
                  <option value="accepted">Accepted</option>
                  <option value="rejected">Rejected</option>
                  <option value="modified">Modified</option>
                </select>
              </div>
              <button
                onClick={clearFilters}
                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Clear
              </button>
            </div>
          </div>

          {/* History List */}
          <div className="space-y-2">
            {history.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No suggestions found matching the current filters.
              </div>
            ) : (
              history.map((suggestion) => (
                <div key={suggestion.id} className="bg-white p-4 rounded-lg border">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(suggestion.status)}`}>
                          {suggestion.status}
                        </span>
                        <span className="text-sm text-gray-500">{suggestion.category}</span>
                        <span className="text-sm text-gray-500">by {suggestion.userId}</span>
                      </div>
                      <div className="text-sm text-gray-900 mb-2">
                        {suggestion.title || 'Untitled Suggestion'}
                      </div>
                      <div className="text-sm text-gray-600 mb-2">
                        {suggestion.content}
                      </div>
                      {suggestion.rejectionReason && (
                        <div className="text-sm text-red-600 mb-2">
                          Rejection reason: {suggestion.rejectionReason}
                        </div>
                      )}
                      {suggestion.originalContent && suggestion.status === 'modified' && (
                        <div className="text-sm text-blue-600 mb-2">
                          Modified from: {suggestion.originalContent}
                        </div>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 ml-4">
                      <div>{new Date(suggestion.timestamp).toLocaleDateString()}</div>
                      <div>{new Date(suggestion.timestamp).toLocaleTimeString()}</div>
                      {suggestion.resolvedAt && (
                        <div className="mt-1">
                          Resolved: {new Date(suggestion.resolvedAt).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Active Suggestions Tab */}
      {activeTab === 'active' && (
        <div className="space-y-2">
          {suggestions.active.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No active suggestions.
            </div>
          ) : (
            suggestions.active.map((suggestion) => (
              <div key={suggestion.id} className="bg-white p-4 rounded-lg border">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(suggestion.status)}`}>
                        {suggestion.status}
                      </span>
                      <span className="text-sm text-gray-500">{suggestion.category}</span>
                      <span className="text-sm text-gray-500">by {suggestion.userId}</span>
                    </div>
                    <div className="text-sm text-gray-900 mb-2">
                      {suggestion.title || 'Untitled Suggestion'}
                    </div>
                    <div className="text-sm text-gray-600">
                      {suggestion.content}
                    </div>
                  </div>
                  <div className="text-xs text-gray-500 ml-4">
                    <div>{new Date(suggestion.timestamp).toLocaleDateString()}</div>
                    <div>{new Date(suggestion.timestamp).toLocaleTimeString()}</div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default SuggestionHistoryVisualization;