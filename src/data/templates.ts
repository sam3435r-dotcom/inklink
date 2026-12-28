import { type VideoNiche, type VideoTone } from '../types';
import { SKETCH_LIBRARY } from './sketchLibrary';

export interface StoryTemplate {
  id: string;
  title: string;
  niche: VideoNiche;
  tone: VideoTone;
  targetLengthSec: number;
  hookSummary: string;
  scenes: Array<{
    title: string;
    narration: string;
    sketchDescription: string;
    textCue: string;
    duration: number;
    sketchId: string;
  }>;
}

export function getDoodleById(id: string) {
  return SKETCH_LIBRARY.find((s) => s.id === id)?.doodle ?? SKETCH_LIBRARY[0].doodle;
}

export const STORY_TEMPLATES: StoryTemplate[] = [
  {
    id: 'football-offside-trap',
    title: 'How the Offside Trap Changed Modern Football',
    niche: 'Football',
    tone: 'Story-Driven & Dramatic',
    targetLengthSec: 55,
    hookSummary: 'Start with a striker sprinting through on goal, reveal the razor-thin defensive line, and show how timing replaced brute speed.',
    scenes: [
      {
        title: 'The Sprinting Striker',
        narration:
          'Picture a forward bursting behind the defense with nobody between him and the keeper. Then the flag goes up. How did four defenders stop the fastest player on the pitch without touching him?',
        sketchDescription: 'Top-down pitch with a high dashed defensive line and an attacker caught offside.',
        textCue: 'CAUGHT OFFSIDE',
        duration: 14,
        sketchId: 'tactical-pitch',
      },
      {
        title: 'Old Defending vs. High Line',
        narration:
          'For decades, teams retreated deep near their own box. The modern high line flipped that instinct completely—compressing the pitch into thirty stressful yards.',
        sketchDescription: 'Side-by-side comparison of deep block defending versus a coordinated high line.',
        textCue: 'DEEP BLOCK VS HIGH LINE',
        duration: 13,
        sketchId: 'vs-comparison',
      },
      {
        title: 'Split-Second Trigger',
        narration:
          'It works on one cue: the moment the passer looks down to strike the ball, every defender steps forward in unison, turning a lethal pass into a free kick.',
        sketchDescription: 'Hourglass highlighting the split-second timing window.',
        textCue: '0.3 SECOND WINDOW',
        duration: 14,
        sketchId: 'hourglass-time',
      },
      {
        title: 'The Risk-Reward Edge',
        narration:
          'Miss the step by a single yard and the striker is clean through. Nail it five times in a row, and the opponent stops making those runs altogether.',
        sketchDescription: 'Balance scale weighing risk against tactical reward.',
        textCue: 'TOTAL CONTROL',
        duration: 14,
        sketchId: 'balance-scale',
      },
    ],
  },
  {
    id: 'business-pricing-psychology',
    title: 'Why Every Menu Has One Ridiculously Expensive Dish',
    niche: 'Business',
    tone: 'Curious & Conversational',
    targetLengthSec: 50,
    hookSummary: 'Expose the decoy price hiding in plain sight and show how anchoring shifts what feels like a bargain.',
    scenes: [
      {
        title: 'The $120 Steak Nobody Orders',
        narration:
          'Ever noticed one wildly overpriced dish sitting at the top of a restaurant menu? The chef does not actually expect you to buy it—it is there to change your math.',
        sketchDescription: 'Lightbulb calling out the hidden pricing trick.',
        textCue: 'THE DECOY EFFECT',
        duration: 12,
        sketchId: 'lightbulb-idea',
      },
      {
        title: 'Anchoring Your Brain',
        narration:
          'Psychologists call this price anchoring. Once your eyes see one hundred and twenty dollars, the forty-two dollar pasta right beneath it suddenly feels completely reasonable.',
        sketchDescription: 'Brain receiving a trigger anchor that shifts the decision.',
        textCue: 'PRICE ANCHORING',
        duration: 13,
        sketchId: 'brain-mind',
      },
      {
        title: 'The Smart Trade-Off',
        narration:
          'Instead of judging value in isolation, our minds compare options sitting right next to each other. That single anchor lifts revenue without discounting a single item.',
        sketchDescription: 'Balance scale comparing isolated price versus anchored comparison.',
        textCue: 'RELATIVE VALUE',
        duration: 13,
        sketchId: 'balance-scale',
      },
      {
        title: 'Three Rules of Pricing',
        narration:
          'Present your highest tier first, make the middle option the clear hero, and watch average order values climb automatically.',
        sketchDescription: 'Checklist summarizing the three pricing rules.',
        textCue: 'SMART MENU DESIGN',
        duration: 12,
        sketchId: 'checklist-card',
      },
    ],
  },
  {
    id: 'finance-compound-curve',
    title: 'Why Wealth Feels Invisible Until Year Seven',
    niche: 'Finance',
    tone: 'Sharp & Analytical',
    targetLengthSec: 52,
    hookSummary: 'Contrast frustratingly flat early returns with the sudden vertical sweep of compounding.',
    scenes: [
      {
        title: 'The Flat Line Years',
        narration:
          'Most people quit investing after three years for one simple reason: nothing exciting seems to be happening. Your balance looks stubbornly flat.',
        sketchDescription: 'Calendar ticking by across slow early months.',
        textCue: 'THE SLOW START',
        duration: 13,
        sketchId: 'calendar-streak',
      },
      {
        title: 'Where the Curve Bends',
        narration:
          'Compounding hides its power early on. Interest begins earning its own interest quietly—until the tipping point flips a straight line into a steep climb.',
        sketchDescription: 'Linear vs compound exponential growth chart.',
        textCue: 'THE TIPPING POINT',
        duration: 14,
        sketchId: 'growth-curve',
      },
      {
        title: 'Filter Out the Noise',
        narration:
          'Every investor starts at the top of the funnel, but only the few who stay consistent through boring markets capture the upside.',
        sketchDescription: 'Funnel narrowing from 100% starting to the 10% who win.',
        textCue: 'TIME IN THE MARKET',
        duration: 13,
        sketchId: 'funnel-filter',
      },
      {
        title: 'The Staircase Formula',
        narration:
          'Automate small deposits, give yourself a decade of runway, and let boring consistency beat brilliant market timing.',
        sketchDescription: 'Ascending staircase leading to a long-term goal flag.',
        textCue: 'LET IT COMPOUND',
        duration: 12,
        sketchId: 'staircase-progress',
      },
    ],
  },
  {
    id: 'history-turning-point',
    title: 'One Tiny Mistake That Rewrote World History',
    niche: 'History',
    tone: 'Calm & Documentary',
    targetLengthSec: 48,
    hookSummary: 'Trace a simple chain of decisions from quiet origin to an irreversible turning point.',
    scenes: [
      {
        title: 'Setting the Stage',
        narration:
          'History rarely turns on giant speeches alone. More often, a single overlooked message alters the trajectory of an entire century.',
        sketchDescription: 'Horizontal timeline ribbon marking origin, turning point, and today.',
        textCue: 'THE TURNING POINT',
        duration: 12,
        sketchId: 'timeline-ribbon',
      },
      {
        title: 'One Fatal Assumption',
        narration:
          'Decision makers relied on yesterday’s map for tomorrow’s crisis. What looked safe on paper collapsed in hours.',
        sketchDescription: 'Target diagram showing a misaligned aim.',
        textCue: 'OUTDATED ASSUMPTIONS',
        duration: 12,
        sketchId: 'target-goal',
      },
      {
        title: 'The Domino Loop',
        narration:
          'Once the first signal went unanswered, panic fed into urgency, creating a chain reaction nobody could pause in time.',
        sketchDescription: 'Four-step feedback loop showing escalation.',
        textCue: 'CHAIN REACTION',
        duration: 12,
        sketchId: 'cycle-loop',
      },
      {
        title: 'What Still Echoes Today',
        narration:
          'The borders redrawn that week shaped alliances, trade routes, and textbooks we still read generations later.',
        sketchDescription: 'Lightbulb highlighting the lasting historical lesson.',
        textCue: 'HISTORY ECHOES',
        duration: 12,
        sketchId: 'lightbulb-idea',
      },
    ],
  },
];
