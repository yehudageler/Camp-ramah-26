import { useState, useCallback } from 'react';
import { dataService } from '../lib/dataService';

/**
 * Hook לניהול וידויים אנונימיים ותגובותיהם.
 */
export function useConfessions() {
  const [confessions, setConfessions] = useState([]);
  const [pendingConfessions, setPendingConfessions] = useState([]);
  const [comments, setComments] = useState({});
  const [loadingConfessions, setLoadingConfessions] = useState(false);

  /**
   * טעינת הווידויים המאושרים והתגובות
   */
  const loadConfessions = useCallback(async () => {
    setLoadingConfessions(true);
    try {
      const [confList, commList] = await Promise.all([
        dataService.loadConfessions(),
        dataService.loadConfessionComments()
      ]);
      setConfessions(confList);

      // איגוד תגובות לפי confession_id
      const grouped = {};
      commList.forEach(c => {
        if (!grouped[c.confession_id]) {
          grouped[c.confession_id] = [];
        }
        grouped[c.confession_id].push(c);
      });
      setComments(grouped);
    } catch (err) {
      console.error("Error loading confessions and comments:", err);
    } finally {
      setLoadingConfessions(false);
    }
  }, []);

  /**
   * טעינת הווידויים הממתינים (אדמין בלבד)
   */
  const loadPendingConfessions = useCallback(async () => {
    try {
      const data = await dataService.loadPendingConfessions();
      setPendingConfessions(data);
    } catch (err) {
      console.error("Error loading pending confessions:", err);
    }
  }, []);

  /**
   * שליחת וידוי חדש (נכנס למצב ממתין כברירת מחדל)
   */
  const handleSubmitConfession = useCallback(async (text, userId) => {
    try {
      const newConfession = await dataService.insertConfession(userId, text);
      if (newConfession) {
        setPendingConfessions(prev => [newConfession, ...prev]);
      }
      return newConfession;
    } catch (err) {
      console.error("Error submitting confession:", err);
      throw err;
    }
  }, []);

  /**
   * אישור וידוי (אדמין בלבד)
   */
  const handleApproveConfession = useCallback(async (confessionId) => {
    try {
      const approved = await dataService.approveConfession(confessionId);
      if (approved) {
        setPendingConfessions(prev => prev.filter(c => c.id !== confessionId));
        setConfessions(prev => [approved, ...prev]);
      }
      return approved;
    } catch (err) {
      console.error("Error approving confession:", err);
      throw err;
    }
  }, []);

  /**
   * Toggle ריאקציה על וידוי
   */
  const handleToggleReaction = useCallback(async (confessionId, emoji, userId) => {
    try {
      const updatedConfession = await dataService.toggleConfessionReaction(confessionId, emoji, userId);
      if (updatedConfession) {
        setConfessions(prev =>
          prev.map(c => c.id === confessionId ? updatedConfession : c)
        );
      }
    } catch (err) {
      console.error("Error toggling reaction:", err);
    }
  }, []);

  /**
   * מחיקת וידוי (אדמין בלבד)
   */
  const handleDeleteConfession = useCallback(async (confessionId) => {
    try {
      await dataService.deleteConfession(confessionId);
      setConfessions(prev => prev.filter(c => c.id !== confessionId));
      setPendingConfessions(prev => prev.filter(c => c.id !== confessionId));
      // מחיקת תגובות של וידוי שנמחק מה-state
      setComments(prev => {
        const next = { ...prev };
        delete next[confessionId];
        return next;
      });
    } catch (err) {
      console.error("Error deleting confession:", err);
      throw err;
    }
  }, []);

  /**
   * שליחת תגובה חדשה לוידוי
   */
  const handleSubmitComment = useCallback(async (confessionId, text, userId) => {
    try {
      const newComment = await dataService.insertConfessionComment(confessionId, userId, text);
      if (newComment) {
        setComments(prev => ({
          ...prev,
          [confessionId]: [...(prev[confessionId] || []), newComment]
        }));
      }
      return newComment;
    } catch (err) {
      console.error("Error submitting comment:", err);
      throw err;
    }
  }, []);

  /**
   * מחיקת תגובה לוידוי (אדמין בלבד)
   */
  const handleDeleteComment = useCallback(async (confessionId, commentId) => {
    try {
      await dataService.deleteConfessionComment(commentId);
      setComments(prev => ({
        ...prev,
        [confessionId]: (prev[confessionId] || []).filter(c => c.id !== commentId)
      }));
    } catch (err) {
      console.error("Error deleting comment:", err);
      throw err;
    }
  }, []);

  const resetConfessions = useCallback(() => {
    setConfessions([]);
    setPendingConfessions([]);
    setComments({});
  }, []);

  return {
    confessions,
    pendingConfessions,
    comments,
    loadingConfessions,
    loadConfessions,
    loadPendingConfessions,
    handleSubmitConfession,
    handleApproveConfession,
    handleToggleReaction,
    handleDeleteConfession,
    handleSubmitComment,
    handleDeleteComment,
    resetConfessions
  };
}
