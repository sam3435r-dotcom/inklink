import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

type RawDoodleElement = Record<string, unknown>;

const SAFE_PATH_RE = /^[MmLlHhVvCcSsQqTtAaZz0-9.,+\-\s]+$/;
const SAFE_POINTS_RE = /^[0-9.,+\-\s]+$/;

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n * 10) / 10));
}

function sanitizeFill(value: unknown): 'none' | 'solid' | 'tint' {
  if (value === 'solid' || value === 'tint') return value;
  return 'none';
}

function sanitizeDoodleElements(raw: unknown): RawDoodleElement[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: RawDoodleElement[] = [];

  for (const item of raw.slice(0, 60)) {
    if (!item || typeof item !== 'object') continue;
    const el = item as RawDoodleElement;
    const type = typeof el.type === 'string' ? el.type : '';
    const strokeWidth = clampNum(el.strokeWidth, 1.5, 8, 3.2);
    const accent = Boolean(el.accent);

    if (type === 'path' && typeof el.d === 'string') {
      const d = el.d.trim().slice(0, 1200);
      if (d && SAFE_PATH_RE.test(d)) {
        cleaned.push({
          type: 'path',
          d,
          strokeWidth,
          accent,
          dashed: Boolean(el.dashed),
          fill: sanitizeFill(el.fill),
        });
      }
    } else if (type === 'circle') {
      cleaned.push({
        type: 'circle',
        cx: clampNum(el.cx, 0, 800, 400),
        cy: clampNum(el.cy, 0, 450, 225),
        r: clampNum(el.r, 2, 220, 40),
        strokeWidth,
        accent,
        fill: sanitizeFill(el.fill),
      });
    } else if (type === 'ellipse') {
      cleaned.push({
        type: 'ellipse',
        cx: clampNum(el.cx, 0, 800, 400),
        cy: clampNum(el.cy, 0, 450, 225),
        rx: clampNum(el.rx, 2, 360, 60),
        ry: clampNum(el.ry, 2, 210, 36),
        strokeWidth,
        accent,
        fill: sanitizeFill(el.fill),
      });
    } else if (type === 'rect') {
      cleaned.push({
        type: 'rect',
        x: clampNum(el.x, 0, 780, 100),
        y: clampNum(el.y, 0, 430, 100),
        width: clampNum(el.width, 4, 760, 120),
        height: clampNum(el.height, 4, 410, 80),
        rx: clampNum(el.rx, 0, 60, 6),
        strokeWidth,
        accent,
        fill: sanitizeFill(el.fill),
      });
    } else if (type === 'line') {
      cleaned.push({
        type: 'line',
        x1: clampNum(el.x1, 0, 800, 100),
        y1: clampNum(el.y1, 0, 450, 100),
        x2: clampNum(el.x2, 0, 800, 200),
        y2: clampNum(el.y2, 0, 450, 200),
        strokeWidth,
        accent,
        dashed: Boolean(el.dashed),
      });
    } else if (type === 'polyline' && typeof el.points === 'string') {
      const points = el.points.trim().slice(0, 600);
      if (points && SAFE_POINTS_RE.test(points)) {
        cleaned.push({
          type: 'polyline',
          points,
          strokeWidth,
          accent,
          fill: sanitizeFill(el.fill),
        });
      }
    } else if (type === 'text' && typeof el.text === 'string') {
      const text = el.text.replace(/[\r\n<>]/g, ' ').trim().slice(0, 38);
      if (text) {
        const anchor = el.anchor === 'start' || el.anchor === 'end' ? el.anchor : 'middle';
        cleaned.push({
          type: 'text',
          x: clampNum(el.x, 20, 780, 400),
          y: clampNum(el.y, 24, 430, 225),
          text,
          size: clampNum(el.size, 14, 42, 22),
          anchor,
          accent,
        });
      }
    }
  }

  return cleaned;
}

const DOODLE_SCHEMA = {
  type: 'object',
  properties: {
    elements: {
      type: 'array',
      description:
        'Ordered list of 16 to 34 minimal black-ink whiteboard doodle drawing primitives inside viewBox 0 0 800 450. Draw main outlines first, then details, arrows, and short 1-3 word hand-lettered labels.',
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: ['path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'text'],
          },
          d: { type: 'string', description: 'SVG path data for type=path' },
          cx: { type: 'number' },
          cy: { type: 'number' },
          r: { type: 'number' },
          rx: { type: 'number' },
          ry: { type: 'number' },
          x: { type: 'number' },
          y: { type: 'number' },
          width: { type: 'number' },
          height: { type: 'number' },
          x1: { type: 'number' },
          y1: { type: 'number' },
          x2: { type: 'number' },
          y2: { type: 'number' },
          points: { type: 'string', description: 'Space-separated x,y pairs for polyline' },
          text: { type: 'string', description: 'Short 1-3 word diagram label for type=text' },
          size: { type: 'number', description: 'Font size 16-36 for type=text' },
          anchor: { type: 'string', enum: ['start', 'middle', 'end'] },
          strokeWidth: { type: 'number', description: '2.5 to 5 for crisp marker strokes' },
          accent: {
            type: 'boolean',
            description: 'Set true only for 2-4 focal highlights such as key arrows or emphasis marks',
          },
          dashed: { type: 'boolean' },
          fill: { type: 'string', enum: ['none', 'solid', 'tint'] },
        },
        required: ['type'],
      },
    },
  },
  required: ['elements'],
};

