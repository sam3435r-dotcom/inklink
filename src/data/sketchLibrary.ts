import { type SceneDoodle } from '../types';

export interface LibrarySketch {
  id: string;
  name: string;
  category: 'Concepts' | 'Data' | 'Process' | 'Story';
  keywords: string[];
  description: string;
  doodle: SceneDoodle;
}

export const SKETCH_LIBRARY: LibrarySketch[] = [
  {
    id: 'lightbulb-idea',
    name: 'Breakthrough Idea',
    category: 'Concepts',
    keywords: ['idea', 'secret', 'why', 'discover', 'think', 'insight', 'solution', 'truth', 'spark'],
    description: 'Glowing lightbulb with radiating sketch lines and a curved arrow calling out the key insight.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        {
          type: 'path',
          d: 'M 335 232 C 296 196, 300 112, 400 108 C 500 112, 504 196, 465 232 C 446 250, 444 268, 440 286 L 360 286 C 356 268, 354 250, 335 232 Z',
          strokeWidth: 4.2,
          fill: 'tint',
        },
        { type: 'line', x1: 358, y1: 304, x2: 442, y2: 304, strokeWidth: 4 },
        { type: 'line', x1: 364, y1: 322, x2: 436, y2: 322, strokeWidth: 4 },
        { type: 'path', d: 'M 378 338 Q 400 356 422 338', strokeWidth: 4 },
        { type: 'path', d: 'M 380 286 L 380 228 Q 400 202 420 228 L 420 286', strokeWidth: 3 },
        { type: 'line', x1: 400, y1: 62, x2: 400, y2: 88, strokeWidth: 4, accent: true },
        { type: 'line', x1: 278, y1: 112, x2: 302, y2: 128, strokeWidth: 4, accent: true },
        { type: 'line', x1: 522, y1: 112, x2: 498, y2: 128, strokeWidth: 4, accent: true },
        { type: 'line', x1: 254, y1: 184, x2: 284, y2: 184, strokeWidth: 4, accent: true },
        { type: 'line', x1: 546, y1: 184, x2: 516, y2: 184, strokeWidth: 4, accent: true },
        { type: 'path', d: 'M 548 272 Q 510 264 472 240', strokeWidth: 3 },
        { type: 'polyline', points: '488,236 470,239 479,255', strokeWidth: 3 },
        { type: 'text', x: 615, y: 274, text: 'KEY INSIGHT', size: 22, anchor: 'middle' },
      ],
    },
  },
  {
    id: 'growth-curve',
    name: 'Exponential Growth',
    category: 'Data',
    keywords: ['grow', 'growth', 'compound', 'money', 'revenue', 'percent', 'scale', 'chart', 'graph', 'rise', 'year'],
    description: 'Hand-drawn XY chart comparing steady flat effort with a rising exponential curve.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        { type: 'line', x1: 140, y1: 332, x2: 670, y2: 332, strokeWidth: 4.2 },
        { type: 'polyline', points: '656,322 672,332 656,342', strokeWidth: 4 },
        { type: 'line', x1: 140, y1: 332, x2: 140, y2: 78, strokeWidth: 4.2 },
        { type: 'polyline', points: '130,92 140,76 150,92', strokeWidth: 4 },
        { type: 'line', x1: 140, y1: 278, x2: 632, y2: 182, strokeWidth: 2.5, dashed: true },
        {
          type: 'path',
          d: 'M 140 330 C 260 326, 380 318, 468 250 C 538 196, 580 132, 636 74',
          strokeWidth: 4.8,
          accent: true,
        },
        { type: 'polyline', points: '616,74 638,72 636,94', strokeWidth: 4.2, accent: true },
        { type: 'circle', cx: 468, cy: 250, r: 9, strokeWidth: 3, fill: 'solid', accent: true },
        { type: 'line', x1: 468, y1: 250, x2: 468, y2: 332, strokeWidth: 2, dashed: true },
        { type: 'text', x: 468, y: 360, text: 'TIPPING POINT', size: 19, anchor: 'middle' },
        { type: 'text', x: 96, y: 204, text: 'VALUE', size: 19, anchor: 'middle' },
        { type: 'text', x: 320, y: 196, text: 'LINEAR', size: 18, anchor: 'middle' },
        { type: 'text', x: 562, y: 112, text: 'COMPOUND', size: 19, anchor: 'middle', accent: true },
      ],
    },
  },
  {
    id: 'vs-comparison',
    name: 'Versus Comparison',
    category: 'Concepts',
    keywords: ['vs', 'versus', 'compare', 'difference', 'contrast', 'wrong', 'right', 'myth', 'old', 'new', 'better'],
    description: 'Two balanced comparison cards split by a bold hand-drawn VS divider.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        { type: 'rect', x: 100, y: 102, width: 248, height: 224, rx: 14, strokeWidth: 3.8, fill: 'none' },
        { type: 'text', x: 224, y: 146, text: 'OLD WAY', size: 22, anchor: 'middle' },
        { type: 'line', x1: 150, y1: 164, x2: 298, y2: 164, strokeWidth: 2.5 },
        { type: 'line', x1: 186, y1: 202, x2: 262, y2: 278, strokeWidth: 4.5, accent: true },
        { type: 'line', x1: 262, y1: 202, x2: 186, y2: 278, strokeWidth: 4.5, accent: true },
        { type: 'circle', cx: 400, cy: 214, r: 30, strokeWidth: 3.5, fill: 'tint' },
        { type: 'text', x: 400, y: 222, text: 'VS', size: 22, anchor: 'middle' },
        { type: 'rect', x: 452, y: 102, width: 248, height: 224, rx: 14, strokeWidth: 3.8, fill: 'tint', accent: true },
        { type: 'text', x: 576, y: 146, text: 'BETTER WAY', size: 22, anchor: 'middle', accent: true },
        { type: 'line', x1: 500, y1: 164, x2: 652, y2: 164, strokeWidth: 2.5 },
        { type: 'polyline', points: '528,240 562,276 628,198', strokeWidth: 5, accent: true },
      ],
    },
  },
  {
    id: 'cycle-loop',
    name: 'Four-Step Loop',
    category: 'Process',
    keywords: ['loop', 'cycle', 'habit', 'system', 'repeat', 'process', 'feedback', 'engine', 'wheel'],
    description: 'Four rounded boxes connected clockwise by curved ink arrows forming a continuous feedback loop.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        { type: 'rect', x: 320, y: 66, width: 160, height: 54, rx: 12, strokeWidth: 3.5 },
        { type: 'text', x: 400, y: 100, text: '1. TRIGGER', size: 21, anchor: 'middle' },
        { type: 'rect', x: 534, y: 184, width: 166, height: 54, rx: 12, strokeWidth: 3.5 },
        { type: 'text', x: 617, y: 218, text: '2. ACTION', size: 21, anchor: 'middle' },
        { type: 'rect', x: 320, y: 300, width: 160, height: 54, rx: 12, strokeWidth: 3.5, accent: true },
        { type: 'text', x: 400, y: 334, text: '3. RESULT', size: 21, anchor: 'middle', accent: true },
        { type: 'rect', x: 100, y: 184, width: 166, height: 54, rx: 12, strokeWidth: 3.5 },
        { type: 'text', x: 183, y: 218, text: '4. REPEAT', size: 21, anchor: 'middle' },
        { type: 'path', d: 'M 490 94 Q 584 102 612 174', strokeWidth: 3.5, accent: true },
        { type: 'polyline', points: '599,162 613,176 623,158', strokeWidth: 3.5, accent: true },
        { type: 'path', d: 'M 612 248 Q 582 320 492 328', strokeWidth: 3.5 },
        { type: 'polyline', points: '506,317 490,328 506,339', strokeWidth: 3.5 },
        { type: 'path', d: 'M 308 328 Q 214 318 184 248', strokeWidth: 3.5 },
        { type: 'polyline', points: '176,264 184,246 198,260', strokeWidth: 3.5 },
        { type: 'path', d: 'M 184 174 Q 216 102 310 94', strokeWidth: 3.5 },
        { type: 'polyline', points: '294,84 312,94 296,106', strokeWidth: 3.5 },
        { type: 'circle', cx: 400, cy: 211, r: 34, strokeWidth: 2.5, fill: 'tint' },
        { type: 'text', x: 400, y: 218, text: 'LOOP', size: 18, anchor: 'middle' },
      ],
    },
  },
  {
    id: 'calendar-streak',
    name: 'Calendar Streak',
    category: 'Data',
    keywords: ['day', 'week', 'month', 'calendar', 'streak', 'date', 'schedule', 'deadline', 'daily'],
    description: 'Hand-drawn wall calendar grid with checkmarks and one circled turning-point day.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        { type: 'rect', x: 205, y: 80, width: 390, height: 266, rx: 14, strokeWidth: 4 },
        { type: 'rect', x: 205, y: 80, width: 390, height: 50, rx: 12, strokeWidth: 3.5, fill: 'tint' },
        { type: 'path', d: 'M 285 58 C 285 44, 305 44, 305 58 L 305 92', strokeWidth: 4 },
        { type: 'path', d: 'M 390 58 C 390 44, 410 44, 410 58 L 410 92', strokeWidth: 4 },
        { type: 'path', d: 'M 495 58 C 495 44, 515 44, 515 58 L 515 92', strokeWidth: 4 },
        { type: 'text', x: 400, y: 112, text: 'TIMELINE', size: 22, anchor: 'middle' },
        { type: 'line', x1: 205, y1: 184, x2: 595, y2: 184, strokeWidth: 2 },
        { type: 'line', x1: 205, y1: 238, x2: 595, y2: 238, strokeWidth: 2 },
        { type: 'line', x1: 205, y1: 292, x2: 595, y2: 292, strokeWidth: 2 },
        { type: 'line', x1: 302, y1: 130, x2: 302, y2: 346, strokeWidth: 2 },
        { type: 'line', x1: 400, y1: 130, x2: 400, y2: 346, strokeWidth: 2 },
        { type: 'line', x1: 498, y1: 130, x2: 498, y2: 346, strokeWidth: 2 },
        { type: 'polyline', points: '238,158 250,170 272,144', strokeWidth: 3.5 },
        { type: 'polyline', points: '336,158 348,170 370,144', strokeWidth: 3.5 },
        { type: 'polyline', points: '434,158 446,170 468,144', strokeWidth: 3.5 },
        { type: 'polyline', points: '532,158 544,170 566,144', strokeWidth: 3.5 },
        { type: 'polyline', points: '238,212 250,224 272,198', strokeWidth: 3.5 },
        { type: 'circle', cx: 350, cy: 211, r: 22, strokeWidth: 3.5, accent: true },
        { type: 'line', x1: 338, y1: 199, x2: 362, y2: 223, strokeWidth: 4, accent: true },
        { type: 'line', x1: 362, y1: 199, x2: 338, y2: 223, strokeWidth: 4, accent: true },
      ],
    },
  },
  {
    id: 'staircase-progress',
    name: 'Step-by-Step Staircase',
    category: 'Process',
    keywords: ['step', 'climb', 'progress', 'plan', 'build', 'roadmap', 'achieve', 'goal', 'stage'],
    description: 'Ascending staircase of four milestones topped with a waving finish flag.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        { type: 'polyline', points: '112,336 226,336 226,282 340,282 340,228 454,228 454,174 568,174 568,120 692,120', strokeWidth: 4.5 },
        { type: 'text', x: 168, y: 318, text: 'STEP 1', size: 18, anchor: 'middle' },
        { type: 'text', x: 284, y: 264, text: 'STEP 2', size: 18, anchor: 'middle' },
        { type: 'text', x: 398, y: 210, text: 'STEP 3', size: 18, anchor: 'middle', accent: true },
        { type: 'text', x: 512, y: 156, text: 'STEP 4', size: 18, anchor: 'middle' },
        { type: 'circle', cx: 398, cy: 136, r: 15, strokeWidth: 3.5 },
        { type: 'line', x1: 398, y1: 151, x2: 398, y2: 194, strokeWidth: 3.5 },
        { type: 'line', x1: 398, y1: 165, x2: 374, y2: 148, strokeWidth: 3.5 },
        { type: 'line', x1: 398, y1: 165, x2: 422, y2: 146, strokeWidth: 3.5 },
        { type: 'line', x1: 398, y1: 194, x2: 382, y2: 226, strokeWidth: 3.5 },
        { type: 'line', x1: 398, y1: 194, x2: 414, y2: 226, strokeWidth: 3.5 },
        { type: 'line', x1: 626, y1: 120, x2: 626, y2: 58, strokeWidth: 4 },
        { type: 'path', d: 'M 626 60 L 692 76 L 626 92 Z', strokeWidth: 3.5, fill: 'tint', accent: true },
        { type: 'text', x: 642, y: 108, text: 'GOAL', size: 18, anchor: 'middle', accent: true },
      ],
    },
  },
  {
    id: 'tactical-pitch',
    name: 'Football Tactics Board',
    category: 'Story',
    keywords: ['football', 'soccer', 'pitch', 'tactic', 'offside', 'match', 'team', 'coach', 'striker', 'pass', 'press'],
    description: 'Top-down whiteboard football pitch with pressing arrows and player formation markers.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        { type: 'rect', x: 112, y: 74, width: 576, height: 276, rx: 8, strokeWidth: 4, fill: 'none' },
        { type: 'line', x1: 400, y1: 74, x2: 400, y2: 350, strokeWidth: 3 },
        { type: 'circle', cx: 400, cy: 212, r: 44, strokeWidth: 3 },
        { type: 'circle', cx: 400, cy: 212, r: 4, strokeWidth: 2, fill: 'solid' },
        { type: 'rect', x: 112, y: 142, width: 82, height: 140, rx: 2, strokeWidth: 3 },
        { type: 'rect', x: 606, y: 142, width: 82, height: 140, rx: 2, strokeWidth: 3 },
        // Defenders
        { type: 'circle', cx: 290, cy: 128, r: 12, strokeWidth: 3.5 },
        { type: 'circle', cx: 290, cy: 184, r: 12, strokeWidth: 3.5 },
        { type: 'circle', cx: 290, cy: 240, r: 12, strokeWidth: 3.5 },
        { type: 'circle', cx: 290, cy: 296, r: 12, strokeWidth: 3.5 },
        // Offside / high line dashed
        { type: 'line', x1: 312, y1: 78, x2: 312, y2: 346, strokeWidth: 2.5, dashed: true, accent: true },
        // Attackers (X marks)
        { type: 'line', x1: 448, y1: 142, x2: 468, y2: 162, strokeWidth: 4, accent: true },
        { type: 'line', x1: 468, y1: 142, x2: 448, y2: 162, strokeWidth: 4, accent: true },
        { type: 'line', x1: 486, y1: 256, x2: 506, y2: 276, strokeWidth: 4, accent: true },
        { type: 'line', x1: 506, y1: 256, x2: 486, y2: 276, strokeWidth: 4, accent: true },
        // Passing arrow
        { type: 'path', d: 'M 442 162 Q 368 188 266 202', strokeWidth: 3.5, accent: true },
        { type: 'polyline', points: '282,190 264,203 284,210', strokeWidth: 3.5, accent: true },
        { type: 'text', x: 356, y: 102, text: 'HIGH LINE', size: 17, anchor: 'middle', accent: true },
      ],
    },
  },
  {
    id: 'timeline-ribbon',
    name: 'Historical Timeline',
    category: 'Story',
    keywords: ['history', 'era', 'century', 'ancient', 'war', 'origin', 'timeline', 'first', 'modern', 'then'],
    description: 'Horizontal timeline line with three milestone nodes pointing to key turning points.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        { type: 'line', x1: 94, y1: 222, x2: 706, y2: 222, strokeWidth: 4.5 },
        { type: 'polyline', points: '690,210 708,222 690,234', strokeWidth: 4.2 },
        { type: 'circle', cx: 190, cy: 222, r: 12, strokeWidth: 3.5, fill: 'tint' },
        { type: 'circle', cx: 400, cy: 222, r: 14, strokeWidth: 3.8, fill: 'solid', accent: true },
        { type: 'circle', cx: 604, cy: 222, r: 12, strokeWidth: 3.5, fill: 'tint' },
        { type: 'line', x1: 190, y1: 210, x2: 190, y2: 150, strokeWidth: 2.8 },
        { type: 'rect', x: 118, y: 94, width: 144, height: 54, rx: 10, strokeWidth: 3 },
        { type: 'text', x: 190, y: 128, text: 'ORIGIN', size: 20, anchor: 'middle' },
        { type: 'line', x1: 400, y1: 236, x2: 400, y2: 286, strokeWidth: 3, accent: true },
        { type: 'rect', x: 312, y: 286, width: 176, height: 54, rx: 10, strokeWidth: 3.5, fill: 'tint', accent: true },
        { type: 'text', x: 400, y: 320, text: 'TURNING POINT', size: 19, anchor: 'middle', accent: true },
        { type: 'line', x1: 604, y1: 210, x2: 604, y2: 150, strokeWidth: 2.8 },
        { type: 'rect', x: 532, y: 94, width: 144, height: 54, rx: 10, strokeWidth: 3 },
        { type: 'text', x: 604, y: 128, text: 'TODAY', size: 20, anchor: 'middle' },
      ],
    },
  },
  {
    id: 'rocket-launch',
    name: 'Breakout Launch',
    category: 'Story',
    keywords: ['launch', 'start', 'fast', 'boom', 'explode', 'startup', 'rocket', 'momentum', 'growth'],
    description: 'Hand-drawn rocket lifting off diagonally over a puff of exhaust clouds.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        { type: 'path', d: 'M 400 72 C 446 118, 456 196, 444 268 L 356 268 C 344 196, 354 118, 400 72 Z', strokeWidth: 4.2, fill: 'tint' },
        { type: 'path', d: 'M 358 212 L 312 268 L 356 268', strokeWidth: 3.8 },
        { type: 'path', d: 'M 442 212 L 488 268 L 444 268', strokeWidth: 3.8 },
        { type: 'circle', cx: 400, cy: 162, r: 22, strokeWidth: 3.8, fill: 'none' },
        { type: 'path', d: 'M 378 272 Q 400 342 422 272', strokeWidth: 4, fill: 'tint', accent: true },
        { type: 'path', d: 'M 390 272 Q 400 318 410 272', strokeWidth: 3, accent: true },
        { type: 'path', d: 'M 294 338 C 288 308, 326 296, 350 318 C 378 296, 422 296, 450 318 C 474 296, 512 308, 506 338 Z', strokeWidth: 3.5 },
        { type: 'line', x1: 230, y1: 120, x2: 264, y2: 120, strokeWidth: 3 },
        { type: 'line', x1: 540, y1: 160, x2: 576, y2: 160, strokeWidth: 3 },
        { type: 'line', x1: 526, y1: 102, x2: 554, y2: 92, strokeWidth: 3, accent: true },
      ],
    },
  },
  {
    id: 'brain-mind',
    name: 'Mind & Attention',
    category: 'Concepts',
    keywords: ['brain', 'mind', 'psychology', 'focus', 'dopamine', 'emotion', 'fear', 'memory', 'attention', 'bias'],
    description: 'Clean side-sketch brain surrounded by radiating cue arrows showing attention flow.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        {
          type: 'path',
          d: 'M 298 228 C 266 196, 286 130, 344 128 C 362 94, 426 94, 444 126 C 498 122, 524 180, 496 226 C 516 268, 472 312, 426 298 C 392 324, 336 312, 324 276 C 288 274, 282 248, 298 228 Z',
          strokeWidth: 4.2,
          fill: 'tint',
        },
        { type: 'path', d: 'M 394 114 C 388 168, 404 226, 396 292', strokeWidth: 2.8 },
        { type: 'path', d: 'M 326 178 Q 360 198 378 176', strokeWidth: 2.8 },
        { type: 'path', d: 'M 414 176 Q 446 196 472 174', strokeWidth: 2.8 },
        { type: 'path', d: 'M 330 242 Q 362 224 384 246', strokeWidth: 2.8 },
        { type: 'path', d: 'M 412 244 Q 444 224 470 244', strokeWidth: 2.8 },
        { type: 'path', d: 'M 186 172 Q 230 162 268 186', strokeWidth: 3.5, accent: true },
        { type: 'polyline', points: '252,174 270,187 250,192', strokeWidth: 3.5, accent: true },
        { type: 'text', x: 148, y: 170, text: 'TRIGGER', size: 19, anchor: 'middle' },
        { type: 'path', d: 'M 526 220 Q 574 220 618 196', strokeWidth: 3.5, accent: true },
        { type: 'polyline', points: '600,192 620,195 609,212', strokeWidth: 3.5, accent: true },
        { type: 'text', x: 662, y: 196, text: 'DECISION', size: 19, anchor: 'middle', accent: true },
      ],
    },
  },
  {
    id: 'balance-scale',
    name: 'Trade-Off Scale',
    category: 'Data',
    keywords: ['balance', 'tradeoff', 'risk', 'reward', 'cost', 'benefit', 'weight', 'fair', 'price', 'value'],
    description: 'Tilted balance beam weighing short-term cost against long-term payoff.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        { type: 'line', x1: 400, y1: 112, x2: 400, y2: 326, strokeWidth: 4.2 },
        { type: 'polyline', points: '342,326 458,326', strokeWidth: 4.5 },
        { type: 'path', d: 'M 378 326 L 400 296 L 422 326', strokeWidth: 3.5, fill: 'tint' },
        { type: 'line', x1: 196, y1: 148, x2: 604, y2: 196, strokeWidth: 4.5, accent: true },
        { type: 'circle', cx: 400, cy: 172, r: 9, strokeWidth: 3, fill: 'solid' },
        // Left pan (higher)
        { type: 'line', x1: 204, y1: 148, x2: 162, y2: 238, strokeWidth: 2.5 },
        { type: 'line', x1: 204, y1: 148, x2: 246, y2: 238, strokeWidth: 2.5 },
        { type: 'path', d: 'M 148 238 Q 204 268 260 238 Z', strokeWidth: 3.5, fill: 'none' },
        { type: 'text', x: 204, y: 128, text: 'EFFORT', size: 19, anchor: 'middle' },
        // Right pan (lower/heavier)
        { type: 'line', x1: 596, y1: 196, x2: 554, y2: 282, strokeWidth: 2.5 },
        { type: 'line', x1: 596, y1: 196, x2: 638, y2: 282, strokeWidth: 2.5 },
        { type: 'path', d: 'M 540 282 Q 596 314 652 282 Z', strokeWidth: 3.5, fill: 'tint', accent: true },
        { type: 'text', x: 596, y: 172, text: 'PAYOFF', size: 19, anchor: 'middle', accent: true },
      ],
    },
  },
  {
    id: 'target-goal',
    name: 'Bullseye Target',
    category: 'Concepts',
    keywords: ['target', 'focus', 'aim', 'goal', 'win', 'metric', 'strategy', 'result', 'mission'],
    description: 'Concentric target rings struck cleanly in the center by an inked arrow.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        { type: 'circle', cx: 386, cy: 218, r: 126, strokeWidth: 4 },
        { type: 'circle', cx: 386, cy: 218, r: 86, strokeWidth: 3.5, fill: 'tint' },
        { type: 'circle', cx: 386, cy: 218, r: 46, strokeWidth: 3.5 },
        { type: 'circle', cx: 386, cy: 218, r: 14, strokeWidth: 3, fill: 'solid', accent: true },
        { type: 'line', x1: 592, y1: 108, x2: 396, y2: 212, strokeWidth: 4.5, accent: true },
        { type: 'polyline', points: '412,196 394,213 418,214', strokeWidth: 4, accent: true },
        { type: 'polyline', points: '574,104 592,108 588,128', strokeWidth: 3.5, accent: true },
        { type: 'polyline', points: '554,114 572,118 568,138', strokeWidth: 3.5, accent: true },
        { type: 'text', x: 616, y: 248, text: 'EXACT FOCUS', size: 20, anchor: 'middle' },
      ],
    },
  },
  {
    id: 'checklist-card',
    name: 'Action Checklist',
    category: 'Process',
    keywords: ['list', 'rule', 'checklist', 'takeaway', 'summary', 'tips', 'three', 'principles', 'action'],
    description: 'Clipboard-style checklist with three bold checkmark rows ready for takeaways.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        { type: 'rect', x: 242, y: 78, width: 316, height: 274, rx: 14, strokeWidth: 4 },
        { type: 'rect', x: 344, y: 58, width: 112, height: 34, rx: 8, strokeWidth: 3.5, fill: 'tint' },
        { type: 'rect', x: 280, y: 128, width: 34, height: 34, rx: 6, strokeWidth: 3 },
        { type: 'polyline', points: '286,144 296,154 318,128', strokeWidth: 4, accent: true },
        { type: 'line', x1: 336, y1: 145, x2: 520, y2: 145, strokeWidth: 4 },
        { type: 'rect', x: 280, y: 198, width: 34, height: 34, rx: 6, strokeWidth: 3 },
        { type: 'polyline', points: '286,214 296,224 318,198', strokeWidth: 4, accent: true },
        { type: 'line', x1: 336, y1: 215, x2: 496, y2: 215, strokeWidth: 4 },
        { type: 'rect', x: 280, y: 268, width: 34, height: 34, rx: 6, strokeWidth: 3 },
        { type: 'polyline', points: '286,284 296,294 318,268', strokeWidth: 4, accent: true },
        { type: 'line', x1: 336, y1: 285, x2: 514, y2: 285, strokeWidth: 4 },
      ],
    },
  },
  {
    id: 'hourglass-time',
    name: 'Ticking Hourglass',
    category: 'Story',
    keywords: ['time', 'hour', 'minute', 'wait', 'late', 'speed', 'patience', 'second', 'clock'],
    description: 'Minimalist hourglass showing sand slipping from the upper chamber to the lower base.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        { type: 'line', x1: 298, y1: 78, x2: 502, y2: 78, strokeWidth: 5 },
        { type: 'line', x1: 298, y1: 342, x2: 502, y2: 342, strokeWidth: 5 },
        { type: 'path', d: 'M 322 78 C 322 154, 372 184, 388 210 C 372 236, 322 266, 322 342', strokeWidth: 4 },
        { type: 'path', d: 'M 478 78 C 478 154, 428 184, 412 210 C 428 236, 478 266, 478 342', strokeWidth: 4 },
        { type: 'path', d: 'M 342 138 Q 400 162 458 138 L 400 202 Z', strokeWidth: 2, fill: 'tint' },
        { type: 'line', x1: 400, y1: 204, x2: 400, y2: 296, strokeWidth: 3, dashed: true, accent: true },
        { type: 'path', d: 'M 332 340 Q 400 272 468 340 Z', strokeWidth: 3, fill: 'tint', accent: true },
        { type: 'text', x: 566, y: 214, text: 'TIME PASSES', size: 19, anchor: 'middle' },
      ],
    },
  },
  {
    id: 'funnel-filter',
    name: 'Filtering Funnel',
    category: 'Data',
    keywords: ['funnel', 'filter', 'customer', 'sales', 'percent', 'most', 'drop', 'convert', 'business'],
    description: 'Three-stage funnel narrowing many inputs down to a single winning output.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        { type: 'polyline', points: '176,92 624,92 458,256 458,334 342,334 342,256 176,92', strokeWidth: 4.2 },
        { type: 'line', x1: 242, y1: 158, x2: 558, y2: 158, strokeWidth: 2.8 },
        { type: 'line', x1: 308, y1: 222, x2: 492, y2: 222, strokeWidth: 2.8 },
        { type: 'text', x: 400, y: 134, text: '100% START', size: 22, anchor: 'middle' },
        { type: 'text', x: 400, y: 198, text: '40% STAY', size: 21, anchor: 'middle' },
        { type: 'text', x: 400, y: 298, text: '10% WIN', size: 21, anchor: 'middle', accent: true },
        { type: 'circle', cx: 312, cy: 70, r: 7, strokeWidth: 2.5, fill: 'solid' },
        { type: 'circle', cx: 400, cy: 66, r: 7, strokeWidth: 2.5, fill: 'solid' },
        { type: 'circle', cx: 488, cy: 70, r: 7, strokeWidth: 2.5, fill: 'solid' },
      ],
    },
  },
  {
    id: 'trophy-win',
    name: 'Championship Trophy',
    category: 'Story',
    keywords: ['trophy', 'champion', 'record', 'best', 'success', 'winner', 'award', 'victory'],
    description: 'Hand-drawn trophy cup with curved handles and sparkling celebration ticks.',
    doodle: {
      viewBox: '0 0 800 450',
      elements: [
        { type: 'path', d: 'M 318 104 L 482 104 L 466 218 C 458 256, 428 270, 400 270 C 372 270, 342 256, 334 218 Z', strokeWidth: 4.2, fill: 'tint' },
        { type: 'path', d: 'M 322 126 C 268 126, 268 202, 330 206', strokeWidth: 3.8 },
        { type: 'path', d: 'M 478 126 C 532 126, 532 202, 470 206', strokeWidth: 3.8 },
        { type: 'line', x1: 400, y1: 270, x2: 400, y2: 316, strokeWidth: 4.5 },
        { type: 'rect', x: 338, y: 316, width: 124, height: 28, rx: 6, strokeWidth: 4 },
        { type: 'line', x1: 300, y1: 72, x2: 318, y2: 88, strokeWidth: 3.5, accent: true },
        { type: 'line', x1: 400, y1: 58, x2: 400, y2: 82, strokeWidth: 3.5, accent: true },
        { type: 'line', x1: 500, y1: 72, x2: 482, y2: 88, strokeWidth: 3.5, accent: true },
        { type: 'text', x: 400, y: 190, text: '#1', size: 36, anchor: 'middle', accent: true },
      ],
    },
  },
];

export function matchLibrarySketch(text: string, fallbackIndex = 0): LibrarySketch {
  const lower = text.toLowerCase();
  let best: LibrarySketch | null = null;
  let bestScore = 0;

  for (const item of SKETCH_LIBRARY) {
    let score = 0;
    for (const kw of item.keywords) {
      if (lower.includes(kw)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  if (best) return best;
  return SKETCH_LIBRARY[fallbackIndex % SKETCH_LIBRARY.length];
}
