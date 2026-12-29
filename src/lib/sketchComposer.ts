import { type DoodleElement, type SceneDoodle } from '../types';
import { tryComposeNarrativeScene } from './narrativeSceneBuilder';

type MotifKey =
  | 'person'
  | 'personHappy'
  | 'personThink'
  | 'brain'
  | 'lightbulb'
  | 'calendar'
  | 'clock'
  | 'rocket'
  | 'money'
  | 'chartUp'
  | 'chartDown'
  | 'target'
  | 'trophy'
  | 'football'
  | 'book'
  | 'shield'
  | 'lock'
  | 'warning'
  | 'heart'
  | 'phone'
  | 'globe'
  | 'house'
  | 'scale'
  | 'flame'
  | 'lightning'
  | 'megaphone'
  | 'crown'
  | 'check'
  | 'coffee'
  | 'laptop'
  | 'mic'
  | 'camera'
  | 'map';

interface MotifDef {
  key: MotifKey;
  label: string;
  keywords: string[];
  draw: (cx: number, cy: number, s: number, accent?: boolean) => DoodleElement[];
}

const r = (n: number) => Math.round(n * 10) / 10;

function makeArrow(x1: number, y1: number, x2: number, y2: number, curve = 0, accent = true): DoodleElement[] {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 - curve;
  const angle = Math.atan2(y2 - my, x2 - mx);
  const head = 13;
  const ax1 = x2 - Math.cos(angle - 0.5) * head;
  const ay1 = y2 - Math.sin(angle - 0.5) * head;
  const ax2 = x2 - Math.cos(angle + 0.5) * head;
  const ay2 = y2 - Math.sin(angle + 0.5) * head;
  return [
    {
      type: 'path',
      d: `M ${r(x1)} ${r(y1)} Q ${r(mx)} ${r(my)} ${r(x2)} ${r(y2)}`,
      strokeWidth: 3.4,
      accent,
    },
    {
      type: 'polyline',
      points: `${r(ax1)},${r(ay1)} ${r(x2)},${r(y2)} ${r(ax2)},${r(ay2)}`,
      strokeWidth: 3.4,
      accent,
    },
  ];
}

function drawPerson(cx: number, cy: number, s: number, mood: 'neutral' | 'happy' | 'think', accent = false): DoodleElement[] {
  const els: DoodleElement[] = [
    { type: 'circle', cx: r(cx), cy: r(cy - 44 * s), r: r(18 * s), strokeWidth: 3.5, fill: 'tint', accent },
    // Body
    { type: 'line', x1: r(cx), y1: r(cy - 26 * s), x2: r(cx), y2: r(cy + 20 * s), strokeWidth: 3.6, accent },
    // Legs
    { type: 'line', x1: r(cx), y1: r(cy + 20 * s), x2: r(cx - 18 * s), y2: r(cy + 58 * s), strokeWidth: 3.4, accent },
    { type: 'line', x1: r(cx), y1: r(cy + 20 * s), x2: r(cx + 18 * s), y2: r(cy + 58 * s), strokeWidth: 3.4, accent },
  ];
  if (mood === 'happy') {
    els.push(
      { type: 'line', x1: r(cx), y1: r(cy - 12 * s), x2: r(cx - 28 * s), y2: r(cy - 34 * s), strokeWidth: 3.4, accent },
      { type: 'line', x1: r(cx), y1: r(cy - 12 * s), x2: r(cx + 28 * s), y2: r(cy - 34 * s), strokeWidth: 3.4, accent },
      { type: 'path', d: `M ${r(cx - 7 * s)} ${r(cy - 40 * s)} Q ${r(cx)} ${r(cy - 32 * s)} ${r(cx + 7 * s)} ${r(cy - 40 * s)}`, strokeWidth: 2.4 }
    );
  } else if (mood === 'think') {
    els.push(
      { type: 'line', x1: r(cx), y1: r(cy - 12 * s), x2: r(cx - 22 * s), y2: r(cy + 8 * s), strokeWidth: 3.4 },
      { type: 'polyline', points: `${r(cx)},${r(cy - 12 * s)} ${r(cx + 20 * s)},${r(cy - 14 * s)} ${r(cx + 12 * s)},${r(cy - 30 * s)}`, strokeWidth: 3.4 },
      { type: 'circle', cx: r(cx + 34 * s), cy: r(cy - 66 * s), r: r(4 * s), strokeWidth: 2.4, accent: true },
      { type: 'circle', cx: r(cx + 46 * s), cy: r(cy - 78 * s), r: r(6 * s), strokeWidth: 2.4, accent: true }
    );
  } else {
    els.push(
      { type: 'line', x1: r(cx), y1: r(cy - 12 * s), x2: r(cx - 26 * s), y2: r(cy + 6 * s), strokeWidth: 3.4 },
      { type: 'line', x1: r(cx), y1: r(cy - 12 * s), x2: r(cx + 26 * s), y2: r(cy + 6 * s), strokeWidth: 3.4 }
    );
  }
  return els;
}

