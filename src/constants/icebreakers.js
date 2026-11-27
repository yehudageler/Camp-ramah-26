/**
 * אמוג'י ריאקציות זמינות
 */
export const REACTION_EMOJIS = ['😂', '🔥', '😮', '❤️'];

/**
 * צבעי פתקים דביקים – מסתובבים על הכרטיסים
 */
export const STICKY_NOTE_COLORS = [
  { bg: '#fef9c3', border: '#fbbf24' },  // צהוב
  { bg: '#dcfce7', border: '#4ade80' },  // ירוק
  { bg: '#dbeafe', border: '#60a5fa' },  // כחול
  { bg: '#fce7f3', border: '#f472b6' },  // ורוד
  { bg: '#fed7aa', border: '#fb923c' },  // כתום
  { bg: '#e9d5ff', border: '#a78bfa' },  // סגול
];

/**
 * Placeholder texts שמתחלפים ב-textarea
 */
export const CONFESSION_PLACEHOLDERS = [
  'יש לך וידוי מצחיק? פאדיחה מהמחנה? שתפו כאן...',
  'מה הדבר הכי מביך שקרה לכם במחנה?',
  'סוד שאף אחד לא יודע עליכם...',
  'משהו שתמיד רציתם להגיד אבל לא העזתם...',
  'הרגע הכי מצחיק שלכם מהקיץ...',
];

/**
 * Max characters for confession text
 */
export const MAX_CONFESSION_LENGTH = 300;

/**
 * Rate limit: max confessions per hour per user
 */
export const MAX_CONFESSIONS_PER_HOUR = 3;