const STORYBOARD_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Punchy, curiosity-driven YouTube video title' },
    hookSummary: { type: 'string', description: 'One-sentence summary of the storytelling arc' },
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Concise 2-5 word scene title' },
          narration: {
            type: 'string',
            description:
              'Natural spoken YouTube voiceover narration for this scene, paced at ~145 words per minute.',
          },
          sketchDescription: {
            type: 'string',
            description:
              'Clear visual description of a minimal black-ink whiteboard doodle illustrating this exact moment.',
          },
          textCue: {
            type: 'string',
            description: 'Short 2-5 word on-screen marker headline or stat cue.',
          },
          suggestedDuration: {
            type: 'number',
            description: 'Duration in seconds matching the spoken word count.',
          },
          doodle: DOODLE_SCHEMA,
        },
        required: ['title', 'narration', 'sketchDescription', 'textCue', 'suggestedDuration', 'doodle'],
      },
    },
  },
  required: ['title', 'hookSummary', 'scenes'],
};

const DOODLE_ART_DIRECTION = `You are a master whiteboard explainer illustrator who draws crisp, iconic, minimal black-ink doodles on a 800x450 canvas (like classic MinutePhysics / RSA Animate / Kurzgesagt-sketchboards).
Rules for every doodle you compose:
- Keep the composition centered and balanced inside x: 70..730, y: 55..365 (leave the bottom strip y: 375..450 completely empty for captions and on-screen text cues!).
- Use 18 to 32 clean vector primitives (path, circle, ellipse, rect, line, polyline, text).
- Actually draw the concrete objects described (e.g., expressive stick figures with poses, calendars, brains, lightbulbs, rockets, football pitches, trophies, bar/line charts, gears, hourglasses, books, coins, bridges, arrows connecting ideas, speech bubbles, magnifying glasses, shields, crowns, maps).
- Give strokes natural hand-drawn character using quadratic/cubic curves (Q, C) rather than sterile rigid boxes when organic.
- Use strokeWidth around 3 to 4.5 for bold marker readability.
- Use fill: "none" for most shapes, and fill: "tint" sparingly on 1-2 background highlight regions.
- Keep text labels inside the diagram ultra-short (1-3 words, uppercase or title case, size 18-26) and never overlapping lines.
- Mark at most 2-5 high-impact strokes (key arrow, underline, check mark, circle highlight) with accent: true.`;

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 500, message: raw };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'API rate limit reached. Please wait a moment and try again.',
    };
  }
  if (
    raw.includes('free tier is not available') ||
    raw.includes('billing') ||
    raw.includes('403') ||
    raw.includes('PERMISSION_DENIED')
  ) {
    return {
      status: 403,
      message:
        'Live AI generation needs a billing-enabled Gemini API key in Settings > Secrets. You can still build full videos using Paste Script, Starter Templates, the Sketch Library, and Draw Sketch.',
    };
  }
  if (raw.includes('401') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message:
        'API key error. You can add a valid key in Settings > Secrets or keep building with Paste Script, Templates, and the Sketch Library.',
    };
  }
  return { status: 502, message: `AI generation failed: ${raw.slice(0, 220)}` };
}