const MOTIFS: MotifDef[] = [
  {
    key: 'brain',
    label: 'MIND',
    keywords: ['brain', 'mind', 'think', 'psychology', 'memory', 'focus', 'mental', 'dopamine', 'habit', 'neuron', 'cognitive', 'learn', 'attention'],
    draw: (cx, cy, s, accent = true) => [
      {
        type: 'path',
        d: `M ${r(cx)} ${r(cy - 38 * s)} C ${r(cx - 28 * s)} ${r(cy - 44 * s)} ${r(cx - 48 * s)} ${r(cy - 20 * s)} ${r(cx - 42 * s)} ${r(cy + 6 * s)} C ${r(cx - 46 * s)} ${r(cy + 28 * s)} ${r(cx - 20 * s)} ${r(cy + 40 * s)} ${r(cx)} ${r(cy + 30 * s)}`,
        strokeWidth: 3.5,
        fill: 'tint',
        accent,
      },
      {
        type: 'path',
        d: `M ${r(cx)} ${r(cy - 38 * s)} C ${r(cx + 28 * s)} ${r(cy - 44 * s)} ${r(cx + 48 * s)} ${r(cy - 20 * s)} ${r(cx + 42 * s)} ${r(cy + 6 * s)} C ${r(cx + 46 * s)} ${r(cy + 28 * s)} ${r(cx + 20 * s)} ${r(cy + 40 * s)} ${r(cx)} ${r(cy + 30 * s)}`,
        strokeWidth: 3.5,
        fill: 'tint',
      },
      { type: 'line', x1: r(cx), y1: r(cy - 38 * s), x2: r(cx), y2: r(cy + 30 * s), strokeWidth: 2.8 },
      { type: 'path', d: `M ${r(cx - 26 * s)} ${r(cy - 10 * s)} Q ${r(cx - 12 * s)} ${r(cy - 18 * s)} ${r(cx - 10 * s)} ${r(cy + 2 * s)}`, strokeWidth: 2.4 },
      { type: 'path', d: `M ${r(cx + 26 * s)} ${r(cy - 8 * s)} Q ${r(cx + 12 * s)} ${r(cy - 16 * s)} ${r(cx + 10 * s)} ${r(cy + 4 * s)}`, strokeWidth: 2.4 },
      { type: 'path', d: `M ${r(cx - 24 * s)} ${r(cy + 14 * s)} Q ${r(cx - 10 * s)} ${r(cy + 18 * s)} ${r(cx - 8 * s)} ${r(cy + 8 * s)}`, strokeWidth: 2.4 },
      { type: 'path', d: `M ${r(cx + 24 * s)} ${r(cy + 12 * s)} Q ${r(cx + 10 * s)} ${r(cy + 20 * s)} ${r(cx + 8 * s)} ${r(cy + 8 * s)}`, strokeWidth: 2.4 },
    ],
  },
  {
    key: 'lightbulb',
    label: 'IDEA',
    keywords: ['idea', 'insight', 'bulb', 'lightbulb', 'tip', 'secret', 'hack', 'spark', 'creative', 'aha', 'solution', 'truth', 'discover'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'path', d: `M ${r(cx - 20 * s)} ${r(cy + 20 * s)} C ${r(cx - 38 * s)} ${r(cy - 2 * s)} ${r(cx - 34 * s)} ${r(cy - 46 * s)} ${r(cx)} ${r(cy - 46 * s)} C ${r(cx + 34 * s)} ${r(cy - 46 * s)} ${r(cx + 38 * s)} ${r(cy - 2 * s)} ${r(cx + 20 * s)} ${r(cy + 20 * s)} Z`, strokeWidth: 3.5, fill: 'tint', accent },
      { type: 'rect', x: r(cx - 15 * s), y: r(cy + 20 * s), width: r(30 * s), height: r(12 * s), rx: r(3 * s), strokeWidth: 3.2 },
      { type: 'line', x1: r(cx - 10 * s), y1: r(cy + 39 * s), x2: r(cx + 10 * s), y2: r(cy + 39 * s), strokeWidth: 3.2 },
      { type: 'polyline', points: `${r(cx - 9 * s)},${r(cy + 14 * s)} ${r(cx - 9 * s)},${r(cy - 6 * s)} ${r(cx)},${r(cy - 14 * s)} ${r(cx + 9 * s)},${r(cy - 6 * s)} ${r(cx + 9 * s)},${r(cy + 14 * s)}`, strokeWidth: 2.4, accent },
      { type: 'line', x1: r(cx), y1: r(cy - 58 * s), x2: r(cx), y2: r(cy - 70 * s), strokeWidth: 3, accent: true },
      { type: 'line', x1: r(cx - 42 * s), y1: r(cy - 26 * s), x2: r(cx - 54 * s), y2: r(cy - 32 * s), strokeWidth: 3, accent: true },
      { type: 'line', x1: r(cx + 42 * s), y1: r(cy - 26 * s), x2: r(cx + 54 * s), y2: r(cy - 32 * s), strokeWidth: 3, accent: true },
    ],
  },
  {
    key: 'calendar',
    label: 'PLAN',
    keywords: ['calendar', 'day', 'days', 'week', 'month', 'schedule', 'streak', 'routine', 'plan', 'daily', 'date', 'year', 'january'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'rect', x: r(cx - 44 * s), y: r(cy - 36 * s), width: r(88 * s), height: r(76 * s), rx: r(8 * s), strokeWidth: 3.5, fill: 'none' },
      { type: 'rect', x: r(cx - 44 * s), y: r(cy - 36 * s), width: r(88 * s), height: r(22 * s), rx: r(6 * s), strokeWidth: 3, fill: 'tint', accent },
      { type: 'line', x1: r(cx - 22 * s), y1: r(cy - 48 * s), x2: r(cx - 22 * s), y2: r(cy - 28 * s), strokeWidth: 4 },
      { type: 'line', x1: r(cx + 22 * s), y1: r(cy - 48 * s), x2: r(cx + 22 * s), y2: r(cy - 28 * s), strokeWidth: 4 },
      { type: 'line', x1: r(cx - 14 * s), y1: r(cy - 14 * s), x2: r(cx - 14 * s), y2: r(cy + 40 * s), strokeWidth: 1.8 },
      { type: 'line', x1: r(cx + 14 * s), y1: r(cy - 14 * s), x2: r(cx + 14 * s), y2: r(cy + 40 * s), strokeWidth: 1.8 },
      { type: 'line', x1: r(cx - 44 * s), y1: r(cy + 12 * s), x2: r(cx + 44 * s), y2: r(cy + 12 * s), strokeWidth: 1.8 },
      { type: 'polyline', points: `${r(cx - 34 * s)},${r(cy + 2 * s)} ${r(cx - 28 * s)},${r(cy + 8 * s)} ${r(cx - 20 * s)},${r(cy - 4 * s)}`, strokeWidth: 3, accent: true },
      { type: 'polyline', points: `${r(cx - 6 * s)},${r(cy + 2 * s)} ${r(cx)},${r(cy + 8 * s)} ${r(cx + 8 * s)},${r(cy - 4 * s)}`, strokeWidth: 3, accent: true },
      { type: 'circle', cx: r(cx + 29 * s), cy: r(cy + 26 * s), r: r(10 * s), strokeWidth: 3, accent: true, fill: 'tint' },
    ],
  },
  {
    key: 'clock',
    label: 'TIME',
    keywords: ['clock', 'time', 'minute', 'minutes', 'hour', 'hours', 'second', 'timer', 'deadline', 'fast', 'quick', 'speed', 'slow', 'wait', 'late', 'early'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'circle', cx: r(cx), cy: r(cy), r: r(44 * s), strokeWidth: 3.6, fill: 'tint' },
      { type: 'line', x1: r(cx), y1: r(cy - 36 * s), x2: r(cx), y2: r(cy - 28 * s), strokeWidth: 2.8 },
      { type: 'line', x1: r(cx + 36 * s), y1: r(cy), x2: r(cx + 28 * s), y2: r(cy), strokeWidth: 2.8 },
      { type: 'line', x1: r(cx), y1: r(cy + 36 * s), x2: r(cx), y2: r(cy + 28 * s), strokeWidth: 2.8 },
      { type: 'line', x1: r(cx - 36 * s), y1: r(cy), x2: r(cx - 28 * s), y2: r(cy), strokeWidth: 2.8 },
      { type: 'line', x1: r(cx), y1: r(cy), x2: r(cx), y2: r(cy - 24 * s), strokeWidth: 4, accent },
      { type: 'line', x1: r(cx), y1: r(cy), x2: r(cx + 20 * s), y2: r(cy + 10 * s), strokeWidth: 3.5 },
      { type: 'circle', cx: r(cx), cy: r(cy), r: r(4 * s), strokeWidth: 2, fill: 'solid', accent },
    ],
  },
  {
    key: 'rocket',
    label: 'LAUNCH',
    keywords: ['rocket', 'launch', 'start', 'boost', 'skyrocket', 'scale', 'growth', 'takeoff', 'mission', 'momentum', 'viral'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'path', d: `M ${r(cx)} ${r(cy - 54 * s)} C ${r(cx + 26 * s)} ${r(cy - 26 * s)} ${r(cx + 22 * s)} ${r(cy + 18 * s)} ${r(cx + 16 * s)} ${r(cy + 30 * s)} L ${r(cx - 16 * s)} ${r(cy + 30 * s)} C ${r(cx - 22 * s)} ${r(cy + 18 * s)} ${r(cx - 26 * s)} ${r(cy - 26 * s)} ${r(cx)} ${r(cy - 54 * s)} Z`, strokeWidth: 3.5, fill: 'tint' },
      { type: 'circle', cx: r(cx), cy: r(cy - 12 * s), r: r(10 * s), strokeWidth: 3, accent, fill: 'none' },
      { type: 'path', d: `M ${r(cx - 18 * s)} ${r(cy + 6 * s)} L ${r(cx - 34 * s)} ${r(cy + 28 * s)} L ${r(cx - 16 * s)} ${r(cy + 26 * s)}`, strokeWidth: 3.2 },
      { type: 'path', d: `M ${r(cx + 18 * s)} ${r(cy + 6 * s)} L ${r(cx + 34 * s)} ${r(cy + 28 * s)} L ${r(cx + 16 * s)} ${r(cy + 26 * s)}`, strokeWidth: 3.2 },
      { type: 'path', d: `M ${r(cx - 10 * s)} ${r(cy + 32 * s)} Q ${r(cx)} ${r(cy + 62 * s)} ${r(cx + 10 * s)} ${r(cy + 32 * s)}`, strokeWidth: 3.4, accent: true, fill: 'tint' },
    ],
  },
  {
    key: 'money',
    label: 'VALUE',
    keywords: ['money', 'cash', 'coin', 'dollar', 'price', 'cost', 'revenue', 'profit', 'salary', 'wealth', 'bank', 'budget', 'invest', 'finance', 'income', '$'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'circle', cx: r(cx), cy: r(cy), r: r(40 * s), strokeWidth: 3.6, fill: 'tint', accent },
      { type: 'circle', cx: r(cx), cy: r(cy), r: r(30 * s), strokeWidth: 2, accent },
      { type: 'text', x: r(cx), y: r(cy + 15 * s), text: '$', size: Math.round(44 * s), anchor: 'middle', accent },
      { type: 'path', d: `M ${r(cx - 52 * s)} ${r(cy + 28 * s)} L ${r(cx - 34 * s)} ${r(cy + 12 * s)}`, strokeWidth: 2.5, dashed: true },
      { type: 'path', d: `M ${r(cx + 36 * s)} ${r(cy - 18 * s)} L ${r(cx + 52 * s)} ${r(cy - 34 * s)}`, strokeWidth: 2.5, dashed: true },
    ],
  },
  {
    key: 'chartUp',
    label: 'GROWTH',
    keywords: ['chart', 'graph', 'rise', 'grow', 'growing', 'increase', 'up', 'gain', 'improve', 'compound', 'progress', 'success', 'spike'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'line', x1: r(cx - 48 * s), y1: r(cy - 38 * s), x2: r(cx - 48 * s), y2: r(cy + 38 * s), strokeWidth: 3.4 },
      { type: 'line', x1: r(cx - 48 * s), y1: r(cy + 38 * s), x2: r(cx + 50 * s), y2: r(cy + 38 * s), strokeWidth: 3.4 },
      { type: 'rect', x: r(cx - 34 * s), y: r(cy + 14 * s), width: r(16 * s), height: r(24 * s), rx: r(2 * s), strokeWidth: 2.8, fill: 'tint' },
      { type: 'rect', x: r(cx - 8 * s), y: r(cy - 2 * s), width: r(16 * s), height: r(40 * s), rx: r(2 * s), strokeWidth: 2.8, fill: 'tint' },
      { type: 'rect', x: r(cx + 18 * s), y: r(cy - 22 * s), width: r(16 * s), height: r(60 * s), rx: r(2 * s), strokeWidth: 2.8, fill: 'tint', accent },
      ...makeArrow(cx - 36 * s, cy + 4 * s, cx + 44 * s, cy - 38 * s, 10 * s, accent),
    ],
  },
  {
    key: 'chartDown',
    label: 'DROP',
    keywords: ['drop', 'fall', 'crash', 'cliff', 'decline', 'down', 'quit', 'fail', 'lose', 'loss', 'dip', 'collapse', 'shrink'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'line', x1: r(cx - 48 * s), y1: r(cy - 38 * s), x2: r(cx - 48 * s), y2: r(cy + 38 * s), strokeWidth: 3.4 },
      { type: 'line', x1: r(cx - 48 * s), y1: r(cy + 38 * s), x2: r(cx + 50 * s), y2: r(cy + 38 * s), strokeWidth: 3.4 },
      { type: 'path', d: `M ${r(cx - 40 * s)} ${r(cy - 26 * s)} L ${r(cx - 8 * s)} ${r(cy - 22 * s)} Q ${r(cx + 6 * s)} ${r(cy - 20 * s)} ${r(cx + 12 * s)} ${r(cy + 6 * s)} L ${r(cx + 42 * s)} ${r(cy + 28 * s)}`, strokeWidth: 4, accent },
      { type: 'circle', cx: r(cx + 8 * s), cy: r(cy - 12 * s), r: r(9 * s), strokeWidth: 2.6, fill: 'tint', accent },
      { type: 'line', x1: r(cx + 28 * s), y1: r(cy + 16 * s), x2: r(cx + 44 * s), y2: r(cy + 30 * s), strokeWidth: 3.5, accent },
    ],
  },
  {
    key: 'target',
    label: 'GOAL',
    keywords: ['target', 'goal', 'aim', 'bullseye', 'objective', 'outcome', 'hit', 'precision', 'strategy', 'niche'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'circle', cx: r(cx), cy: r(cy), r: r(42 * s), strokeWidth: 3.4 },
      { type: 'circle', cx: r(cx), cy: r(cy), r: r(27 * s), strokeWidth: 3, fill: 'tint', accent },
      { type: 'circle', cx: r(cx), cy: r(cy), r: r(11 * s), strokeWidth: 3, fill: 'solid', accent },
      ...makeArrow(cx + 50 * s, cy - 42 * s, cx + 6 * s, cy - 5 * s, 0, accent),
    ],
  },
  {
    key: 'trophy',
    label: 'WIN',
    keywords: ['trophy', 'win', 'winner', 'champion', 'award', 'best', 'medal', 'victory', 'achieve', 'reward', 'first'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'path', d: `M ${r(cx - 30 * s)} ${r(cy - 36 * s)} L ${r(cx + 30 * s)} ${r(cy - 36 * s)} L ${r(cx + 20 * s)} ${r(cy + 8 * s)} Q ${r(cx)} ${r(cy + 26 * s)} ${r(cx - 20 * s)} ${r(cy + 8 * s)} Z`, strokeWidth: 3.5, fill: 'tint', accent },
      { type: 'path', d: `M ${r(cx - 28 * s)} ${r(cy - 26 * s)} C ${r(cx - 50 * s)} ${r(cy - 26 * s)} ${r(cx - 48 * s)} ${r(cy + 4 * s)} ${r(cx - 22 * s)} ${r(cy + 2 * s)}`, strokeWidth: 3 },
      { type: 'path', d: `M ${r(cx + 28 * s)} ${r(cy - 26 * s)} C ${r(cx + 50 * s)} ${r(cy - 26 * s)} ${r(cx + 48 * s)} ${r(cy + 4 * s)} ${r(cx + 22 * s)} ${r(cy + 2 * s)}`, strokeWidth: 3 },
      { type: 'line', x1: r(cx), y1: r(cy + 20 * s), x2: r(cx), y2: r(cy + 36 * s), strokeWidth: 4 },
      { type: 'rect', x: r(cx - 22 * s), y: r(cy + 36 * s), width: r(44 * s), height: r(12 * s), rx: r(3 * s), strokeWidth: 3.2 },
    ],
  },
  {
    key: 'football',
    label: 'MATCH',
    keywords: ['football', 'soccer', 'ball', 'pitch', 'goalpost', 'stadium', 'coach', 'tactic', 'player', 'team', 'match', 'league', 'world cup'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'circle', cx: r(cx), cy: r(cy), r: r(40 * s), strokeWidth: 3.6, fill: 'none' },
      { type: 'polyline', points: `${r(cx)},${r(cy - 16 * s)} ${r(cx + 15 * s)},${r(cy - 4 * s)} ${r(cx + 9 * s)},${r(cy + 14 * s)} ${r(cx - 9 * s)},${r(cy + 14 * s)} ${r(cx - 15 * s)},${r(cy - 4 * s)} ${r(cx)},${r(cy - 16 * s)}`, strokeWidth: 2.8, fill: 'solid', accent },
      { type: 'line', x1: r(cx), y1: r(cy - 16 * s), x2: r(cx), y2: r(cy - 38 * s), strokeWidth: 2.6 },
      { type: 'line', x1: r(cx + 15 * s), y1: r(cy - 4 * s), x2: r(cx + 36 * s), y2: r(cy - 12 * s), strokeWidth: 2.6 },
      { type: 'line', x1: r(cx + 9 * s), y1: r(cy + 14 * s), x2: r(cx + 26 * s), y2: r(cy + 30 * s), strokeWidth: 2.6 },
      { type: 'line', x1: r(cx - 9 * s), y1: r(cy + 14 * s), x2: r(cx - 26 * s), y2: r(cy + 30 * s), strokeWidth: 2.6 },
      { type: 'line', x1: r(cx - 15 * s), y1: r(cy - 4 * s), x2: r(cx - 36 * s), y2: r(cy - 12 * s), strokeWidth: 2.6 },
    ],
  },
  {
    key: 'book',
    label: 'STUDY',
    keywords: ['book', 'read', 'story', 'journal', 'write', 'script', 'note', 'notes', 'study', 'guide', 'chapter', 'education', 'lesson', 'school'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'path', d: `M ${r(cx)} ${r(cy - 24 * s)} Q ${r(cx - 24 * s)} ${r(cy - 34 * s)} ${r(cx - 48 * s)} ${r(cy - 24 * s)} L ${r(cx - 48 * s)} ${r(cy + 30 * s)} Q ${r(cx - 24 * s)} ${r(cy + 20 * s)} ${r(cx)} ${r(cy + 30 * s)} Z`, strokeWidth: 3.4, fill: 'tint' },
      { type: 'path', d: `M ${r(cx)} ${r(cy - 24 * s)} Q ${r(cx + 24 * s)} ${r(cy - 34 * s)} ${r(cx + 48 * s)} ${r(cy - 24 * s)} L ${r(cx + 48 * s)} ${r(cy + 30 * s)} Q ${r(cx + 24 * s)} ${r(cy + 20 * s)} ${r(cx)} ${r(cy + 30 * s)} Z`, strokeWidth: 3.4, fill: 'tint', accent },
      { type: 'line', x1: r(cx - 36 * s), y1: r(cy - 10 * s), x2: r(cx - 12 * s), y2: r(cy - 10 * s), strokeWidth: 2.2 },
      { type: 'line', x1: r(cx - 36 * s), y1: r(cy + 4 * s), x2: r(cx - 12 * s), y2: r(cy + 4 * s), strokeWidth: 2.2 },
      { type: 'line', x1: r(cx + 12 * s), y1: r(cy - 10 * s), x2: r(cx + 36 * s), y2: r(cy - 10 * s), strokeWidth: 2.2, accent },
      { type: 'line', x1: r(cx + 12 * s), y1: r(cy + 4 * s), x2: r(cx + 36 * s), y2: r(cy + 4 * s), strokeWidth: 2.2, accent },
    ],
  },
  {
    key: 'shield',
    label: 'PROTECT',
    keywords: ['shield', 'safe', 'protect', 'defense', 'security', 'guard', 'trust', 'privacy', 'insurance', 'backup'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'path', d: `M ${r(cx)} ${r(cy - 44 * s)} L ${r(cx + 36 * s)} ${r(cy - 28 * s)} L ${r(cx + 32 * s)} ${r(cy + 6 * s)} Q ${r(cx + 24 * s)} ${r(cy + 34 * s)} ${r(cx)} ${r(cy + 46 * s)} Q ${r(cx - 24 * s)} ${r(cy + 34 * s)} ${r(cx - 32 * s)} ${r(cy + 6 * s)} L ${r(cx - 36 * s)} ${r(cy - 28 * s)} Z`, strokeWidth: 3.5, fill: 'tint', accent },
      { type: 'polyline', points: `${r(cx - 14 * s)},${r(cy)} ${r(cx - 3 * s)},${r(cy + 12 * s)} ${r(cx + 18 * s)},${r(cy - 14 * s)}`, strokeWidth: 4, accent },
    ],
  },
  {
    key: 'lock',
    label: 'LOCK',
    keywords: ['lock', 'unlock', 'key', 'password', 'secret', 'blocked', 'trap', 'stuck', 'barrier', 'private', 'gate'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'path', d: `M ${r(cx - 20 * s)} ${r(cy - 6 * s)} L ${r(cx - 20 * s)} ${r(cy - 26 * s)} A ${r(20 * s)} ${r(20 * s)} 0 0 1 ${r(cx + 20 * s)} ${r(cy - 26 * s)} L ${r(cx + 20 * s)} ${r(cy - 6 * s)}`, strokeWidth: 3.8 },
      { type: 'rect', x: r(cx - 32 * s), y: r(cy - 6 * s), width: r(64 * s), height: r(48 * s), rx: r(8 * s), strokeWidth: 3.6, fill: 'tint', accent },
      { type: 'circle', cx: r(cx), cy: r(cy + 14 * s), r: r(7 * s), strokeWidth: 2.6, fill: 'solid', accent },
      { type: 'line', x1: r(cx), y1: r(cy + 18 * s), x2: r(cx), y2: r(cy + 30 * s), strokeWidth: 3.6, accent },
    ],
  },
  {
    key: 'warning',
    label: 'ALERT',
    keywords: ['warning', 'danger', 'mistake', 'error', 'alert', 'trap', 'risk', 'avoid', 'stop', 'problem', 'issue', 'myth', 'wrong', 'fail'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'path', d: `M ${r(cx)} ${r(cy - 44 * s)} L ${r(cx + 46 * s)} ${r(cy + 36 * s)} L ${r(cx - 46 * s)} ${r(cy + 36 * s)} Z`, strokeWidth: 3.8, fill: 'tint', accent },
      { type: 'line', x1: r(cx), y1: r(cy - 18 * s), x2: r(cx), y2: r(cy + 12 * s), strokeWidth: 4.5, accent },
      { type: 'circle', cx: r(cx), cy: r(cy + 24 * s), r: r(3.6 * s), strokeWidth: 2, fill: 'solid', accent },
    ],
  },
  {
    key: 'heart',
    label: 'HEALTH',
    keywords: ['heart', 'love', 'health', 'fitness', 'energy', 'mood', 'emotion', 'care', 'life', 'wellness', 'feel', 'stress', 'sleep'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'path', d: `M ${r(cx)} ${r(cy + 38 * s)} C ${r(cx - 56 * s)} ${r(cy + 6 * s)} ${r(cx - 50 * s)} ${r(cy - 42 * s)} ${r(cx)} ${r(cy - 16 * s)} C ${r(cx + 50 * s)} ${r(cy - 42 * s)} ${r(cx + 56 * s)} ${r(cy + 6 * s)} ${r(cx)} ${r(cy + 38 * s)} Z`, strokeWidth: 3.6, fill: 'tint', accent },
      { type: 'polyline', points: `${r(cx - 26 * s)},${r(cy + 2 * s)} ${r(cx - 12 * s)},${r(cy + 2 * s)} ${r(cx - 5 * s)},${r(cy - 14 * s)} ${r(cx + 5 * s)},${r(cy + 16 * s)} ${r(cx + 12 * s)},${r(cy + 2 * s)} ${r(cx + 26 * s)},${r(cy + 2 * s)}`, strokeWidth: 2.8, accent },
    ],
  },
  {
    key: 'phone',
    label: 'MOBILE',
    keywords: ['phone', 'app', 'mobile', 'social', 'scroll', 'notification', 'tiktok', 'instagram', 'shorts', 'screen', 'distraction'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'rect', x: r(cx - 24 * s), y: r(cy - 46 * s), width: r(48 * s), height: r(92 * s), rx: r(8 * s), strokeWidth: 3.6, fill: 'none' },
      { type: 'rect', x: r(cx - 17 * s), y: r(cy - 32 * s), width: r(34 * s), height: r(56 * s), rx: r(3 * s), strokeWidth: 2.2, fill: 'tint', accent },
      { type: 'circle', cx: r(cx), cy: r(cy + 35 * s), r: r(3.5 * s), strokeWidth: 2 },
      { type: 'line', x1: r(cx - 10 * s), y1: r(cy - 16 * s), x2: r(cx + 10 * s), y2: r(cy - 16 * s), strokeWidth: 2.4, accent },
      { type: 'line', x1: r(cx - 10 * s), y1: r(cy - 4 * s), x2: r(cx + 6 * s), y2: r(cy - 4 * s), strokeWidth: 2.4 },
    ],
  },
  {
    key: 'laptop',
    label: 'WORK',
    keywords: ['laptop', 'computer', 'code', 'coding', 'software', 'website', 'desk', 'work', 'remote', 'saas', 'tool', 'app', 'ai', 'tech'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'rect', x: r(cx - 38 * s), y: r(cy - 32 * s), width: r(76 * s), height: r(50 * s), rx: r(5 * s), strokeWidth: 3.4, fill: 'tint', accent },
      { type: 'path', d: `M ${r(cx - 52 * s)} ${r(cy + 20 * s)} L ${r(cx + 52 * s)} ${r(cy + 20 * s)} L ${r(cx + 44 * s)} ${r(cy + 34 * s)} L ${r(cx - 44 * s)} ${r(cy + 34 * s)} Z`, strokeWidth: 3.4 },
      { type: 'line', x1: r(cx - 24 * s), y1: r(cy - 16 * s), x2: r(cx + 12 * s), y2: r(cy - 16 * s), strokeWidth: 2.6, accent },
      { type: 'line', x1: r(cx - 24 * s), y1: r(cy - 2 * s), x2: r(cx + 22 * s), y2: r(cy - 2 * s), strokeWidth: 2.6 },
    ],
  },
  {
    key: 'globe',
    label: 'WORLD',
    keywords: ['world', 'globe', 'global', 'earth', 'internet', 'network', 'map', 'travel', 'country', 'history', 'empire', 'planet'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'circle', cx: r(cx), cy: r(cy), r: r(40 * s), strokeWidth: 3.5, fill: 'tint' },
      { type: 'ellipse', cx: r(cx), cy: r(cy), rx: r(18 * s), ry: r(40 * s), strokeWidth: 2.6, accent },
      { type: 'line', x1: r(cx - 40 * s), y1: r(cy), x2: r(cx + 40 * s), y2: r(cy), strokeWidth: 2.6 },
      { type: 'path', d: `M ${r(cx - 32 * s)} ${r(cy - 20 * s)} Q ${r(cx)} ${r(cy - 12 * s)} ${r(cx + 32 * s)} ${r(cy - 20 * s)}`, strokeWidth: 2.2 },
      { type: 'path', d: `M ${r(cx - 32 * s)} ${r(cy + 20 * s)} Q ${r(cx)} ${r(cy + 12 * s)} ${r(cx + 32 * s)} ${r(cy + 20 * s)}`, strokeWidth: 2.2 },
    ],
  },
  {
    key: 'house',
    label: 'HOME',
    keywords: ['house', 'home', 'building', 'office', 'city', 'property', 'estate', 'rent', 'room', 'family', 'store', 'shop'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'polyline', points: `${r(cx - 48 * s)},${r(cy - 4 * s)} ${r(cx)},${r(cy - 44 * s)} ${r(cx + 48 * s)},${r(cy - 4 * s)}`, strokeWidth: 4, accent },
      { type: 'rect', x: r(cx - 34 * s), y: r(cy - 4 * s), width: r(68 * s), height: r(46 * s), rx: r(3 * s), strokeWidth: 3.4, fill: 'tint' },
      { type: 'rect', x: r(cx - 10 * s), y: r(cy + 12 * s), width: r(20 * s), height: r(30 * s), rx: r(2 * s), strokeWidth: 2.8, accent },
    ],
  },
  {
    key: 'scale',
    label: 'BALANCE',
    keywords: ['scale', 'balance', 'law', 'justice', 'fair', 'trade', 'decision', 'weight', 'compare', 'vs', 'versus', 'pros', 'cons'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'line', x1: r(cx), y1: r(cy - 40 * s), x2: r(cx), y2: r(cy + 40 * s), strokeWidth: 3.6 },
      { type: 'line', x1: r(cx - 24 * s), y1: r(cy + 40 * s), x2: r(cx + 24 * s), y2: r(cy + 40 * s), strokeWidth: 4 },
      { type: 'line', x1: r(cx - 44 * s), y1: r(cy - 22 * s), x2: r(cx + 44 * s), y2: r(cy - 30 * s), strokeWidth: 3.4, accent },
      { type: 'path', d: `M ${r(cx - 56 * s)} ${r(cy + 8 * s)} L ${r(cx - 44 * s)} ${r(cy - 22 * s)} L ${r(cx - 32 * s)} ${r(cy + 8 * s)} Z`, strokeWidth: 2.8, fill: 'tint' },
      { type: 'path', d: `M ${r(cx + 32 * s)} ${r(cy)} L ${r(cx + 44 * s)} ${r(cy - 30 * s)} L ${r(cx + 56 * s)} ${r(cy)} Z`, strokeWidth: 2.8, fill: 'tint', accent },
    ],
  },
  {
    key: 'flame',
    label: 'DRIVE',
    keywords: ['fire', 'flame', 'burn', 'burnout', 'motivation', 'passion', 'hot', 'streak', 'heat', 'intense', 'spark'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'path', d: `M ${r(cx)} ${r(cy - 48 * s)} C ${r(cx + 34 * s)} ${r(cy - 18 * s)} ${r(cx + 38 * s)} ${r(cy + 26 * s)} ${r(cx)} ${r(cy + 42 * s)} C ${r(cx - 38 * s)} ${r(cy + 26 * s)} ${r(cx - 34 * s)} ${r(cy - 18 * s)} ${r(cx)} ${r(cy - 48 * s)} Z`, strokeWidth: 3.6, fill: 'tint', accent },
      { type: 'path', d: `M ${r(cx)} ${r(cy - 14 * s)} C ${r(cx + 16 * s)} ${r(cy + 2 * s)} ${r(cx + 16 * s)} ${r(cy + 26 * s)} ${r(cx)} ${r(cy + 34 * s)} C ${r(cx - 16 * s)} ${r(cy + 26 * s)} ${r(cx - 16 * s)} ${r(cy + 2 * s)} ${r(cx)} ${r(cy - 14 * s)} Z`, strokeWidth: 2.6, accent },
    ],
  },
  {
    key: 'lightning',
    label: 'ENERGY',
    keywords: ['lightning', 'bolt', 'power', 'energy', 'electric', 'instant', 'shock', 'trigger', 'cue', 'boost', 'fast'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'polyline', points: `${r(cx + 6 * s)},${r(cy - 46 * s)} ${r(cx - 26 * s)},${r(cy + 4 * s)} ${r(cx + 2 * s)},${r(cy + 4 * s)} ${r(cx - 10 * s)},${r(cy + 46 * s)} ${r(cx + 28 * s)},${r(cy - 8 * s)} ${r(cx + 2 * s)},${r(cy - 8 * s)} ${r(cx + 6 * s)},${r(cy - 46 * s)}`, strokeWidth: 3.6, fill: 'tint', accent },
    ],
  },
  {
    key: 'megaphone',
    label: 'CHANNEL',
    keywords: ['megaphone', 'announce', 'youtube', 'audience', 'voice', 'speak', 'marketing', 'brand', 'subscribe', 'share', 'hook', 'viral'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'path', d: `M ${r(cx - 38 * s)} ${r(cy - 12 * s)} L ${r(cx + 20 * s)} ${r(cy - 34 * s)} L ${r(cx + 20 * s)} ${r(cy + 26 * s)} L ${r(cx - 38 * s)} ${r(cy + 8 * s)} Z`, strokeWidth: 3.5, fill: 'tint', accent },
      { type: 'path', d: `M ${r(cx - 26 * s)} ${r(cy + 12 * s)} L ${r(cx - 20 * s)} ${r(cy + 36 * s)} L ${r(cx - 8 * s)} ${r(cy + 36 * s)} L ${r(cx - 14 * s)} ${r(cy + 14 * s)}`, strokeWidth: 3 },
      { type: 'path', d: `M ${r(cx + 32 * s)} ${r(cy - 16 * s)} Q ${r(cx + 44 * s)} ${r(cy - 4 * s)} ${r(cx + 32 * s)} ${r(cy + 10 * s)}`, strokeWidth: 3, accent },
      { type: 'line', x1: r(cx + 36 * s), y1: r(cy - 28 * s), x2: r(cx + 50 * s), y2: r(cy - 36 * s), strokeWidth: 2.6, accent },
    ],
  },
  {
    key: 'crown',
    label: 'MASTER',
    keywords: ['crown', 'king', 'queen', 'leader', 'master', 'elite', 'pro', 'expert', 'authority', 'royal', 'boss'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'polyline', points: `${r(cx - 42 * s)},${r(cy + 26 * s)} ${r(cx - 48 * s)},${r(cy - 22 * s)} ${r(cx - 18 * s)},${r(cy + 2 * s)} ${r(cx)},${r(cy - 34 * s)} ${r(cx + 18 * s)},${r(cy + 2 * s)} ${r(cx + 48 * s)},${r(cy - 22 * s)} ${r(cx + 42 * s)},${r(cy + 26 * s)} ${r(cx - 42 * s)},${r(cy + 26 * s)}`, strokeWidth: 3.6, fill: 'tint', accent },
      { type: 'line', x1: r(cx - 42 * s), y1: r(cy + 36 * s), x2: r(cx + 42 * s), y2: r(cy + 36 * s), strokeWidth: 3.5 },
    ],
  },
  {
    key: 'check',
    label: 'DONE',
    keywords: ['check', 'checkmark', 'done', 'yes', 'right', 'correct', 'verify', 'approve', 'pass', 'complete', 'success', 'rule', 'checklist'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'circle', cx: r(cx), cy: r(cy), r: r(38 * s), strokeWidth: 3.5, fill: 'tint', accent },
      { type: 'polyline', points: `${r(cx - 18 * s)},${r(cy + 2 * s)} ${r(cx - 4 * s)},${r(cy + 16 * s)} ${r(cx + 22 * s)},${r(cy - 14 * s)}`, strokeWidth: 4.5, accent },
    ],
  },
  {
    key: 'mic',
    label: 'VOICE',
    keywords: ['mic', 'microphone', 'audio', 'podcast', 'voice', 'voiceover', 'record', 'sound', 'noise', 'speak', 'talk'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'rect', x: r(cx - 16 * s), y: r(cy - 44 * s), width: r(32 * s), height: r(50 * s), rx: r(16 * s), strokeWidth: 3.5, fill: 'tint', accent },
      { type: 'path', d: `M ${r(cx - 30 * s)} ${r(cy - 6 * s)} A ${r(30 * s)} ${r(30 * s)} 0 0 0 ${r(cx + 30 * s)} ${r(cy - 6 * s)}`, strokeWidth: 3.4 },
      { type: 'line', x1: r(cx), y1: r(cy + 24 * s), x2: r(cx), y2: r(cy + 42 * s), strokeWidth: 3.6 },
      { type: 'line', x1: r(cx - 18 * s), y1: r(cy + 42 * s), x2: r(cx + 18 * s), y2: r(cy + 42 * s), strokeWidth: 3.6 },
    ],
  },
  {
    key: 'camera',
    label: 'VIDEO',
    keywords: ['video', 'camera', 'film', 'clip', 'edit', 'capcut', 'shoot', 'record', 'lens', 'cinema', 'movie'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'rect', x: r(cx - 44 * s), y: r(cy - 24 * s), width: r(88 * s), height: r(56 * s), rx: r(8 * s), strokeWidth: 3.5, fill: 'tint' },
      { type: 'polyline', points: `${r(cx - 18 * s)},${r(cy - 24 * s)} ${r(cx - 10 * s)},${r(cy - 38 * s)} ${r(cx + 10 * s)},${r(cy - 38 * s)} ${r(cx + 18 * s)},${r(cy - 24 * s)}`, strokeWidth: 3.2 },
      { type: 'circle', cx: r(cx), cy: r(cy + 4 * s), r: r(16 * s), strokeWidth: 3.4, accent, fill: 'none' },
      { type: 'circle', cx: r(cx), cy: r(cy + 4 * s), r: r(6 * s), strokeWidth: 2, accent, fill: 'solid' },
    ],
  },
  {
    key: 'coffee',
    label: 'MORNING',
    keywords: ['coffee', 'morning', 'drink', 'cup', 'tea', 'break', 'relax', 'cafe', 'cuppa'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'path', d: `M ${r(cx - 28 * s)} ${r(cy - 10 * s)} L ${r(cx + 24 * s)} ${r(cy - 10 * s)} L ${r(cx + 18 * s)} ${r(cy + 34 * s)} L ${r(cx - 22 * s)} ${r(cy + 34 * s)} Z`, strokeWidth: 3.5, fill: 'tint', accent },
      { type: 'path', d: `M ${r(cx + 24 * s)} ${r(cy - 2 * s)} C ${r(cx + 44 * s)} ${r(cy - 2 * s)} ${r(cx + 44 * s)} ${r(cy + 22 * s)} ${r(cx + 21 * s)} ${r(cy + 22 * s)}`, strokeWidth: 3.2 },
      { type: 'path', d: `M ${r(cx - 12 * s)} ${r(cy - 20 * s)} Q ${r(cx - 18 * s)} ${r(cy - 32 * s)} ${r(cx - 8 * s)} ${r(cy - 40 * s)}`, strokeWidth: 2.5, accent },
      { type: 'path', d: `M ${r(cx + 6 * s)} ${r(cy - 20 * s)} Q ${r(cx)} ${r(cy - 32 * s)} ${r(cx + 10 * s)} ${r(cy - 40 * s)}`, strokeWidth: 2.5, accent },
    ],
  },
  {
    key: 'map',
    label: 'PATH',
    keywords: ['map', 'path', 'road', 'route', 'journey', 'bridge', 'milestone', 'direction', 'step', 'steps', 'compass'],
    draw: (cx, cy, s, accent = true) => [
      { type: 'path', d: `M ${r(cx - 46 * s)} ${r(cy + 32 * s)} Q ${r(cx - 14 * s)} ${r(cy + 28 * s)} ${r(cx - 8 * s)} ${r(cy)} Q ${r(cx - 2 * s)} ${r(cy - 28 * s)} ${r(cx + 38 * s)} ${r(cy - 24 * s)}`, strokeWidth: 3.6, dashed: true },
      { type: 'circle', cx: r(cx - 44 * s), cy: r(cy + 30 * s), r: r(8 * s), strokeWidth: 3, fill: 'solid' },
      { type: 'path', d: `M ${r(cx + 38 * s)} ${r(cy - 24 * s)} L ${r(cx + 24 * s)} ${r(cy - 48 * s)} A ${r(14 * s)} ${r(14 * s)} 0 1 1 ${r(cx + 52 * s)} ${r(cy - 48 * s)} Z`, strokeWidth: 3, fill: 'tint', accent },
    ],
  },
  {
    key: 'personHappy',
    label: 'HAPPY',
    keywords: ['celebrate', 'excited', 'happy', 'smile', 'confident', 'ready', 'proud', 'cheers', 'hands up'],
    draw: (cx, cy, s, accent = true) => drawPerson(cx, cy, s, 'happy', accent),
  },
  {
    key: 'personThink',
    label: 'WONDER',
    keywords: ['wonder', 'confused', 'question', 'why', 'curious', 'doubt', 'unsure', 'ponder', 'hmm', 'mystery'],
    draw: (cx, cy, s, accent = true) => drawPerson(cx, cy, s, 'think', accent),
  },
  {
    key: 'person',
    label: 'YOU',
    keywords: ['person', 'people', 'human', 'you', 'man', 'woman', 'user', 'founder', 'creator', 'runner', 'stick figure', 'hero', 'character', 'student'],
    draw: (cx, cy, s, accent = false) => drawPerson(cx, cy, s, 'neutral', accent),
  },
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'over', 'under', 'then',
  'when', 'what', 'your', 'their', 'about', 'after', 'before', 'draws', 'draw', 'drawn',
  'drawing', 'sketch', 'doodle', 'simple', 'minimal', 'clean', 'ink', 'black', 'white',
  'whiteboard', 'showing', 'shows', 'show', 'above', 'below', 'beside', 'next', 'side',
  'left', 'right', 'middle', 'center', 'icon', 'style', 'like', 'very', 'just', 'make',
  'scene', 'figure', 'line', 'lines', 'hand', 'big', 'small', 'tiny', 'large', 'two',
  'three', 'four', 'one', 'are', 'was', 'were', 'have', 'has', 'had', 'not', 'but',
]);

