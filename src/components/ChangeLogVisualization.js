/**
 * ChangeLogVisualization - Component for visualizing and filtering change logs
 */

import React, { useState, useEffect, useMemo } from 'react';
import './ChangeLogVisualization.css';

const ChangeLogVisualization = ({ 
  sessionId, 
  changeLogService, 
  onEntrySelect,
  className = '' 
}) => {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    action: '',
    userId: '',
    sectionId: '',
    startDate: '',
    endDate: ''
  });
  const [statistics, setStatistics] = useState(null);
  const [viewMode, setViewMode] = useState('list'); // 'list', 'timeline', 'stats'

  // Load change log entries
  useEffect(() => {
    if (!sessionId || !changeLogService) return;

    const loadEntries = async () => {
      setLoading(true);
      setError(null);
      
      try {
        const [entriesData, statsData] = await Promise.all([
          changeLogService.getChangeLog(sessionId, filters),
          changeLogService.getChangeStatistics(sessionId)
        ]);
        
        setEntries(entriesData);
        setStatistics(statsData);
      } catch (err) {
        setError(err.message);
        console.error('Failed to load change log:', err);
      } finally {
        setLoading(false);
      }
    };

    loadEntries();
  }, [sessionId, changeLogService, filters]);

  // Listen for new changes
  useEffect(() => {
    if (!changeLogService) return;

    const handleNewChange = (event, entry) => {
      if (event === 'change-logged' && entry.sessionId === sessionId) {
        setEntries(prev => [...prev, entry]);
      }
    };

    changeLogService.addListener(handleNewChange);
    
    return () => {
      changeLogService.removeListener(handleNewChange);
    };
  }, [changeLogService, sessionId]);

  // Filtered and sorted entries
  const processedEntries = useMemo(() => {
    return entries.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }, [entries]);

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const clearFilters = () => {
    setFilters({
      action: '',
      userId: '',
      sectionId: '',
      startDate: '',
      endDate: ''
    });
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleString();
  };

  const getActionIcon = (action) => {
    const icons = {
      create: '➕',
      edit: '✏️',
      delete: '🗑️',
      accept: '✅',
      reject: '❌',
      undo: '↶',
      redo: '↷'
    };
    return icons[action] || '📝';
  };

  const getActionColor = (action) => {
    const colors = {
      create: '#28a745',
      edit: '#007bff',
      delete: '#dc3545',
      accept: '#28a745',
      reject: '#dc3545',
      undo: '#6c757d',
      redo: '#6c757d'
    };
    return colors[action] || '#6c757d';
  };

  const renderFilters = () => (
    <div className="change-log-filters">
      <div className="filter-row">
        <select
          value={filters.action}
          onChange={(e) => handleFilterChange('action', e.target.value)}
          className="filter-select"
        >
          <option value="">All Actions</option>
          <option value="create">Create</option>
          <option value="edit">Edit</option>
          <option value="delete">Delete</option>
          <option value="accept">Accept</option>
          <option value="reject">Reject</option>
          <option value="undo">Undo</option>
          <option value="redo">Redo</option>
        </select>

        <input
          type="text"
          placeholder="User ID"
          value={filters.userId}
          onChange={(e) => handleFilterChange('userId', e.target.value)}
          className="filter-input"
        />

        <input
          type="text"
          placeholder="Section ID"
          value={filters.sectionId}
          onChange={(e) => handleFilterChange('sectionId', e.target.value)}
          className="filter-input"
        />
      </div>

      <div className="filter-row">
        <input
          type="datetime-local"
          value={filters.startDate}
          onChange={(e) => handleFilterChange('startDate', e.target.value)}
          className="filter-input"
          placeholder="Start Date"
        />

        <input
          type="datetime-local"
          value={filters.endDate}
          onChange={(e) => handleFilterChange('endDate', e.target.value)}
          className="filter-input"
          placeholder="End Date"
        />

        <button onClick={clearFilters} className="clear-filters-btn">
          Clear Filters
        </button>
      </div>
    </div>
  );

  const renderStatistics = () => {
    if (!statistics) return null;

    return (
      <div className="change-log-statistics">
        <div className="stats-grid">
          <div className="stat-card">
            <h4>Total Changes</h4>
            <div className="stat-value">{statistics.totalChanges}</div>
          </div>

          <div className="stat-card">
            <h4>Actions</h4>
            <div className="stat-breakdown">
              {Object.entries(statistics.changesByAction).map(([action, count]) => (
                <div key={action} className="stat-item">
                  <span className="stat-label">
                    {getActionIcon(action)} {action}
                  </span>
                  <span className="stat-count">{count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="stat-card">
            <h4>Users</h4>
            <div className="stat-breakdown">
              {Object.entries(statistics.changesByUser).map(([userId, count]) => (
                <div key={userId} className="stat-item">
                  <span className="stat-label">{userId}</span>
                  <span className="stat-count">{count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="stat-card">
            <h4>Sections</h4>
            <div className="stat-breakdown">
              {Object.entries(statistics.changesBySection).map(([sectionId, count]) => (
                <div key={sectionId} className="stat-item">
                  <span className="stat-label">{sectionId}</span>
                  <span className="stat-count">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderListView = () => (
    <div className="change-log-list">
      {processedEntries.map((entry) => (
        <div
          key={entry.id}
          className="change-log-entry"
          onClick={() => onEntrySelect && onEntrySelect(entry)}
        >
          <div className="entry-header">
            <span 
              className="entry-action"
              style={{ color: getActionColor(entry.action) }}
            >
              {getActionIcon(entry.action)} {entry.action}
            </span>
            <span className="entry-timestamp">
              {formatTimestamp(entry.timestamp)}
            </span>
          </div>

          <div className="entry-details">
            <div className="entry-meta">
              <span className="entry-user">User: {entry.userId}</span>
              {entry.sectionId && (
                <span className="entry-section">Section: {entry.sectionId}</span>
              )}
            </div>

            {entry.before && entry.after && (
              <div className="entry-changes">
                <div className="change-before">
                  <strong>Before:</strong>
                  <pre>{JSON.stringify(entry.before, null, 2)}</pre>
                </div>
                <div className="change-after">
                  <strong>After:</strong>
                  <pre>{JSON.stringify(entry.after, null, 2)}</pre>
                </div>
              </div>
            )}

            {entry.metadata && Object.keys(entry.metadata).length > 0 && (
              <div className="entry-metadata">
                <strong>Metadata:</strong>
                <pre>{JSON.stringify(entry.metadata, null, 2)}</pre>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );

  const renderTimelineView = () => (
    <div className="change-log-timeline">
      {processedEntries.map((entry, index) => (
        <div key={entry.id} className="timeline-entry">
          <div className="timeline-marker" style={{ backgroundColor: getActionColor(entry.action) }}>
            {getActionIcon(entry.action)}
          </div>
          <div className="timeline-content">
            <div className="timeline-header">
              <span className="timeline-action">{entry.action}</span>
              <span className="timeline-time">{formatTimestamp(entry.timestamp)}</span>
            </div>
            <div className="timeline-details">
              <span>User: {entry.userId}</span>
              {entry.sectionId && <span>Section: {entry.sectionId}</span>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  if (loading) {
    return (
      <div className={`change-log-visualization loading ${className}`}>
        <div className="loading-spinner">Loading change log...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`change-log-visualization error ${className}`}>
        <div className="error-message">Error: {error}</div>
      </div>
    );
  }

  return (
    <div className={`change-log-visualization ${className}`}>
      <div className="change-log-header">
        <h3>Change Log</h3>
        <div className="view-mode-selector">
          <button
            className={viewMode === 'list' ? 'active' : ''}
            onClick={() => setViewMode('list')}
          >
            List
          </button>
          <button
            className={viewMode === 'timeline' ? 'active' : ''}
            onClick={() => setViewMode('timeline')}
          >
            Timeline
          </button>
          <button
            className={viewMode === 'stats' ? 'active' : ''}
            onClick={() => setViewMode('stats')}
          >
            Statistics
          </button>
        </div>
      </div>

      {renderFilters()}

      <div className="change-log-content">
        {viewMode === 'list' && renderListView()}
        {viewMode === 'timeline' && renderTimelineView()}
        {viewMode === 'stats' && renderStatistics()}
      </div>

      {processedEntries.length === 0 && (
        <div className="no-entries">
          No change log entries found for the current filters.
        </div>
      )}
    </div>
  );
};

export default ChangeLogVisualization;