function parseJsonOutput(text: string | undefined): unknown {
  if (!text) throw new Error('Empty response from model');
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error('Model returned malformed JSON');
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/storyboard', async (req: Request, res: Response) => {
    try {
      const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 240) : '';
      const niche = typeof req.body?.niche === 'string' ? req.body.niche.trim().slice(0, 60) : 'General';
      const tone =
        typeof req.body?.tone === 'string'
          ? req.body.tone.trim().slice(0, 60)
          : 'Curious & Conversational';
      const targetLengthSec = clampNum(req.body?.targetLengthSec, 20, 300, 60);
      const requestedScenes = clampNum(req.body?.sceneCount, 3, 10, Math.max(4, Math.min(8, Math.round(targetLengthSec / 12))));

      if (!topic) {
        res.status(400).json({ error: 'Please enter a video topic.' });
        return;
      }

      const targetWords = Math.round((targetLengthSec / 60) * 145);
      const ai = getGeminiClient();

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: `You are an elite YouTube scriptwriter and whiteboard storyboard director specializing in high-retention visual explainers (${niche}).
Structure the script with:
1. An immediate curiosity-gap hook in Scene 1.
2. Clear progression of cause, contrast, mechanism, and payoff.
3. Spoken, rhythmic sentences (~${targetWords} total words across ${requestedScenes} scenes).
4. Concrete, drawable minimal black-ink whiteboard sketch descriptions paired with matching vector doodle primitives for every scene.
${DOODLE_ART_DIRECTION}`,
        input: `Create a ${targetLengthSec}-second YouTube whiteboard explainer video storyboard.
Topic: ${topic}
Niche: ${niche}
Tone: ${tone}
Exact number of scenes: ${requestedScenes}
Ensure the suggestedDuration values sum to approximately ${targetLengthSec} seconds and every scene includes a distinctive, expressive vector doodle matching its sketchDescription.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: STORYBOARD_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
      });

      const parsed = parseJsonOutput(interaction.output_text) as {
        title?: string;
        hookSummary?: string;
        scenes?: Array<{
          title?: string;
          narration?: string;
          sketchDescription?: string;
          textCue?: string;
          suggestedDuration?: number;
          doodle?: { elements?: unknown };
        }>;
      };

      const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes.slice(0, 12) : [];
      if (rawScenes.length === 0) {
        res.status(502).json({ error: 'AI returned no scenes. Please try refining your topic.' });
        return;
      }

      let cursor = 0;
      const scenes = rawScenes.map((s, idx) => {
        const dur = clampNum(s.suggestedDuration, 3, 60, Math.round(targetLengthSec / rawScenes.length));
        const startTime = Math.round(cursor * 10) / 10;
        const endTime = Math.round((cursor + dur) * 10) / 10;
        cursor = endTime;
        const elements = sanitizeDoodleElements(s.doodle?.elements);
        return {
          id: `scene-${Date.now()}-${idx + 1}`,
          title: typeof s.title === 'string' && s.title.trim() ? s.title.trim().slice(0, 80) : `Scene ${idx + 1}`,
          narration: typeof s.narration === 'string' ? s.narration.trim().slice(0, 1200) : '',
          sketchDescription:
            typeof s.sketchDescription === 'string' ? s.sketchDescription.trim().slice(0, 400) : '',
          textCue: typeof s.textCue === 'string' ? s.textCue.trim().slice(0, 80) : '',
          startTime,
          endTime,
          doodle: {
            viewBox: '0 0 800 450',
            elements,
          },
        };
      });

      res.json({
        title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim().slice(0, 120) : topic,
        hookSummary: typeof parsed.hookSummary === 'string' ? parsed.hookSummary.trim().slice(0, 300) : '',
        scenes,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/sketch', async (req: Request, res: Response) => {
    try {
      const sketchDescription =
        typeof req.body?.sketchDescription === 'string'
          ? req.body.sketchDescription.trim().slice(0, 500)
          : '';
      const sceneTitle =
        typeof req.body?.sceneTitle === 'string' ? req.body.sceneTitle.trim().slice(0, 120) : '';
      const narration =
        typeof req.body?.narration === 'string' ? req.body.narration.trim().slice(0, 800) : '';
      const style =
        typeof req.body?.style === 'string' ? req.body.style.trim().slice(0, 60) : 'minimal ink doodle';

      if (!sketchDescription && !narration) {
        res.status(400).json({ error: 'Provide a sketch description to generate an illustration.' });
        return;
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: DOODLE_ART_DIRECTION,
        input: `Draw a fresh, iconic whiteboard sketch illustration in a "${style}" style.
Scene Title: ${sceneTitle || 'Explainer Scene'}
Sketch Description: ${sketchDescription || narration}
Narration Context: ${narration}
Return clean, expressive vector primitives inside 0..800 x 0..365 that visually capture this exact idea at a glance.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: DOODLE_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
      });

      const parsed = parseJsonOutput(interaction.output_text) as { elements?: unknown };
      const elements = sanitizeDoodleElements(parsed.elements);
      if (elements.length === 0) {
        res.status(502).json({ error: 'Could not generate sketch paths. Please try again.' });
        return;
      }

      res.json({
        doodle: {
          viewBox: '0 0 800 450',
          elements,
        },
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, '.');
    const indexHtml = fs.existsSync(path.join(distPath, 'index.html'))
      ? path.join(distPath, 'index.html')
      : path.resolve(__dirname, 'dist', 'index.html');
    const staticRoot = path.dirname(indexHtml);
    app.use(express.static(staticRoot));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(indexHtml);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Inkline Studio server running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
