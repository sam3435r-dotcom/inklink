export type BoardTheme = 'white' | 'cream' | 'chalkboard';

export type DrawSpeed = 'voice-sync' | 'natural' | 'fast' | 'instant';

export type StudioView = 'projects' | 'storyboard' | 'timeline' | 'preview' | 'export';

export type VideoNiche =
  | 'Psychology'
  | 'History'
  | 'Business'
  | 'Science'
  | 'Football'
  | 'Technology'
  | 'Finance'
  | 'Philosophy'
  | 'Health'
  | 'General';

export type VideoTone =
  | 'Curious & Conversational'
  | 'Story-Driven & Dramatic'
  | 'Sharp & Analytical'
  | 'Witty & Lighthearted'
  | 'Calm & Documentary';

export interface MarkerColorOption {
  id: string;
  label: string;
  hex: string;
  recommendedOn: BoardTheme[];
}

export const MARKER_COLORS: MarkerColorOption[] = [
  { id: 'ink', label: 'Ink Black', hex: '#141414', recommendedOn: ['white', 'cream'] },
  { id: 'cobalt', label: 'Draft Cobalt', hex: '#1D4ED8', recommendedOn: ['white', 'cream'] },
  { id: 'crimson', label: 'Studio Red', hex: '#B91C1C', recommendedOn: ['white', 'cream'] },
  { id: 'teal', label: 'Forest Teal', hex: '#0F766E', recommendedOn: ['white', 'cream'] },
  { id: 'chalk', label: 'Chalk White', hex: '#F4F4F0', recommendedOn: ['chalkboard'] },
  { id: 'yellow', label: 'Chalk Yellow', hex: '#FDE047', recommendedOn: ['chalkboard'] },
];

export type DoodleElement =
  | {
      type: 'path';
      d: string;
      strokeWidth?: number;
      accent?: boolean;
      dashed?: boolean;
      fill?: 'none' | 'solid' | 'tint';
    }
  | {
      type: 'circle';
      cx: number;
      cy: number;
      r: number;
      strokeWidth?: number;
      accent?: boolean;
      fill?: 'none' | 'solid' | 'tint';
    }
  | {
      type: 'ellipse';
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      strokeWidth?: number;
      accent?: boolean;
      fill?: 'none' | 'solid' | 'tint';
    }
  | {
      type: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      rx?: number;
      strokeWidth?: number;
      accent?: boolean;
      fill?: 'none' | 'solid' | 'tint';
    }
  | {
      type: 'line';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      strokeWidth?: number;
      accent?: boolean;
      dashed?: boolean;
    }
  | {
      type: 'polyline';
      points: string;
      strokeWidth?: number;
      accent?: boolean;
      fill?: 'none' | 'solid' | 'tint';
    }
  | {
      type: 'text';
      x: number;
      y: number;
      text: string;
      size?: number;
      anchor?: 'start' | 'middle' | 'end';
      accent?: boolean;
    };

export interface SceneDoodle {
  viewBox: string;
  elements: DoodleElement[];
}

export type SceneTransition = 'fade' | 'slide-left' | 'wipe' | 'zoom' | 'cut';
export type CameraMotion = 'none' | 'zoom-in' | 'zoom-out' | 'pan-right';
export type CaptionStyle = 'bar' | 'outline' | 'highlight' | 'minimal';
export type CaptionPosition = 'bottom' | 'center' | 'top';
export type AspectRatio = '16:9' | '9:16' | '1:1';

export interface Scene {
  id: string;
  title: string;
  narration: string;
  sketchDescription: string;
  textCue: string;
  startTime: number;
  endTime: number;
  doodle?: SceneDoodle;
  customImageDataUrl?: string;
  customImageBlend?: boolean;
  customImageTraceDetail?: 'light' | 'balanced' | 'detailed';
  transition?: SceneTransition;
  cameraMotion?: CameraMotion;
}

export type VoiceoverTunePreset =
  | 'original'
  | 'podcast-clean'
  | 'warm-studio'
  | 'crisp-clarity'
  | 'heavy-noise-cut';

export interface VoiceoverTuneSettings {
  preset: VoiceoverTunePreset;
  /** 0 to 100: scales high-pass rumble cut and soft downward expander/noise gate */
  noiseReduction: number;
  /** -6 to +8 dB peaking EQ around 180 Hz */
  warmthDb: number;
  /** -6 to +8 dB peaking EQ around 3.5 kHz */
  clarityDb: number;
  /** 5500 to 16000 Hz gentle low-pass to tame sibilance/hiss */
  deHarshHz: number;
  /** 0 to 100: vocal leveling compression amount */
  compression: number;
  /** Peak normalize rendered output to -1 dB */
  normalize: boolean;
}

export interface VoiceoverMeta {
  fileName: string;
  mimeType: string;
  duration: number;
  peaks: number[];
  hasRawBackup?: boolean;
  tune?: VoiceoverTuneSettings;
  updatedAt: number;
}

export type VideoClipLayoutMode = 'pip' | 'split-left' | 'split-right' | 'cutaway';
export type VideoClipPipCorner = 'br' | 'bl' | 'tr' | 'tl';
export type VideoClipPipScale = 'sm' | 'md' | 'lg';

export type VideoClipCornerStyle = 'none' | 'md' | 'round';

export interface VideoClipMeta {
  fileName: string;
  mimeType: string;
  duration: number;
  mode: VideoClipLayoutMode;
  pipCorner: VideoClipPipCorner;
  pipScale: VideoClipPipScale;
  syncMode: 'scene' | 'custom';
  sceneId?: string;
  startTime: number;
  endTime: number;
  trimStart: number;
  trimEnd?: number;
  playbackSpeed?: number;
  flipX?: boolean;
  cornerRadius?: VideoClipCornerStyle;
  showBorder?: boolean;
  volume: number;
  muted: boolean;
  loop: boolean;
  updatedAt: number;
}

export interface BackgroundMusicMeta {
  fileName: string;
  mimeType: string;
  duration: number;
  volume: number;
  loop: boolean;
  fadeIn?: boolean;
  fadeOut: boolean;
  autoDuck?: boolean;
  /** Multiplier applied when voiceover is speaking (0.15–0.65) */
  duckLevel?: number;
  muted: boolean;
  updatedAt: number;
}

export interface ProjectSettings {
  boardTheme: BoardTheme;
  markerColor: string;
  showCaptions: boolean;
  showTextCue: boolean;
  showPenCursor: boolean;
  showStoryBeats?: boolean;
  drawSpeed: DrawSpeed;
  voiceoverVolume?: number;
  captionStyle?: CaptionStyle;
  captionPosition?: CaptionPosition;
  aspectRatio?: AspectRatio;
}

export interface VideoProject {
  id: string;
  title: string;
  topic: string;
  niche: VideoNiche;
  tone: VideoTone;
  targetLengthSec: number;
  hookSummary: string;
  scenes: Scene[];
  voiceover?: VoiceoverMeta;
  backgroundMusic?: BackgroundMusicMeta;
  videoClip?: VideoClipMeta;
  settings: ProjectSettings;
  createdAt: number;
  updatedAt: number;
}

export interface CustomTemplate {
  id: string;
  name: string;
  description: string;
  niche: VideoNiche;
  tone: VideoTone;
  targetLengthSec: number;
  hookSummary: string;
  scenes: Scene[];
  hasVoiceover: boolean;
  voiceover?: VoiceoverMeta;
  hasBackgroundMusic?: boolean;
  backgroundMusic?: BackgroundMusicMeta;
  settings: ProjectSettings;
  createdAt: number;
  updatedAt: number;
}