function extractLabels(text: string): string[] {
  const labels: string[] = [];
  const pushUnique = (raw: string) => {
    const clean = raw.trim().replace(/^["'`]+|["'`.,;:!?]+$/g, '').slice(0, 18).toUpperCase();
    if (clean.length >= 2 && !labels.includes(clean)) labels.push(clean);
  };

  // Quoted callouts first
  const quotes = text.match(/["“']([^"”']{2,20})["”']/g) ?? [];
  quotes.forEach((q) => pushUnique(q));

  // Numbers / percentages / days / years / currency
  const metrics = text.match(/(?:day|step|phase|rule|year)\s*#?\d+|\$?\d+(?:\.\d+)?%?(?:\s?(?:min|mins|hr|hrs|days|x))?/gi) ?? [];
  metrics.forEach((m) => pushUnique(m));

  // Meaningful keywords
  const words = text
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w.toLowerCase()));
  for (const w of words) {
    if (labels.length >= 5) break;
    pushUnique(w);
  }
  return labels.slice(0, 5);
}

function findMatchingMotifs(text: string, preferStickFigures: boolean): MotifDef[] {
  const lower = text.toLowerCase();
  const scored = MOTIFS.map((m) => {
    let score = 0;
    for (const kw of m.keywords) {
      if (lower.includes(kw)) {
        score += kw.includes(' ') ? 3 : 2;
      }
    }
    if (preferStickFigures && m.key.startsWith('person')) score += 1;
    return { motif: m, score };
  })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  const unique: MotifDef[] = [];
  for (const s of scored) {
    if (unique.length >= 3) break;
    if (!unique.some((u) => u.key === s.motif.key)) {
      unique.push(s.motif);
    }
  }

  if (unique.length === 0) {
    if (preferStickFigures) {
      unique.push(MOTIFS.find((m) => m.key === 'personThink')!);
    } else if (/why|\?|question/.test(lower)) {
      unique.push(MOTIFS.find((m) => m.key === 'personThink')!);
    } else {
      unique.push(MOTIFS.find((m) => m.key === 'lightbulb')!);
    }
  }
  return unique;
}

function splitIntoClauses(desc: string): string[] {
  const raw = desc
    .split(/\s*(?:->|→|\bvs\.?\b|\bversus\b|\bthen\b|\band then\b|;|\|)\s*/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);
  return raw.slice(0, 3);
}

function makeChecklistItems(desc: string, fallbackLabels: string[]): string[] {
  const numbered = desc.match(/(?:\d+[\.\)]\s*|-\s*|\*\s*)([^,;\n]+)/g);
  if (numbered && numbered.length >= 2) {
    return numbered
      .map((s) => s.replace(/^(?:\d+[\.\)]\s*|-\s*|\*\s*)/, '').trim().slice(0, 22).toUpperCase())
      .slice(0, 4);
  }
  const commas = desc.split(/,|\band\b/i).map((s) => s.trim()).filter((s) => s.length >= 3 && s.length <= 28);
  if (commas.length >= 3) {
    return commas.slice(0, 4).map((s) => s.slice(0, 22).toUpperCase());
  }
  return fallbackLabels.slice(0, 3).map((l) => l.slice(0, 20));
}

