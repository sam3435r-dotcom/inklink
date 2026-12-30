import { type BoardTheme } from '../types';
import { isDarkBoard } from './whiteboardRenderer';

export type StoryIconKind =
  | 'stat'
  | 'football'
  | 'trophy'
  | 'flame'
  | 'bolt'
  | 'trendUp'
  | 'trendDown'
  | 'heart'
  | 'brain'
  | 'bulb'
  | 'clock'
  | 'target'
  | 'phone'
  | 'money'
  | 'megaphone'
  | 'crown'
  | 'warning'
  | 'check'
  | 'shield'
  | 'star'
  | 'question'
  | 'burst'
  | 'chat'
  | 'user';

export interface StoryBeat {
  id: string;
  label: string;
  icon: StoryIconKind;
  /** Normalized progress in scene [0..1] when this beat pops in */
  triggerAt: number;
  /** Anchor coordinate inside the 800x450 whiteboard viewBox */
  x: number;
  y: number;
  /** Slight hand-drawn tilt in radians */
  tilt: number;
  isAccent: boolean;
}

interface KeywordRule {
  icon: StoryIconKind;
  words: string[];
  accent?: boolean;
}

const KEYWORD_RULES: KeywordRule[] = [
  { icon: 'football', words: ['football', 'soccer', 'ball', 'goal', 'goals', 'match', 'pitch', 'striker', 'penalty', 'offside', 'var', 'referee', 'keeper', 'player', 'transfer', 'league', 'stadium'], accent: true },
  { icon: 'trophy', words: ['trophy', 'winner', 'win', 'won', 'champion', 'championship', 'cup', 'medal', 'title', 'victory', 'record', 'best', 'goat'], accent: true },
  { icon: 'flame', words: ['fire', 'hot', 'viral', 'trending', 'crazy', 'insane', 'wild', 'intense', 'passion', 'burn', 'boom'], accent: true },
  { icon: 'bolt', words: ['fast', 'speed', 'instant', 'quick', 'shock', 'sudden', 'power', 'energy', 'electric', 'boost', 'snap'], accent: true },
  { icon: 'trendUp', words: ['grow', 'growth', 'grew', 'rise', 'rose', 'climb', 'increase', 'skyrocket', 'double', 'triple', 'build', 'scale', 'followers', 'views', 'subscribers', 'viral'], accent: true },
  { icon: 'trendDown', words: ['drop', 'dropped', 'fall', 'fell', 'crash', 'decline', 'lose', 'lost', 'loss', 'fail', 'failed', 'quit', 'stop', 'down'], accent: true },
  { icon: 'money', words: ['money', 'cash', 'dollar', 'dollars', 'paid', 'pay', 'profit', 'revenue', 'income', 'rich', 'wealth', 'price', 'cost', 'million', 'billion', 'sell', 'sales', 'business'], accent: true },
  { icon: 'phone', words: ['phone', 'app', 'twitter', 'social', 'post', 'posting', 'reply', 'replying', 'scroll', 'scrolling', 'screen', 'feed', 'online', 'mobile', 'dm', 'text', 'tweet', 'video', 'youtube'], accent: false },
  { icon: 'chat', words: ['talk', 'talking', 'conversation', 'debate', 'opinion', 'opinions', 'argue', 'comment', 'comments', 'message', 'whisper', 'say', 'said', 'story'], accent: false },
  { icon: 'brain', words: ['brain', 'mind', 'think', 'thinking', 'thought', 'thoughts', 'psychology', 'focus', 'attention', 'habit', 'memory', 'learn', 'smart', 'clever', 'mental'], accent: true },
  { icon: 'bulb', words: ['idea', 'secret', 'hack', 'tip', 'trick', 'truth', 'reason', 'why', 'discover', 'realize', 'insight', 'lesson', 'learn', 'plan', 'tactics'], accent: true },
  { icon: 'clock', words: ['time', 'hour', 'hours', 'minute', 'minutes', 'second', 'seconds', 'day', 'days', 'week', 'weeks', 'month', 'year', 'years', 'daily', 'forever', 'wait', 'late', 'early', 'always', '24/7'], accent: false },
  { icon: 'target', words: ['target', 'aim', 'focus', 'strategy', 'result', 'results', 'mission', 'purpose', 'exact', 'right', 'accuracy', 'score'], accent: true },
  { icon: 'heart', words: ['love', 'heart', 'fan', 'fans', 'care', 'feel', 'feeling', 'emotion', 'trust', 'support', 'loyalty', 'health', 'happy'], accent: true },
  { icon: 'crown', words: ['king', 'queen', 'boss', 'leader', 'top', 'elite', 'legend', 'biggest', 'greatest', 'master', 'number one'], accent: true },
  { icon: 'warning', words: ['warning', 'mistake', 'wrong', 'danger', 'risk', 'trap', 'problem', 'issue', 'broken', 'never', 'avoid', 'beware', 'crisis', 'scam'], accent: true },
  { icon: 'shield', words: ['safe', 'protect', 'defense', 'defend', 'defender', 'defenders', 'guard', 'security', 'rule', 'rules', 'block', 'strong'], accent: false },
  { icon: 'check', words: ['yes', 'done', 'proven', 'fixed', 'works', 'easy', 'simple', 'true', 'correct', 'ready', 'confirmed', 'verified', 'success'], accent: true },
  { icon: 'megaphone', words: ['announce', 'breaking', 'news', 'shout', 'loud', 'everyone', 'world', 'millions', 'audience', 'crowd', 'hype', 'buzz'], accent: true },
  { icon: 'star', words: ['star', 'amazing', 'special', 'magic', 'dream', 'highlight', 'wow', 'epic', 'bright', 'shine', 'talent'], accent: true },
  { icon: 'user', words: ['guy', 'man', 'woman', 'person', 'people', 'coach', 'manager', 'team', 'friend', 'everyone', 'someone', 'creator', 'me', 'myself'], accent: false },
];

