import { useState, useMemo, useEffect, useRef } from 'react';
import {
  REACTION_EMOJIS,
  STICKY_NOTE_COLORS,
  CONFESSION_PLACEHOLDERS,
  MAX_CONFESSION_LENGTH,
  MAX_CONFESSIONS_PER_HOUR
} from '../constants/icebreakers';

/**
 * פורמט תאריך יחסי ("לפני 3 דקות", "אתמול", וכו')
 */
function formatRelativeTime(dateStr) {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now - date;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'עכשיו';
  if (diffMin < 60) return `לפני ${diffMin} דק'`;
  if (diffHour < 24) return `לפני ${diffHour} שעות`;
  if (diffDay === 1) return 'אתמול';
  if (diffDay < 7) return `לפני ${diffDay} ימים`;
  return date.toLocaleDateString('he-IL');
}

/**
 * מחשב סה"כ ריאקציות על וידוי
 */
function getTotalReactions(reactions) {
  if (!reactions || typeof reactions !== 'object') return 0;
  return Object.values(reactions).reduce((sum, arr) => {
    return sum + (Array.isArray(arr) ? arr.length : 0);
  }, 0);
}

/**
 * Random rotation for sticky note effect
 */
function getCardRotation(index) {
  const rotations = [-2.5, 1.5, -1, 2, -1.8, 0.8, -2.2, 1.2, -0.5, 2.5];
  return rotations[index % rotations.length];
}

