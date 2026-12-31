export type BoardTheme = 'white' | 'cream' | 'chalkboard' | 'blueprint' | 'notebook' | 'vintage';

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
  { id: 'ink', label: 'Ink Black', hex: '#141414', recommendedOn: ['white', 'cream', 'notebook', 'vintage'] },
  { id: 'cobalt', label: 'Draft Cobalt', hex: '#1D4ED8', recommendedOn: ['white', 'cream', 'notebook', 'vintage'] },
  { id: 'crimson', label: 'Studio Red', hex: '#B91C1C', recommendedOn: ['white', 'cream', 'notebook', 'vintage'] },
  { id: 'teal', label: 'Forest Teal', hex: '#0F766E', recommendedOn: ['white', 'cream', 'notebook', 'vintage'] },
  { id: 'chalk', label: 'Chalk White', hex: '#F4F4F0', recommendedOn: ['chalkboard', 'blueprint'] },
  { id: 'yellow', label: 'Chalk Yellow', hex: '#FDE047', recommendedOn: ['chalkboard', 'blueprint'] },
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

export type OverlayPosition = 'left' | 'right' | 'top' | 'bottom' | 'center';
export type OverlaySize = 'sm' | 'md' | 'lg';
export type OverlayTiming = 'start' | 'mid' | 'after-draw';
export type OverlayFrame = 'card' | 'border' | 'window' | 'none';
export type OverlayAnimate = 'pop' | 'fade' | 'none';

export interface SceneOverlayImage {
  /** Image dataUrl, or captured preview poster frame when mediaType === 'video' */
  dataUrl: string;
  mediaType?: 'image' | 'video';
  videoId?: string;
  videoFileName?: string;
  videoDuration?: number;
  videoLoop?: boolean;
  position: OverlayPosition;
  size: OverlaySize;
  timing: OverlayTiming;
  frame: OverlayFrame;
  /** 0.25 to 1.0 — controls how solidly the overlay blends into the scene */
  opacity?: number;
  /** Normalized 0..1 free-dragged center coordinates inside the 800x450 stage */
  customX?: number;
  customY?: number;
  /** Custom scale multiplier (0.35..1.85); when set, overrides preset size */
  customScale?: number;
  /** Rotation in degrees (-45..45) */
  rotateDeg?: number;
  /** Mirror overlay horizontally */
  flipX?: boolean;
  /** Corner roundness in stage px (0..36) */
  borderRadius?: number;
  /** Show soft grounding shadow */
  shadow?: boolean;
  /** Custom border color hex */
  borderColor?: string;
  /** Border thickness in stage px (0..8) */
  borderWidth?: number;
  /** Inside-frame crop zoom (1.0..2.4) */
  cropZoom?: number;
  /** Brightness offset (-35..40) */
  brightness?: number;
  /** Contrast offset (-30..50) */
  contrast?: number;
  /** Entrance animation */
  animate?: OverlayAnimate;
}

export interface SceneCustomVideoMeta {
  /** Unique ID matching IndexedDB blob key */
  id: string;
  fileName: string;
  mimeType: string;
  duration: number;
  /** Timestamp (sec) captured as the traced sketch frame */
  frameTime: number;
  /** Start offset (sec) when playing after blend */
  trimStart: number;
  loop: boolean;
  muted: boolean;
  volume: number;
}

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
  customVideo?: SceneCustomVideoMeta;
  overlayImage?: SceneOverlayImage;
  transition?: SceneTransition;
  cameraMotion?: CameraMotion;
}

export type VoiceoverTunePreset =
  | 'original'
  | 'podcast-clean'
  | 'warm-studio'
  | 'crisp-clarity'
  | 'heavy-noise-cut'
  | 'deep-doc'
  | 'fast-shorts'
  | 'stadium-hype';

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
  /** Slim retention progress line along the very top edge of the video */
  showRetentionBar?: boolean;
  /** Compact live 7-bar audio wave pulsing to the voiceover */
  showWaveformBadge?: boolean;
  /** Subtle corner channel handle / watermark text (e.g. @YourChannel) */
  watermarkText?: string;
  /** Animated closing end card during the last ~3.2s */
  endCardEnabled?: boolean;
  endCardTitle?: string;
  endCardSubtitle?: string;
  /** Synthesized copyright-free marker, transition & story-beat SFX */
  sfxEnabled?: boolean;
  /** 0 to 1 master volume for SFX and stings (default 0.35) */
  sfxVolume?: number;
  /** Subtle 3s intro hook riser & warm closing outro chime */
  hookOutroSting?: boolean;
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