// Perimeter anchor slots around the 800x450 stage so callouts frame the hero drawing
// without covering the center subject, top textCue (y < 58), or bottom captions (y > 372).
const SLOT_POSITIONS: Array<{ x: number; y: number; tilt: number }> = [
  { x: 108, y: 122, tilt: -0.06 },
  { x: 692, y: 122, tilt: 0.05 },
  { x: 96, y: 222, tilt: 0.04 },
  { x: 704, y: 222, tilt: -0.05 },
  { x: 112, y: 318, tilt: -0.04 },
  { x: 688, y: 318, tilt: 0.05 },
];

const beatCache = new Map<string, StoryBeat[]>();

function normalizeWord(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9/$%+]/g, '');
}

function formatBeatLabel(raw: string): string {
  const cleaned = raw
    .replace(/^[("'[\s]+|[)"'\].,;:]+$/g, '')
    .trim()
    .toUpperCase();
  if (cleaned.length <= 13) return cleaned;
  return cleaned.slice(0, 12) + '…';
}

/**
 * Parses scene narration into timed visual story beats synced to exact word positions.
 */
export function extractStoryBeats(narration: string, maxBeats = 4): StoryBeat[] {
  const trimmed = narration.trim();
  if (!trimmed) return [];
  const cacheKey = `${maxBeats}:${trimmed}`;
  const cached = beatCache.get(cacheKey);
  if (cached) return cached;

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length < 3) {
    beatCache.set(cacheKey, []);
    return [];
  }

  const candidates: Array<{
    wordIdx: number;
    label: string;
    icon: StoryIconKind;
    isAccent: boolean;
    priority: number;
  }> = [];
  const usedKeys = new Set<string>();

  for (let i = 0; i < words.length; i++) {
    const raw = words[i];
    const norm = normalizeWord(raw);
    if (!norm || norm.length < 2) continue;

    // 1. High-priority numbers / stats / money / percentages (e.g., 12,500+, 90%, $100, 24/7)
    if (/\d/.test(norm) && !usedKeys.has(`stat:${norm}`)) {
      usedKeys.add(`stat:${norm}`);
      candidates.push({
        wordIdx: i,
        label: formatBeatLabel(raw),
        icon: 'stat',
        isAccent: true,
        priority: 100,
      });
      continue;
    }

    // 2. Question / exclamation emphasis
    if (raw.includes('?') && norm.length >= 3 && !usedKeys.has(`q:${norm}`)) {
      usedKeys.add(`q:${norm}`);
      candidates.push({
        wordIdx: i,
        label: formatBeatLabel(raw),
        icon: 'question',
        isAccent: true,
        priority: 82,
      });
      continue;
    }
    if (raw.includes('!') && norm.length >= 3 && !usedKeys.has(`b:${norm}`)) {
      usedKeys.add(`b:${norm}`);
      candidates.push({
        wordIdx: i,
        label: formatBeatLabel(raw),
        icon: 'burst',
        isAccent: true,
        priority: 80,
      });
      continue;
    }

    // 3. Domain & storytelling keyword icons
    for (const rule of KEYWORD_RULES) {
      if (rule.words.includes(norm) && !usedKeys.has(`icon:${rule.icon}`)) {
        usedKeys.add(`icon:${rule.icon}`);
        candidates.push({
          wordIdx: i,
          label: formatBeatLabel(raw),
          icon: rule.icon,
          isAccent: rule.accent ?? true,
          priority: rule.accent ? 70 : 58,
        });
        break;
      }
    }
  }

  // Spread selected beats nicely across the caption timeline
  const picked: typeof candidates = [];
  const sortedByPrio = [...candidates].sort((a, b) => b.priority - a.priority || a.wordIdx - b.wordIdx);
  const minGapWords = Math.max(2, Math.floor(words.length / (maxBeats + 1.5)));

  for (const cand of sortedByPrio) {
    if (picked.length >= maxBeats) break;
    const tooClose = picked.some((p) => Math.abs(p.wordIdx - cand.wordIdx) < minGapWords);
    if (!tooClose) picked.push(cand);
  }
  picked.sort((a, b) => a.wordIdx - b.wordIdx);

  const beats: StoryBeat[] = picked.map((p, idx) => {
    const slot = SLOT_POSITIONS[idx % SLOT_POSITIONS.length];
    const wordFrac = p.wordIdx / Math.max(1, words.length - 1);
    const triggerAt = Math.max(0.08, Math.min(0.84, 0.08 + wordFrac * 0.72));
    return {
      id: `${idx}-${p.wordIdx}-${p.icon}`,
      label: p.label,
      icon: p.icon,
      triggerAt,
      x: slot.x,
      y: slot.y,
      tilt: slot.tilt,
      isAccent: p.isAccent,
    };
  });

  if (beatCache.size > 120) beatCache.clear();
  beatCache.set(cacheKey, beats);
  return beats;
}

/**
 * Elastic spring overshoot curve: 0 -> ~1.12 -> 1.0 for crisp animated pop-in.
 */
function springPop(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  if (c === 0) return 0;
  if (c === 1) return 1;
  return 1 + Math.pow(2, -9 * c) * Math.sin((c * 9 - 0.75) * ((2 * Math.PI) / 3)) * 0.35;
}

/**
 * Draws a crisp minimal hand-drawn icon centered at (0, 0) within roughly [-12..12].
 */
function drawStoryIcon(
  ctx: CanvasRenderingContext2D,
  icon: StoryIconKind,
  strokeCol: string,
  accentCol: string
): void {
  ctx.save();
  ctx.strokeStyle = strokeCol;
  ctx.fillStyle = accentCol;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (icon) {
    case 'football': {
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -4.5);
      ctx.lineTo(4.2, -1.4);
      ctx.lineTo(2.6, 3.6);
      ctx.lineTo(-2.6, 3.6);
      ctx.lineTo(-4.2, -1.4);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'trophy': {
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(6, -8);
      ctx.quadraticCurveTo(6, 2, 0, 3);
      ctx.quadraticCurveTo(-6, 2, -6, -8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 3);
      ctx.lineTo(0, 8);
      ctx.moveTo(-5, 8);
      ctx.lineTo(5, 8);
      ctx.stroke();
      ctx.strokeStyle = accentCol;
      ctx.beginPath();
      ctx.arc(-6.5, -4, 2.5, Math.PI * 0.4, Math.PI * 1.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6.5, -4, 2.5, -Math.PI * 0.4, Math.PI * 0.6);
      ctx.stroke();
      break;
    }
    case 'flame': {
      ctx.strokeStyle = accentCol;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.quadraticCurveTo(9, -1, 5.5, 6);
      ctx.quadraticCurveTo(0, 10, -5.5, 6);
      ctx.quadraticCurveTo(-9, 0, -2, -3);
      ctx.quadraticCurveTo(-1, -6, 0, -9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'bolt': {
      ctx.strokeStyle = accentCol;
      ctx.beginPath();
      ctx.moveTo(2, -9);
      ctx.lineTo(-5, 1);
      ctx.lineTo(0, 1);
      ctx.lineTo(-2, 9);
      ctx.lineTo(5, -1);
      ctx.lineTo(0, -1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'trendUp': {
      ctx.strokeStyle = accentCol;
      ctx.beginPath();
      ctx.moveTo(-8, 6);
      ctx.lineTo(-2, 0);
      ctx.lineTo(2, 3);
      ctx.lineTo(8, -6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3, -6);
      ctx.lineTo(8, -6);
      ctx.lineTo(8, -1);
      ctx.stroke();
      break;
    }
    case 'trendDown': {
      ctx.strokeStyle = accentCol;
      ctx.beginPath();
      ctx.moveTo(-8, -6);
      ctx.lineTo(-2, 0);
      ctx.lineTo(2, -3);
      ctx.lineTo(8, 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3, 6);
      ctx.lineTo(8, 6);
      ctx.lineTo(8, 1);
      ctx.stroke();
      break;
    }
    case 'heart': {
      ctx.strokeStyle = accentCol;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.bezierCurveTo(-10, 1, -10, -8, -4, -8);
      ctx.bezierCurveTo(-1.5, -8, 0, -5.5, 0, -4);
      ctx.bezierCurveTo(0, -5.5, 1.5, -8, 4, -8);
      ctx.bezierCurveTo(10, -8, 10, 1, 0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'brain': {
      ctx.beginPath();
      ctx.arc(-3.5, -2, 5, Math.PI * 0.5, Math.PI * 1.6);
      ctx.arc(3.5, -2, 5, -Math.PI * 0.6, Math.PI * 0.5);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(0, 4);
      ctx.stroke();
      break;
    }
    case 'bulb': {
      ctx.beginPath();
      ctx.arc(0, -2.5, 6, Math.PI * 0.72, Math.PI * 2.28);
      ctx.lineTo(3, 5);
      ctx.lineTo(-3, 5);
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = accentCol;
      ctx.beginPath();
      ctx.moveTo(-2.5, 8.5);
      ctx.lineTo(2.5, 8.5);
      ctx.moveTo(0, -11);
      ctx.lineTo(0, -9.5);
      ctx.moveTo(8.5, -4);
      ctx.lineTo(10, -5);
      ctx.moveTo(-8.5, -4);
      ctx.lineTo(-10, -5);
      ctx.stroke();
      break;
    }
    case 'clock': {
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = accentCol;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(0, 0);
      ctx.lineTo(4.5, 2.5);
      ctx.stroke();
      break;
    }
    case 'target': {
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = accentCol;
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'phone': {
      ctx.beginPath();
      ctx.roundRect(-5.5, -9, 11, 18, 2.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-2.5, 6);
      ctx.lineTo(2.5, 6);
      ctx.stroke();
      break;
    }
    case 'money': {
      ctx.strokeStyle = accentCol;
      ctx.font = '700 17px "Patrick Hand", "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 1);
      break;
    }
    case 'megaphone': {
      ctx.beginPath();
      ctx.moveTo(-7, -2);
      ctx.lineTo(4, -7);
      ctx.lineTo(4, 7);
      ctx.lineTo(-7, 2);
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = accentCol;
      ctx.beginPath();
      ctx.moveTo(7, -3);
      ctx.lineTo(10, -5);
      ctx.moveTo(7, 2);
      ctx.lineTo(10, 4);
      ctx.stroke();
      break;
    }
    case 'crown': {
      ctx.strokeStyle = accentCol;
      ctx.beginPath();
      ctx.moveTo(-8, 6);
      ctx.lineTo(-9, -4);
      ctx.lineTo(-3, 1);
      ctx.lineTo(0, -7);
      ctx.lineTo(3, 1);
      ctx.lineTo(9, -4);
      ctx.lineTo(8, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'warning': {
      ctx.strokeStyle = accentCol;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(9, 7);
      ctx.lineTo(-9, 7);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(0, 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 4.7, 1.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'check': {
      ctx.strokeStyle = accentCol;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-7, 1);
      ctx.lineTo(-2, 6);
      ctx.lineTo(8, -6);
      ctx.stroke();
      break;
    }
    case 'shield': {
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(8, -5);
      ctx.quadraticCurveTo(8, 4, 0, 9);
      ctx.quadraticCurveTo(-8, 4, -8, -5);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'star': {
      ctx.strokeStyle = accentCol;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? 9 : 4;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'question': {
      ctx.fillStyle = accentCol;
      ctx.font = '700 18px "Patrick Hand", "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 1);
      break;
    }
    case 'burst': {
      ctx.fillStyle = accentCol;
      ctx.font = '700 18px "Patrick Hand", "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 1);
      break;
    }
    case 'chat': {
      ctx.beginPath();
      ctx.roundRect(-8, -6.5, 16, 11, 3.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, 4.5);
      ctx.lineTo(-6, 8.5);
      ctx.lineTo(0, 4.5);
      ctx.stroke();
      break;
    }
    case 'stat': {
      ctx.strokeStyle = accentCol;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-3.5, 0);
      ctx.lineTo(3.5, 0);
      ctx.moveTo(0, -3.5);
      ctx.lineTo(0, 3.5);
      ctx.stroke();
      break;
    }
    case 'user':
    default: {
      ctx.beginPath();
      ctx.arc(0, -4, 3.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 8, 7, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

/**
 * Renders animated, caption-synced hand-drawn story callout beats onto the 800x450 stage.
 * Callouts pop in right as the matching keyword or number is spoken in the caption!
 */
export function drawStoryBeatsOverlay(
  ctx: CanvasRenderingContext2D,
  narration: string,
  captionProgress: number,
  boardTheme: BoardTheme,
  primaryInk: string,
  accentInk: string
): void {
  const beats = extractStoryBeats(narration, 4);
  if (beats.length === 0) return;

  const isDark = isDarkBoard(boardTheme);
  const cardBg = isDark
    ? boardTheme === 'blueprint'
      ? 'rgba(12, 34, 56, 0.92)'
      : 'rgba(24, 34, 29, 0.9)'
    : boardTheme === 'cream' || boardTheme === 'vintage'
      ? 'rgba(255, 251, 244, 0.94)'
      : 'rgba(255, 255, 255, 0.94)';

  beats.forEach((beat, idx) => {
    if (captionProgress < beat.triggerAt) return;
    const elapsed = captionProgress - beat.triggerAt;
    const popT = Math.min(1, elapsed / 0.11);
    const scale = springPop(popT);

    // Highlight the most recently spoken beat most boldly
    const nextTrigger = beats[idx + 1]?.triggerAt ?? 1.2;
    const isCurrentBeat = captionProgress < nextTrigger;
    const settledAlpha = isCurrentBeat ? 1 : 0.84;

    ctx.save();
    ctx.translate(beat.x, beat.y);
    ctx.rotate(beat.tilt);
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.min(1, popT * 2.2) * settledAlpha;

    const borderCol = beat.isAccent ? accentInk : primaryInk;
    ctx.font = '700 15px "Patrick Hand", "DM Sans", sans-serif';
    const textW = ctx.measureText(beat.label).width;
    const boxW = Math.max(78, textW + 26);
    const boxH = 54;

    // Soft offset shadow for clean board depth
    ctx.fillStyle = isDark ? 'rgba(0, 0, 0, 0.35)' : 'rgba(15, 23, 42, 0.08)';
    ctx.beginPath();
    ctx.roundRect(-boxW / 2 + 2, -boxH / 2 + 3, boxW, boxH, 10);
    ctx.fill();

    // Card fill + crisp ink outline
    ctx.fillStyle = cardBg;
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = isCurrentBeat ? 2.4 : 1.9;
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    // Burst ticks right when beat pops in
    if (popT < 0.85) {
      const burstAlpha = (1 - popT / 0.85) * 0.8;
      const spread = 6 + popT * 10;
      ctx.save();
      ctx.globalAlpha = burstAlpha;
      ctx.strokeStyle = accentInk;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (let k = 0; k < 4; k++) {
        const ang = -Math.PI * 0.8 + k * (Math.PI * 0.53);
        const rx = Math.cos(ang) * (boxW * 0.52 + spread);
        const ry = Math.sin(ang) * (boxH * 0.56 + spread);
        ctx.beginPath();
        ctx.moveTo(rx * 0.88, ry * 0.88);
        ctx.lineTo(rx, ry);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Crisp hand-drawn icon on top half
    ctx.save();
    ctx.translate(0, -10);
    drawStoryIcon(ctx, beat.icon, primaryInk, accentInk);
    ctx.restore();

    // Matching keyword/stat label on bottom half
    ctx.fillStyle = beat.isAccent ? accentInk : primaryInk;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(beat.label, 0, 14);

    // Subtle animated underline on the currently active beat
    if (isCurrentBeat) {
      const lineP = Math.min(1, elapsed / 0.16);
      const uw = Math.min(boxW - 18, textW + 6) * lineP;
      ctx.strokeStyle = accentInk;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-uw / 2, 22);
      ctx.lineTo(uw / 2, 21.5);
      ctx.stroke();
    }

    ctx.restore();
  });
}