export function composeSketchFromDescription(
  description: string,
  title = '',
  textCue = '',
  style = 'minimal ink doodle'
): SceneDoodle {
  const source = [description, title, textCue].filter(Boolean).join(' ').trim();
  const primaryText = description.trim() || title.trim() || textCue.trim() || 'Big idea sketch';
  const lower = primaryText.toLowerCase();
  const preferStickFigures = style.includes('stick-figure');
  const preferDiagram = style.includes('flowchart') || style.includes('diagram');

  const labels = extractLabels(primaryText);
  const clauses = splitIntoClauses(primaryText);
  const matched = findMatchingMotifs(source, preferStickFigures);

  // Layout 0: Real multi-layer narrative scene (characters, muscular/hair/beard/glasses/hat,
  // hands holding phone/laptop/coffee/book/dumbbell, inside car/room/gym/street/nature)
  if (!preferDiagram) {
    const narrative = tryComposeNarrativeScene(primaryText);
    if (narrative) return narrative;
  }

  const elements: DoodleElement[] = [];

  // Layout 1: Comparison (VS / before vs after / problem vs solution)
  if (/\bvs\.?\b|\bversus\b|\bcompare\b|\bcontrast\b|\bbefore\b.*\bafter\b|\bmyth\b.*\breality\b|\binstead of\b/.test(lower)) {
    const leftClause = clauses[0] || primaryText;
    const rightClause = clauses[1] || primaryText;
    const leftMotif = findMatchingMotifs(leftClause, preferStickFigures)[0] || MOTIFS.find((m) => m.key === 'warning')!;
    const rightMotif = findMatchingMotifs(rightClause, preferStickFigures)[0] || MOTIFS.find((m) => m.key === 'check')!;
    const leftLabel = extractLabels(leftClause)[0] || leftMotif.label;
    const rightLabel = extractLabels(rightClause)[0] || rightMotif.label;

    elements.push(
      { type: 'rect', x: 75, y: 88, width: 280, height: 256, rx: 14, strokeWidth: 2.6, fill: 'none' },
      { type: 'rect', x: 445, y: 88, width: 280, height: 256, rx: 14, strokeWidth: 2.6, accent: true, fill: 'tint' },
      { type: 'line', x1: 400, y1: 92, x2: 400, y2: 342, strokeWidth: 2.4, dashed: true },
      { type: 'circle', cx: 400, cy: 215, r: 24, strokeWidth: 2.8, fill: 'solid', accent: true },
      { type: 'text', x: 400, y: 222, text: 'VS', size: 20, anchor: 'middle' },
      ...leftMotif.draw(215, 198, 1.05, false),
      ...rightMotif.draw(585, 198, 1.05, true),
      { type: 'text', x: 215, y: 314, text: leftLabel, size: 22, anchor: 'middle' },
      { type: 'text', x: 585, y: 314, text: rightLabel, size: 22, anchor: 'middle', accent: true }
    );
    return { viewBox: '0 0 800 450', elements };
  }

  // Layout 2: Cycle / Habit Loop
  if (/\bloop\b|\bcycle\b|\brepeat\b|\bflywheel\b|\bfeedback\b|\bover and over\b/.test(lower)) {
    const loopMotifs = [
      matched[0] || MOTIFS.find((m) => m.key === 'lightning')!,
      matched[1] || MOTIFS.find((m) => m.key === 'person')!,
      matched[2] || MOTIFS.find((m) => m.key === 'trophy')!,
    ];
    const loopLabels = [
      labels[0] || 'CUE',
      labels[1] || 'ACTION',
      labels[2] || 'REWARD',
    ];
    const positions = [
      { cx: 400, cy: 130 },
      { cx: 560, cy: 274 },
      { cx: 240, cy: 274 },
    ];
    elements.push(
      ...makeArrow(456, 134, 540, 210, -28, true),
      ...makeArrow(486, 290, 314, 290, -28, true),
      ...makeArrow(260, 210, 344, 134, -28, true)
    );
    positions.forEach((p, idx) => {
      elements.push(
        ...loopMotifs[idx].draw(p.cx, p.cy - 6, 0.72, idx === 2),
        { type: 'text', x: p.cx, y: p.cy + 56, text: loopLabels[idx], size: 20, anchor: 'middle', accent: idx === 2 }
      );
    });
    return { viewBox: '0 0 800 450', elements };
  }

  // Layout 3: Checklist / Steps / Rules
  if (/\bchecklist\b|\brules\b|\btips\b|\breasons\b|\blist\b|\bsecrets\b|\bhabits\b/.test(lower)) {
    const items = makeChecklistItems(primaryText, labels);
    const sideMotif = matched[0] || MOTIFS.find((m) => m.key === 'lightbulb')!;
    elements.push(
      { type: 'rect', x: 86, y: 84, width: 392, height: 268, rx: 14, strokeWidth: 3.2, fill: 'none' },
      { type: 'rect', x: 214, y: 70, width: 136, height: 28, rx: 6, strokeWidth: 3, fill: 'tint', accent: true },
      { type: 'text', x: 282, y: 90, text: labels[0] || 'KEY LIST', size: 17, anchor: 'middle', accent: true }
    );
    items.slice(0, 4).forEach((item, idx) => {
      const y = 138 + idx * 54;
      elements.push(
        { type: 'rect', x: 118, y: y - 16, width: 26, height: 26, rx: 5, strokeWidth: 2.8, fill: idx === 0 ? 'tint' : 'none', accent: idx === 0 },
        { type: 'polyline', points: `${124},${y - 3} ${129},${y + 3} ${139},${y - 10}`, strokeWidth: 3, accent: true },
        { type: 'text', x: 162, y: y + 4, text: item, size: 22, anchor: 'start' },
        { type: 'line', x1: 162, y1: y + 14, x2: 448, y2: y + 14, strokeWidth: 1.6, dashed: true }
      );
    });
    elements.push(...sideMotif.draw(618, 214, 1.35, true));
    return { viewBox: '0 0 800 450', elements };
  }

  // Layout 4: Timeline / Journey
  if (/\btimeline\b|\bhistory\b|\bjourney\b|\bphase\b|\byear\b|\bday\s*\d+/.test(lower) && !/\bchart\b|\bgraph\b/.test(lower)) {
    const milestoneLabels =
      labels.length >= 3
        ? labels.slice(0, 3)
        : [labels[0] || 'START', labels[1] || 'SHIFT', 'NOW'];
    const xs = [160, 400, 640];
    elements.push(
      { type: 'line', x1: 100, y1: 276, x2: 690, y2: 276, strokeWidth: 3.8, accent: false },
      ...makeArrow(650, 276, 718, 276, 0, true)
    );
    xs.forEach((x, idx) => {
      const m = matched[idx] || matched[0];
      elements.push(
        ...m.draw(x, 168, idx === 1 ? 0.96 : 0.82, idx === 1),
        { type: 'circle', cx: x, cy: 276, r: 12, strokeWidth: 3.2, fill: idx === 1 ? 'solid' : 'tint', accent: idx === 1 },
        { type: 'text', x, y: 318, text: milestoneLabels[idx], size: 21, anchor: 'middle', accent: idx === 1 }
      );
    });
    return { viewBox: '0 0 800 450', elements };
  }

  // Layout 5: Flow / Process (A -> B -> C or flowchart style)
  if (
    preferDiagram ||
    clauses.length >= 2 ||
    /->|→|\bthen\b|\bleads to\b|\bcauses\b|\bbecomes\b/.test(lower)
  ) {
    const stageCount = clauses.length >= 3 ? 3 : 2;
    const xs = stageCount === 3 ? [155, 400, 645] : [225, 575];
    const stageMotifs = xs.map((_, idx) => {
      const c = clauses[idx] || '';
      return findMatchingMotifs(c || source, preferStickFigures)[idx % matched.length] || matched[0];
    });

    xs.forEach((x, idx) => {
      const m = stageMotifs[idx];
      const lbl = (clauses[idx] && extractLabels(clauses[idx])[0]) || labels[idx] || m.label;
      if (preferDiagram) {
        elements.push({
          type: 'rect',
          x: x - 86,
          y: 108,
          width: 172,
          height: 216,
          rx: 12,
          strokeWidth: 2.6,
          fill: idx === xs.length - 1 ? 'tint' : 'none',
          accent: idx === xs.length - 1,
        });
      }
      elements.push(
        ...m.draw(x, 194, stageCount === 3 ? 0.92 : 1.15, idx === xs.length - 1),
        {
          type: 'text',
          x,
          y: 300,
          text: lbl,
          size: 21,
          anchor: 'middle',
          accent: idx === xs.length - 1,
        }
      );
      if (idx < xs.length - 1) {
        const nextX = xs[idx + 1];
        elements.push(
          ...makeArrow(x + (stageCount === 3 ? 90 : 108), 198, nextX - (stageCount === 3 ? 90 : 108), 198, 20, true)
        );
      }
    });
    return { viewBox: '0 0 800 450', elements };
  }

  // Layout 6: Chart / Decline or Growth
  if (/\bchart\b|\bgraph\b|\bcurve\b|\bdrop\b|\bcliff\b|\bcrash\b|\bpercent\b|%/.test(lower)) {
    const isDrop = /\bdrop\b|\bcliff\b|\bcrash\b|\bfall\b|\bquit\b|\bfail\b|\blose\b|\bdecline\b/.test(lower);
    const chartMotif = MOTIFS.find((m) => m.key === (isDrop ? 'chartDown' : 'chartUp'))!;
    const companion = matched.find((m) => m.key !== chartMotif.key) || MOTIFS.find((m) => m.key === 'personThink')!;
    const badge = labels.find((l) => /\d|%/.test(l)) || labels[0] || (isDrop ? 'BIG DROP' : 'GROWTH');

    elements.push(
      ...chartMotif.draw(320, 214, 1.95, true),
      ...companion.draw(618, 218, 1.05, false),
      { type: 'rect', x: 108, y: 84, width: 156, height: 42, rx: 8, strokeWidth: 2.8, fill: 'tint', accent: true },
      { type: 'text', x: 186, y: 112, text: badge, size: 22, anchor: 'middle', accent: true }
    );
    return { viewBox: '0 0 800 450', elements };
  }

  // Layout 7: Single Hero + Supporting Motif + Label
  const hero = matched[0];
  const secondary = matched[1];
  const heroLabel = labels[0] || hero.label;
  const subLabel = labels[1];

  if (secondary) {
    elements.push(
      ...hero.draw(290, 204, 1.48, true),
      ...makeArrow(406, 206, 488, 206, 18, true),
      ...secondary.draw(586, 208, 1.18, false),
      { type: 'text', x: 290, y: 318, text: heroLabel, size: 24, anchor: 'middle', accent: true },
      ...(subLabel
        ? [{ type: 'text' as const, x: 586, y: 318, text: subLabel, size: 21, anchor: 'middle' as const }]
        : [])
    );
  } else {
    elements.push(
      {
        type: 'path',
        d: 'M 400 100 A 104 104 0 1 0 400 308 A 104 104 0 1 0 400 100 Z',
        strokeWidth: 2,
        dashed: true,
        accent: true,
      },
      ...hero.draw(400, 202, 1.55, true),
      { type: 'rect', x: 270, y: 312, width: 260, height: 40, rx: 8, strokeWidth: 2.6, fill: 'tint', accent: true },
      { type: 'text', x: 400, y: 340, text: heroLabel, size: 22, anchor: 'middle', accent: true }
    );
  }

  return { viewBox: '0 0 800 450', elements };
}