export default function ConfessionsCorner({
  currentUser,
  isAdmin,
  confessions,
  comments = {},
  onSubmitConfession,
  onToggleReaction,
  onDeleteConfession,
  onSubmitComment,
  onDeleteComment
}) {
  // ── Form state ──────────────────────────────────
  const [newText, setNewText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [formError, setFormError] = useState('');

  // ── Filter / Sort state ─────────────────────────
  const [sortBy, setSortBy] = useState('new'); // 'new' | 'popular'

  // ── Rate limit tracking ─────────────────────────
  const confessionTimesRef = useRef([]);
  const commentTimesRef = useRef([]);

  // ── Comments interaction state ──────────────────
  const [openComments, setOpenComments] = useState({});
  const [commentTexts, setCommentTexts] = useState({});
  const [submittingComments, setSubmittingComments] = useState({});
  const [commentErrors, setCommentErrors] = useState({});

  // ── Placeholder rotation ────────────────────────
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIdx(prev => (prev + 1) % CONFESSION_PLACEHOLDERS.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // ── Animated reaction tracking ──────────────────
  const [animatingReaction, setAnimatingReaction] = useState(null);

  // ── Filtered & Sorted confessions ───────────────
  const displayedConfessions = useMemo(() => {
    let sorted = confessions;

    // Sort
    if (sortBy === 'popular') {
      sorted = [...confessions].sort((a, b) =>
        getTotalReactions(b.reactions) - getTotalReactions(a.reactions)
      );
    }
    // 'new' is already the default order from DB

    return sorted;
  }, [confessions, sortBy]);

  // ── Confession Rate limit check ─────────────────
  const checkConfessionRateLimit = () => {
    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000;
    confessionTimesRef.current = confessionTimesRef.current.filter(t => t > oneHourAgo);
    return confessionTimesRef.current.length < MAX_CONFESSIONS_PER_HOUR;
  };

  // ── Comment Rate limit check ────────────────────
  const checkCommentRateLimit = () => {
    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000;
    commentTimesRef.current = commentTimesRef.current.filter(t => t > oneHourAgo);
    return commentTimesRef.current.length < 10; // עד 10 תגובות בשעה
  };

  // ── Confession Submit handler ───────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const trimmed = newText.trim();
    if (!trimmed) return;

    if (!checkConfessionRateLimit()) {
      setFormError(`ניתן לפרסם עד ${MAX_CONFESSIONS_PER_HOUR} וידויים בשעה ⏳`);
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmitConfession(trimmed, currentUser.id);
      confessionTimesRef.current.push(Date.now());
      setNewText('');
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (err) {
      setFormError('שגיאה בפרסום הוידוי. נסו שוב.');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Comment Submit handler ──────────────────────
  const handleCommentSubmit = async (e, confessionId) => {
    e.preventDefault();
    const text = (commentTexts[confessionId] || '').trim();
    if (!text) return;


    if (!checkCommentRateLimit()) {
      setCommentErrors(prev => ({
        ...prev,
        [confessionId]: 'הגעת למגבלת התגובות לשעה זו ⏳'
      }));
      return;
    }

    setSubmittingComments(prev => ({ ...prev, [confessionId]: true }));
    setCommentErrors(prev => ({ ...prev, [confessionId]: '' }));

    try {
      await onSubmitComment(confessionId, text, currentUser.id);
      commentTimesRef.current.push(Date.now());
      setCommentTexts(prev => ({ ...prev, [confessionId]: '' }));
    } catch (err) {
      setCommentErrors(prev => ({
        ...prev,
        [confessionId]: 'שגיאה בשליחת התגובה. נסו שוב.'
      }));
      console.error(err);
    } finally {
      setSubmittingComments(prev => ({ ...prev, [confessionId]: false }));
    }
  };

  // ── Reaction handler ────────────────────────────
  const handleReaction = (confessionId, emoji) => {
    if (!currentUser) return;
    setAnimatingReaction(`${confessionId}-${emoji}`);
    setTimeout(() => setAnimatingReaction(null), 400);
    onToggleReaction(confessionId, emoji, currentUser.id);
  };

  // ── Toggle Comments Section ─────────────────────
  const toggleComments = (confessionId) => {
    setOpenComments(prev => ({
      ...prev,
      [confessionId]: !prev[confessionId]
    }));
  };

  // ── Check if current user reacted ───────────────
  const hasUserReacted = (reactions, emoji) => {
    if (!currentUser || !reactions || !Array.isArray(reactions[emoji])) return false;
    return reactions[emoji].includes(currentUser.id);
  };

  // ── Character count state ───────────────────────
  const charCount = newText.length;
  const charCountColor = charCount < 200 ? 'var(--conf-text-secondary)' :
    charCount < 270 ? '#fbbf24' : '#ef4444';

  return (
    <section className="confessions-section" id="confessions">
      {/* ── Decorative background dots ── */}
      <div className="confessions-bg-dots" aria-hidden="true" />

      {/* ── Header ── */}
      <div className="confessions-header">
        <span className="confessions-header-icon">🤫</span>
        <div>
          <h2 className="confessions-title">פינת הווידויים</h2>
          <p className="confessions-subtitle">מה שקורה במחנה, נשאר... כאן בעילום שם!</p>
        </div>
        {confessions.length > 0 && (
          <span className="confessions-counter">{confessions.length} וידויים</span>
        )}
      </div>

      {/* ── Google Form Banner ── */}
      <div className="confessions-google-form-banner">
        <span className="banner-icon">📝</span>
        <div className="banner-content">
          <span className="banner-text">מעדיפים לכתוב באנונימיות דרך Google Forms?</span>
          <a
            href="https://forms.gle/z3qTRjiMCUtvP9QEA"
            target="_blank"
            rel="noopener noreferrer"
            className="banner-link"
          >
            לחצו כאן למעבר לטופס ↗
          </a>
        </div>
      </div>

      {/* ── Submission Form ── */}
      <form onSubmit={handleSubmit} className="confessions-form">
        <div className="confessions-textarea-wrapper">
          <textarea
            id="confession-input"
            value={newText}
            onChange={(e) => {
              setNewText(e.target.value);
              setFormError('');
            }}
            placeholder={CONFESSION_PLACEHOLDERS[placeholderIdx]}
            className="confessions-textarea"
            maxLength={MAX_CONFESSION_LENGTH}
            rows={3}
            required
          />
          <span className="confessions-char-count" style={{ color: charCountColor }}>
            {charCount}/{MAX_CONFESSION_LENGTH}
          </span>
        </div>

        {formError && (
          <div className="confessions-form-error">{formError}</div>
        )}

        <div className="confessions-form-actions">
          <button
            type="submit"
            disabled={isSubmitting || !newText.trim()}
            className={`confessions-submit-btn${isSubmitting ? ' btn-loading' : ''}`}
          >
            {isSubmitting ? 'שולח...' : 'פרסם בעילום שם 🚀'}
          </button>
          {showSuccess && (
            <span className="confessions-success">הוידוי פורסם! 🎉</span>
          )}
        </div>
      </form>

      {/* ── Sort Controls ── */}
      {confessions.length > 0 && (
        <div className="confessions-filters">
          <div className="confessions-sort-btns">
            <button
              className={`sort-btn ${sortBy === 'new' ? 'active' : ''}`}
              onClick={() => setSortBy('new')}
            >
              🕐 חדש
            </button>
            <button
              className={`sort-btn ${sortBy === 'popular' ? 'active' : ''}`}
              onClick={() => setSortBy('popular')}
            >
              🔥 פופולרי
            </button>
          </div>
        </div>
      )}

      {/* ── Confessions Grid ── */}
      <div className="confessions-grid">
        {displayedConfessions.length === 0 ? (
          <div className="confessions-empty">
            <span className="confessions-empty-icon">🕵️</span>
            <p>עדיין אין וידויים... תהיו הראשונים להתוודות!</p>
          </div>
        ) : (
          displayedConfessions.map((confession, index) => {
            const noteColor = STICKY_NOTE_COLORS[index % STICKY_NOTE_COLORS.length];
            const rotation = getCardRotation(index);
            const confComments = comments[confession.id] || [];

            return (
              <div key={confession.id} className="confession-card-wrapper">
                <article
                  className="confession-card"
                  style={{
                    '--card-bg': noteColor.bg,
                    '--card-border': noteColor.border,
                    '--card-rotation': `${rotation}deg`,
                    animationDelay: `${Math.min(index * 0.06, 0.6)}s`
                  }}
                >
                  {/* Confession Number */}
                  <span className="confession-number">#{confession.num}</span>

                  {/* Admin delete */}
                  {isAdmin && (
                    <button
                      className="confession-delete-btn"
                      onClick={() => onDeleteConfession(confession.id)}
                      title="מחק וידוי"
                    >
                      ✕
                    </button>
                  )}

                  {/* Text */}
                  <p className="confession-text">"{confession.text}"</p>

                  {/* Reactions & Comments */}
                  <div className="confession-reactions">
                    {REACTION_EMOJIS.map(emoji => {
                      const count = Array.isArray(confession.reactions?.[emoji])
                        ? confession.reactions[emoji].length
                        : 0;
                      const isActive = hasUserReacted(confession.reactions, emoji);
                      const isAnimating = animatingReaction === `${confession.id}-${emoji}`;

                      return (
                        <button
                          key={emoji}
                          className={`reaction-btn ${isActive ? 'active' : ''} ${isAnimating ? 'animating' : ''}`}
                          onClick={() => handleReaction(confession.id, emoji)}
                          title={emoji}
                        >
                          <span className="reaction-emoji">{emoji}</span>
                          {count > 0 && <span className="reaction-count">{count}</span>}
                        </button>
                      );
                    })}

                    {/* Comments Toggle */}
                    <button
                      className={`reaction-btn comment-toggle-btn ${openComments[confession.id] ? 'active' : ''}`}
                      onClick={() => toggleComments(confession.id)}
                      title="תגובות"
                    >
                      <span className="reaction-emoji">💬</span>
                      {confComments.length > 0 && <span className="reaction-count">{confComments.length}</span>}
                    </button>
                  </div>

                  {/* Date */}
                  <div className="confession-date">
                    {formatRelativeTime(confession.created_at)}
                  </div>

                  {/* Comments accordion drawer */}
                  {openComments[confession.id] && (
                    <div className="confession-comments-section">
                      <div className="comments-divider" />
                      
                      <div className="comments-list">
                        {confComments.length === 0 ? (
                          <p className="no-comments-msg">אין תגובות עדיין... תהיו הראשונים להגיב!</p>
                        ) : (
                          confComments.map(comment => (
                            <div key={comment.id} className="comment-item">
                              <div className="comment-bubble">
                                <p className="comment-text-content">{comment.text}</p>
                                <span className="comment-date">{formatRelativeTime(comment.created_at)}</span>
                                
                                {isAdmin && (
                                  <button
                                    className="comment-item-delete-btn"
                                    onClick={() => onDeleteComment(confession.id, comment.id)}
                                    title="מחק תגובה"
                                  >
                                    ✕
                                  </button>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      <form onSubmit={(e) => handleCommentSubmit(e, confession.id)} className="comment-form">
                        <input
                          type="text"
                          value={commentTexts[confession.id] || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCommentTexts(prev => ({ ...prev, [confession.id]: val }));
                            setCommentErrors(prev => ({ ...prev, [confession.id]: '' }));
                          }}
                          placeholder="כתבו תגובה אנונימית..."
                          maxLength={150}
                          required
                          className="comment-input"
                        />
                        <button
                          type="submit"
                          disabled={submittingComments[confession.id] || !(commentTexts[confession.id] || '').trim()}
                          className="comment-submit-btn"
                        >
                          {submittingComments[confession.id] ? '...' : '↩'}
                        </button>
                      </form>

                      {commentErrors[confession.id] && (
                        <div className="comment-error-msg">{commentErrors[confession.id]}</div>
                      )}
                    </div>
                  )}
                </article>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
