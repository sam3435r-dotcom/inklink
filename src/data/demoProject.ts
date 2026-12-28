import { type VideoProject } from '../types';

export const DEMO_PROJECT: VideoProject = {
  id: 'demo-habits-day-17',
  title: 'Why 90% of New Habits Fail After Day 17',
  topic: 'The psychology of why new habits collapse around week three and the 2-minute rule that keeps them alive.',
  niche: 'Psychology',
  tone: 'Curious & Conversational',
  targetLengthSec: 60,
  hookSummary: 'Open with the quiet Day 17 calendar drop-off, explain the expectation-vs-results gap, and resolve with the friction-free 2-minute trigger.',
  settings: {
    boardTheme: 'white',
    markerColor: '#141414',
    showCaptions: true,
    showTextCue: true,
    showPenCursor: true,
    drawSpeed: 'natural',
  },
  createdAt: 1766800000000,
  updatedAt: 1766800000000,
  scenes: [
    {
      id: 'demo-scene-1',
      title: 'The Day 17 Cliff',
      narration:
        'Look at almost any goal people set on Monday morning. For two weeks, willpower carries them straight through. Then around day seventeen, the streak quietly breaks—and most people never restart.',
      sketchDescription:
        'Wall calendar showing checkmarks from day 1 to day 16, followed by a bold red X on day 17 with a hand-drawn arrow pointing to the drop-off.',
      textCue: 'DAY 17 DROP-OFF',
      startTime: 0,
      endTime: 12,
      doodle: {
        viewBox: '0 0 800 450',
        elements: [
          // Calendar frame
          { type: 'rect', x: 205, y: 78, width: 390, height: 270, rx: 14, strokeWidth: 4, fill: 'none' },
          // Header bar fill tint
          { type: 'rect', x: 205, y: 78, width: 390, height: 52, rx: 12, strokeWidth: 3.5, fill: 'tint' },
          // Binder rings
          { type: 'path', d: 'M 280 56 C 280 42, 300 42, 300 56 L 300 92', strokeWidth: 4 },
          { type: 'path', d: 'M 390 56 C 390 42, 410 42, 410 56 L 410 92', strokeWidth: 4 },
          { type: 'path', d: 'M 500 56 C 500 42, 520 42, 520 56 L 520 92', strokeWidth: 4 },
          { type: 'text', x: 400, y: 112, text: 'MONTH ONE', size: 22, anchor: 'middle' },
          // Grid lines
          { type: 'line', x1: 205, y1: 184, x2: 595, y2: 184, strokeWidth: 2 },
          { type: 'line', x1: 205, y1: 238, x2: 595, y2: 238, strokeWidth: 2 },
          { type: 'line', x1: 205, y1: 292, x2: 595, y2: 292, strokeWidth: 2 },
          { type: 'line', x1: 283, y1: 130, x2: 283, y2: 348, strokeWidth: 2 },
          { type: 'line', x1: 361, y1: 130, x2: 361, y2: 348, strokeWidth: 2 },
          { type: 'line', x1: 439, y1: 130, x2: 439, y2: 348, strokeWidth: 2 },
          { type: 'line', x1: 517, y1: 130, x2: 517, y2: 348, strokeWidth: 2 },
          // Checkmarks row 1
          { type: 'polyline', points: '230,158 242,171 264,144', strokeWidth: 3.5 },
          { type: 'polyline', points: '308,158 320,171 342,144', strokeWidth: 3.5 },
          { type: 'polyline', points: '386,158 398,171 420,144', strokeWidth: 3.5 },
          { type: 'polyline', points: '464,158 476,171 498,144', strokeWidth: 3.5 },
          { type: 'polyline', points: '542,158 554,171 576,144', strokeWidth: 3.5 },
          // Checkmarks row 2
          { type: 'polyline', points: '230,212 242,225 264,198', strokeWidth: 3.5 },
          { type: 'polyline', points: '308,212 320,225 342,198', strokeWidth: 3.5 },
          { type: 'polyline', points: '386,212 398,225 420,198', strokeWidth: 3.5 },
          { type: 'polyline', points: '464,212 476,225 498,198', strokeWidth: 3.5 },
          { type: 'polyline', points: '542,212 554,225 576,198', strokeWidth: 3.5 },
          // Row 3 checks then BIG RED X on Day 17
          { type: 'polyline', points: '230,266 242,279 264,252', strokeWidth: 3.5 },
          { type: 'polyline', points: '308,266 320,279 342,252', strokeWidth: 3.5 },
          { type: 'circle', cx: 400, cy: 265, r: 24, strokeWidth: 3.5, accent: true },
          { type: 'line', x1: 386, y1: 251, x2: 414, y2: 279, strokeWidth: 4.5, accent: true },
          { type: 'line', x1: 414, y1: 251, x2: 386, y2: 279, strokeWidth: 4.5, accent: true },
          // Callout arrow on right
          { type: 'path', d: 'M 668 232 Q 630 220 432 260', strokeWidth: 3.5, accent: true },
          { type: 'polyline', points: '446,249 430,261 449,268', strokeWidth: 3.5, accent: true },
          { type: 'text', x: 678, y: 218, text: 'DAY 17', size: 22, anchor: 'middle', accent: true },
          { type: 'text', x: 678, y: 242, text: 'STREAK', size: 18, anchor: 'middle' },
          { type: 'text', x: 678, y: 264, text: 'BREAKS', size: 18, anchor: 'middle' },
          // Left small label
          { type: 'text', x: 120, y: 162, text: 'HIGH', size: 19, anchor: 'middle' },
          { type: 'text', x: 120, y: 186, text: 'ENERGY', size: 19, anchor: 'middle' },
          { type: 'path', d: 'M 155 170 Q 178 168 196 164', strokeWidth: 2.5 },
        ],
      },
    },
    {
      id: 'demo-scene-2',
      title: 'The Dopamine Disappointment',
      narration:
        'Why does it happen right there? Because your brain predicts linear rewards. You imagine a straight line upward—but real habits compound slowly beneath the surface before anything visible happens.',
      sketchDescription:
        'Two-line graph comparing a dashed straight diagonal "What we expect" line with a curving exponential "Reality" line, shading the gap called the Valley of Disappointment.',
      textCue: 'EXPECTATION VS. REALITY',
      startTime: 12,
      endTime: 24.5,
      doodle: {
        viewBox: '0 0 800 450',
        elements: [
          // Axes
          { type: 'line', x1: 140, y1: 330, x2: 675, y2: 330, strokeWidth: 4 },
          { type: 'polyline', points: '661,320 676,330 661,340', strokeWidth: 4 },
          { type: 'line', x1: 140, y1: 330, x2: 140, y2: 72, strokeWidth: 4 },
          { type: 'polyline', points: '130,86 140,70 150,86', strokeWidth: 4 },
          { type: 'text', x: 96, y: 196, text: 'RESULTS', size: 18, anchor: 'middle' },
          { type: 'text', x: 410, y: 362, text: 'TIME (DAYS)', size: 18, anchor: 'middle' },
          // Expected linear dashed line
          { type: 'line', x1: 140, y1: 330, x2: 620, y2: 96, strokeWidth: 3, dashed: true },
          { type: 'text', x: 356, y: 162, text: 'EXPECTED', size: 19, anchor: 'middle' },
          // Actual exponential curve
          {
            type: 'path',
            d: 'M 140 330 C 260 326, 390 320, 465 256 C 535 196, 575 130, 624 68',
            strokeWidth: 4.5,
            accent: true,
          },
          { type: 'text', x: 586, y: 160, text: 'ACTUAL', size: 19, anchor: 'middle', accent: true },
          // Crossover dot
          { type: 'circle', cx: 558, cy: 130, r: 9, strokeWidth: 3, fill: 'solid', accent: true },
          // Shaded/marked Valley of Disappointment bracket
          { type: 'path', d: 'M 250 282 C 300 288, 355 292, 412 276', strokeWidth: 2.5 },
          { type: 'line', x1: 332, y1: 238, x2: 332, y2: 318, strokeWidth: 2.5, dashed: true, accent: true },
          { type: 'circle', cx: 332, cy: 278, r: 42, strokeWidth: 2.5, fill: 'tint' },
          { type: 'text', x: 332, y: 274, text: 'THE', size: 16, anchor: 'middle' },
          { type: 'text', x: 332, y: 294, text: 'GAP', size: 18, anchor: 'middle', accent: true },
          // Day 17 vertical marker
          { type: 'line', x1: 332, y1: 330, x2: 332, y2: 344, strokeWidth: 3.5 },
          { type: 'text', x: 280, y: 112, text: 'PROGRESS IS', size: 17, anchor: 'middle' },
          { type: 'text', x: 280, y: 134, text: 'DELAYED', size: 17, anchor: 'middle' },
        ],
      },
    },
    {
      id: 'demo-scene-3',
      title: 'The Habit Loop Inside Your Brain',
      narration:
        'Your brain doesn’t judge habits by ambition. It runs on a simple energy-saving loop: a cue triggers a craving, you take the easiest response available, and you collect a quick reward.',
      sketchDescription:
        'Circular 4-node diagram drawn like a sketched flywheel: Cue, Craving, Response, and Reward connected by curved directional arrows.',
      textCue: 'CUE · CRAVING · RESPONSE · REWARD',
      startTime: 24.5,
      endTime: 36,
      doodle: {
        viewBox: '0 0 800 450',
        elements: [
          // Center subtle brain sketch
          {
            type: 'path',
            d: 'M 365 212 C 345 198, 355 170, 382 174 C 390 156, 420 158, 426 176 C 450 176, 456 205, 438 218 C 446 238, 422 256, 402 246 C 382 258, 354 242, 365 212 Z',
            strokeWidth: 3,
            fill: 'tint',
          },
          { type: 'path', d: 'M 400 172 C 398 198, 402 222, 402 244', strokeWidth: 2 },
          // Top box: CUE
          { type: 'rect', x: 325, y: 58, width: 150, height: 56, rx: 12, strokeWidth: 3.5 },
          { type: 'text', x: 400, y: 94, text: '1. CUE', size: 22, anchor: 'middle' },
          // Right box: CRAVING
          { type: 'rect', x: 540, y: 184, width: 168, height: 56, rx: 12, strokeWidth: 3.5 },
          { type: 'text', x: 624, y: 220, text: '2. CRAVING', size: 21, anchor: 'middle' },
          // Bottom box: RESPONSE
          { type: 'rect', x: 312, y: 300, width: 176, height: 56, rx: 12, strokeWidth: 3.5, accent: true },
          { type: 'text', x: 400, y: 336, text: '3. RESPONSE', size: 21, anchor: 'middle', accent: true },
          // Left box: REWARD
          { type: 'rect', x: 96, y: 184, width: 168, height: 56, rx: 12, strokeWidth: 3.5 },
          { type: 'text', x: 180, y: 220, text: '4. REWARD', size: 21, anchor: 'middle' },
          // Curved clockwise arrows
          { type: 'path', d: 'M 484 86 Q 585 96 618 172', strokeWidth: 3.5, accent: true },
          { type: 'polyline', points: '605,160 618,175 628,156', strokeWidth: 3.5, accent: true },
          { type: 'path', d: 'M 618 252 Q 586 324 498 330', strokeWidth: 3.5 },
          { type: 'polyline', points: '513,318 496,330 513,341', strokeWidth: 3.5 },
          { type: 'path', d: 'M 302 330 Q 210 320 180 252', strokeWidth: 3.5 },
          { type: 'polyline', points: '172,268 180,250 194,264', strokeWidth: 3.5 },
          { type: 'path', d: 'M 180 172 Q 212 98 314 86', strokeWidth: 3.5 },
          { type: 'polyline', points: '298,76 316,86 300,98', strokeWidth: 3.5 },
        ],
      },
    },
    {
      id: 'demo-scene-4',
      title: 'Shrink It to Two Minutes',
      narration:
        'So stop designing a hero-sized routine for your best day. Shrink the habit until it takes less than two minutes—read one page, lace your shoes, open the document. Starting beats optimizing.',
      sketchDescription:
        'Large intimidating boulder labeled "60 MIN WORKOUT" crossed out on the left, arrow pointing to a tiny glowing pebble / stopwatch labeled "2 MIN START" on the right.',
      textCue: 'THE 2-MINUTE RULE',
      startTime: 36,
      endTime: 48.5,
      doodle: {
        viewBox: '0 0 800 450',
        elements: [
          // Heavy barbell / boulder on left
          {
            type: 'path',
            d: 'M 118 265 C 94 210, 128 122, 206 116 C 284 110, 326 172, 314 248 C 304 294, 240 314, 178 308 C 142 304, 126 286, 118 265 Z',
            strokeWidth: 4,
            fill: 'none',
          },
          { type: 'text', x: 212, y: 204, text: '60 MIN', size: 28, anchor: 'middle' },
          { type: 'text', x: 212, y: 234, text: 'EVERY DAY', size: 19, anchor: 'middle' },
          // Big strike-through
          { type: 'line', x1: 112, y1: 124, x2: 318, y2: 292, strokeWidth: 4.5, accent: true },
          // Transformation arrow
          { type: 'path', d: 'M 348 214 Q 405 186 462 214', strokeWidth: 4, accent: true },
          { type: 'polyline', points: '446,202 465,215 446,227', strokeWidth: 4, accent: true },
          { type: 'text', x: 405, y: 178, text: 'SHRINK IT', size: 17, anchor: 'middle' },
          // Stopwatch on right
          { type: 'circle', cx: 590, cy: 222, r: 84, strokeWidth: 4.5, fill: 'tint' },
          { type: 'rect', x: 572, y: 116, width: 36, height: 18, rx: 4, strokeWidth: 4 },
          { type: 'line', x1: 590, y1: 134, x2: 590, y2: 144, strokeWidth: 4 },
          { type: 'line', x1: 650, y1: 162, x2: 668, y2: 144, strokeWidth: 4 },
          // Clock hands showing 2 mins
          { type: 'circle', cx: 590, cy: 222, r: 6, strokeWidth: 3, fill: 'solid' },
          { type: 'line', x1: 590, y1: 222, x2: 590, y2: 164, strokeWidth: 4, accent: true },
          { type: 'line', x1: 590, y1: 222, x2: 626, y2: 182, strokeWidth: 4, accent: true },
          // Spark ticks around stopwatch
          { type: 'line', x1: 694, y1: 210, x2: 716, y2: 204, strokeWidth: 3, accent: true },
          { type: 'line', x1: 692, y1: 244, x2: 712, y2: 256, strokeWidth: 3, accent: true },
          { type: 'text', x: 590, y: 342, text: 'JUST 2 MIN', size: 24, anchor: 'middle', accent: true },
          // Little stick figure happily walking in
          { type: 'circle', cx: 405, cy: 268, r: 12, strokeWidth: 3 },
          { type: 'line', x1: 405, y1: 280, x2: 405, y2: 314, strokeWidth: 3 },
          { type: 'line', x1: 405, y1: 292, x2: 422, y2: 286, strokeWidth: 3 },
          { type: 'line', x1: 405, y1: 292, x2: 390, y2: 300, strokeWidth: 3 },
          { type: 'line', x1: 405, y1: 314, x2: 418, y2: 334, strokeWidth: 3 },
          { type: 'line', x1: 405, y1: 314, x2: 392, y2: 334, strokeWidth: 3 },
        ],
      },
    },
    {
      id: 'demo-scene-5',
      title: 'Standardize Before You Optimize',
      narration:
        'A habit must be established before it can be improved. Survive day seventeen by making the first step impossible to skip—and watch consistency do the heavy lifting for you.',
      sketchDescription:
        'Ascending staircase of small daily steps leading up to a flag labeled "DAY 100", with a cheerful stick figure standing confidently halfway up.',
      textCue: 'SHOW UP FIRST',
      startTime: 48.5,
      endTime: 60,
      doodle: {
        viewBox: '0 0 800 450',
        elements: [
          // Ascending staircase
          {
            type: 'polyline',
            points: '110,336 220,336 220,286 330,286 330,236 440,236 440,186 550,186 550,136 690,136',
            strokeWidth: 4.5,
          },
          // Step labels
          { type: 'text', x: 165, y: 320, text: 'DAY 1', size: 17, anchor: 'middle' },
          { type: 'text', x: 275, y: 270, text: 'DAY 7', size: 17, anchor: 'middle' },
          { type: 'text', x: 385, y: 220, text: 'DAY 17', size: 18, anchor: 'middle', accent: true },
          { type: 'text', x: 495, y: 170, text: 'DAY 45', size: 17, anchor: 'middle' },
          // Stick figure victorious on step 3
          { type: 'circle', cx: 385, cy: 146, r: 16, strokeWidth: 3.5 },
          { type: 'line', x1: 385, y1: 162, x2: 385, y2: 204, strokeWidth: 3.5 },
          { type: 'line', x1: 385, y1: 176, x2: 362, y2: 158, strokeWidth: 3.5 },
          { type: 'line', x1: 385, y1: 176, x2: 410, y2: 154, strokeWidth: 3.5 },
          { type: 'line', x1: 385, y1: 204, x2: 369, y2: 235, strokeWidth: 3.5 },
          { type: 'line', x1: 385, y1: 204, x2: 401, y2: 235, strokeWidth: 3.5 },
          // Flag at top
          { type: 'line', x1: 616, y1: 136, x2: 616, y2: 62, strokeWidth: 4 },
          { type: 'path', d: 'M 616 64 L 686 80 L 616 98 Z', strokeWidth: 3.5, fill: 'tint', accent: true },
          { type: 'text', x: 646, y: 120, text: 'DAY 100', size: 20, anchor: 'middle', accent: true },
          // Bottom subtle underline curve
          { type: 'path', d: 'M 140 164 Q 240 100 342 126', strokeWidth: 2.5, dashed: true },
          { type: 'polyline', points: '328,116 344,127 325,134', strokeWidth: 2.5 },
          { type: 'text', x: 215, y: 112, text: 'KEEP GOING', size: 19, anchor: 'middle' },
          // Ground shadow ticks
          { type: 'line', x1: 92, y1: 336, x2: 708, y2: 336, strokeWidth: 2 },
        ],
      },
    },
  ],
};
