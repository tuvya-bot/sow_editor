import useSowStore from '../sowStore';

describe('SOW Store - Suggestion Tracking', () => {
  beforeEach(() => {
    // Reset store before each test
    useSowStore.getState().reset();
  });

  describe('addSuggestion', () => {
    it('should add a new suggestion to active suggestions', () => {
      const suggestion = {
        title: 'Test Suggestion',
        content: 'This is a test suggestion',
        category: 'improvement',
        sectionId: 'section1',
        userId: 'user1'
      };

      let store = useSowStore.getState();
      store.addSuggestion(suggestion);
      store = useSowStore.getState(); // Get fresh state

      expect(store.suggestions.active).toHaveLength(1);
      expect(store.suggestions.active[0]).toMatchObject({
        title: 'Test Suggestion',
        content: 'This is a test suggestion',
        category: 'improvement',
        sectionId: 'section1',
        userId: 'user1',
        status: 'pending'
      });
      expect(store.suggestions.active[0].id).toBeDefined();
      expect(store.suggestions.active[0].timestamp).toBeDefined();
    });

    it('should update analytics when adding suggestions', () => {
      const suggestion = {
        title: 'Test Suggestion',
        content: 'This is a test suggestion',
        category: 'improvement',
        sectionId: 'section1',
        userId: 'user1'
      };

      let store = useSowStore.getState();
      store.addSuggestion(suggestion);
      store = useSowStore.getState(); // Get fresh state

      expect(store.suggestions.analytics.totalSuggestions).toBe(1);
      expect(store.suggestions.analytics.byCategory.improvement.total).toBe(1);
      expect(store.suggestions.analytics.byUser.user1.total).toBe(1);
      expect(store.suggestions.analytics.bySection.section1.total).toBe(1);
    });

    it('should handle suggestions with default values', () => {
      const suggestion = {
        content: 'This is a test suggestion'
      };

      let store = useSowStore.getState();
      store.addSuggestion(suggestion);
      store = useSowStore.getState(); // Get fresh state

      expect(store.suggestions.active[0].userId).toBe('anonymous');
      expect(store.suggestions.active[0].category).toBe('general');
      expect(store.suggestions.active[0].status).toBe('pending');
    });
  });

  describe('acceptSuggestion', () => {
    it('should move suggestion from active to history when accepted', () => {
      const suggestion = {
        title: 'Test Suggestion',
        content: 'This is a test suggestion',
        category: 'improvement',
        sectionId: 'section1',
        userId: 'user1'
      };

      let store = useSowStore.getState();
      store.addSuggestion(suggestion);
      store = useSowStore.getState(); // Get fresh state
      const suggestionId = store.suggestions.active[0].id;

      store.acceptSuggestion(suggestionId, 'user2');
      store = useSowStore.getState(); // Get fresh state

      expect(store.suggestions.active).toHaveLength(0);
      expect(store.suggestions.history).toHaveLength(1);
      expect(store.suggestions.history[0].status).toBe('accepted');
      expect(store.suggestions.history[0].resolvedBy).toBe('user2');
      expect(store.suggestions.history[0].resolvedAt).toBeDefined();
    });

    it('should update analytics when accepting suggestions', () => {
      const suggestion = {
        title: 'Test Suggestion',
        content: 'This is a test suggestion',
        category: 'improvement',
        sectionId: 'section1',
        userId: 'user1'
      };

      let store = useSowStore.getState();
      store.addSuggestion(suggestion);
      store = useSowStore.getState(); // Get fresh state
      const suggestionId = store.suggestions.active[0].id;

      store.acceptSuggestion(suggestionId);
      store = useSowStore.getState(); // Get fresh state

      expect(store.suggestions.analytics.acceptedCount).toBe(1);
      expect(store.suggestions.analytics.acceptanceRate).toBe(100);
      expect(store.suggestions.analytics.byCategory.improvement.accepted).toBe(1);
      expect(store.suggestions.analytics.byUser.user1.accepted).toBe(1);
      expect(store.suggestions.analytics.bySection.section1.accepted).toBe(1);
    });

    it('should add change log entry when accepting suggestion', () => {
      const suggestion = {
        title: 'Test Suggestion',
        content: 'This is a test suggestion'
      };

      let store = useSowStore.getState();
      store.addSuggestion(suggestion);
      store = useSowStore.getState(); // Get fresh state
      const suggestionId = store.suggestions.active[0].id;
      const initialChangeLogLength = store.changeLog.length;

      store.acceptSuggestion(suggestionId, 'user2');
      store = useSowStore.getState(); // Get fresh state

      expect(store.changeLog).toHaveLength(initialChangeLogLength + 1);
      expect(store.changeLog[store.changeLog.length - 1].type).toBe('suggestion_accepted');
    });
  });

  describe('rejectSuggestion', () => {
    it('should move suggestion from active to history when rejected', () => {
      const suggestion = {
        title: 'Test Suggestion',
        content: 'This is a test suggestion',
        category: 'improvement',
        sectionId: 'section1',
        userId: 'user1'
      };

      let store = useSowStore.getState();
      store.addSuggestion(suggestion);
      store = useSowStore.getState(); // Get fresh state
      const suggestionId = store.suggestions.active[0].id;

      store.rejectSuggestion(suggestionId, 'Not relevant', 'user2');
      store = useSowStore.getState(); // Get fresh state

      expect(store.suggestions.active).toHaveLength(0);
      expect(store.suggestions.history).toHaveLength(1);
      expect(store.suggestions.history[0].status).toBe('rejected');
      expect(store.suggestions.history[0].rejectionReason).toBe('Not relevant');
      expect(store.suggestions.history[0].resolvedBy).toBe('user2');
    });

    it('should update analytics when rejecting suggestions', () => {
      const suggestion = {
        title: 'Test Suggestion',
        content: 'This is a test suggestion',
        category: 'improvement',
        sectionId: 'section1',
        userId: 'user1'
      };

      let store = useSowStore.getState();
      store.addSuggestion(suggestion);
      store = useSowStore.getState(); // Get fresh state
      const suggestionId = store.suggestions.active[0].id;

      store.rejectSuggestion(suggestionId, 'Not relevant');
      store = useSowStore.getState(); // Get fresh state

      expect(store.suggestions.analytics.rejectedCount).toBe(1);
      expect(store.suggestions.analytics.byCategory.improvement.rejected).toBe(1);
      expect(store.suggestions.analytics.byUser.user1.rejected).toBe(1);
      expect(store.suggestions.analytics.bySection.section1.rejected).toBe(1);
    });
  });

  describe('modifySuggestion', () => {
    it('should move suggestion from active to history when modified', () => {
      const suggestion = {
        title: 'Test Suggestion',
        content: 'Original content',
        category: 'improvement',
        sectionId: 'section1',
        userId: 'user1'
      };

      let store = useSowStore.getState();
      store.addSuggestion(suggestion);
      store = useSowStore.getState(); // Get fresh state
      const suggestionId = store.suggestions.active[0].id;

      store.modifySuggestion(suggestionId, 'Modified content', 'user2');
      store = useSowStore.getState(); // Get fresh state

      expect(store.suggestions.active).toHaveLength(0);
      expect(store.suggestions.history).toHaveLength(1);
      expect(store.suggestions.history[0].status).toBe('modified');
      expect(store.suggestions.history[0].originalContent).toBe('Original content');
      expect(store.suggestions.history[0].content).toBe('Modified content');
      expect(store.suggestions.history[0].resolvedBy).toBe('user2');
    });

    it('should update analytics when modifying suggestions', () => {
      const suggestion = {
        title: 'Test Suggestion',
        content: 'Original content',
        category: 'improvement',
        sectionId: 'section1',
        userId: 'user1'
      };

      let store = useSowStore.getState();
      store.addSuggestion(suggestion);
      store = useSowStore.getState(); // Get fresh state
      const suggestionId = store.suggestions.active[0].id;

      store.modifySuggestion(suggestionId, 'Modified content');
      store = useSowStore.getState(); // Get fresh state

      expect(store.suggestions.analytics.modifiedCount).toBe(1);
      expect(store.suggestions.analytics.byCategory.improvement.modified).toBe(1);
      expect(store.suggestions.analytics.byUser.user1.modified).toBe(1);
      expect(store.suggestions.analytics.bySection.section1.modified).toBe(1);
    });
  });

  describe('getSuggestionHistory', () => {
    beforeEach(() => {
      let store = useSowStore.getState();
      // Add and resolve multiple suggestions for testing
      store.addSuggestion({
        title: 'Suggestion 1',
        content: 'Content 1',
        category: 'improvement',
        sectionId: 'section1',
        userId: 'user1'
      });
      
      store.addSuggestion({
        title: 'Suggestion 2',
        content: 'Content 2',
        category: 'correction',
        sectionId: 'section2',
        userId: 'user2'
      });
      
      store = useSowStore.getState(); // Get fresh state
      const suggestions = [...store.suggestions.active];
      store.acceptSuggestion(suggestions[0].id, 'user1');
      store.rejectSuggestion(suggestions[0].id, 'Not needed', 'user2');
    });

    it('should return all history when no filters applied', () => {
      const store = useSowStore.getState();
      const history = store.getSuggestionHistory();
      expect(history).toHaveLength(2);
    });

    it('should filter by userId', () => {
      const store = useSowStore.getState();
      const history = store.getSuggestionHistory({ userId: 'user1' });
      expect(history).toHaveLength(1);
      expect(history[0].userId).toBe('user1');
    });

    it('should filter by status', () => {
      const store = useSowStore.getState();
      const history = store.getSuggestionHistory({ status: 'accepted' });
      expect(history).toHaveLength(1);
      expect(history[0].status).toBe('accepted');
    });

    it('should filter by category', () => {
      const store = useSowStore.getState();
      const history = store.getSuggestionHistory({ category: 'improvement' });
      expect(history).toHaveLength(1);
      expect(history[0].category).toBe('improvement');
    });
  });

  describe('getSuggestionAnalytics', () => {
    it('should return correct analytics', () => {
      let store = useSowStore.getState();
      store.addSuggestion({
        title: 'Suggestion 1',
        content: 'Content 1',
        category: 'improvement',
        userId: 'user1'
      });
      
      store.addSuggestion({
        title: 'Suggestion 2',
        content: 'Content 2',
        category: 'improvement',
        userId: 'user1'
      });
      
      store = useSowStore.getState(); // Get fresh state
      const suggestions = [...store.suggestions.active];
      store.acceptSuggestion(suggestions[0].id);
      store = useSowStore.getState(); // Get fresh state

      const analytics = store.getSuggestionAnalytics();
      
      expect(analytics.totalSuggestions).toBe(2);
      expect(analytics.acceptedCount).toBe(1);
      expect(analytics.acceptanceRate).toBe(50);
      expect(analytics.activeSuggestions).toBe(1);
      expect(analytics.historicalSuggestions).toBe(1);
    });
  });

  describe('clearSuggestionHistory', () => {
    it('should clear history and reset analytics', () => {
      let store = useSowStore.getState();
      store.addSuggestion({
        title: 'Suggestion 1',
        content: 'Content 1'
      });
      
      store = useSowStore.getState(); // Get fresh state
      const suggestionId = store.suggestions.active[0].id;
      store.acceptSuggestion(suggestionId);
      store.clearSuggestionHistory();
      store = useSowStore.getState(); // Get fresh state

      expect(store.suggestions.history).toHaveLength(0);
      expect(store.suggestions.analytics.acceptedCount).toBe(0);
      expect(store.suggestions.analytics.totalSuggestions).toBe(0);
    });
  });
});