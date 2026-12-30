import { type BoardTheme, type SceneDoodle } from '../types';
import {
  BOARD_PALETTES,
  getEffectiveAccentColor,
  getEffectivePrimaryColor,
  isDarkBoard,
} from '../lib/whiteboardRenderer';

interface DoodleSvgProps {
  doodle?: SceneDoodle;
  customImageDataUrl?: string;
  customImageBlend?: boolean;
  boardTheme?: BoardTheme;
  markerColor?: string;
  className?: string;
  alt?: string;
}

export function DoodleSvg({
  doodle,
  customImageDataUrl,
  customImageBlend = false,
  boardTheme = 'white',
  markerColor = '#141414',
  className = '',
  alt = 'Whiteboard sketch illustration',
}: DoodleSvgProps) {
  const palette = BOARD_PALETTES[boardTheme];
  const primaryInk = getEffectivePrimaryColor(boardTheme, markerColor);
  const accentInk = getEffectiveAccentColor(boardTheme, markerColor);

  const hasDoodle = Boolean(doodle && doodle.elements.length > 0);

  if (customImageDataUrl && (!hasDoodle || customImageBlend)) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden ${className}`}
        style={{ backgroundColor: palette.bg }}
      >
        <img
          src={customImageDataUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain p-3"
          style={{
            mixBlendMode: isDarkBoard(boardTheme) ? 'screen' : 'multiply',
            filter: isDarkBoard(boardTheme) ? 'invert(1) contrast(1.15)' : undefined,
          }}
        />
      </div>
    );
  }

  if (!doodle || doodle.elements.length === 0) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 text-xs text-zinc-400 ${className}`}
        style={{ backgroundColor: palette.bg }}
      >
        <svg viewBox="0 0 120 70" className="h-12 w-20 opacity-45" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="12" y="10" width="96" height="50" rx="6" strokeDasharray="4 4" />
          <path d="M28 46 Q46 28 62 40 T94 24" strokeLinecap="round" />
        </svg>
        <span>No sketch yet</span>
      </div>
    );
  }

  return (
    <svg
      viewBox={doodle.viewBox || '0 0 800 450'}
      className={`block h-full w-full ${className}`}
      style={{ backgroundColor: palette.bg }}
      role="img"
      aria-label={alt}
    >
      {doodle.elements.map((el, idx) => {
        const stroke = el.accent ? accentInk : primaryInk;
        const fillVal =
          'fill' in el && el.fill === 'solid'
            ? stroke
            : 'fill' in el && el.fill === 'tint'
              ? el.accent
                ? palette.tintFill
                : isDarkBoard(boardTheme)
                  ? 'rgba(255,255,255,0.08)'
                  : 'rgba(24,24,27,0.055)'
              : 'none';

        if (el.type === 'path') {
          return (
            <path
              key={idx}
              d={el.d}
              stroke={stroke}
              strokeWidth={el.strokeWidth ?? 3.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={el.dashed ? '9 7' : undefined}
              fill={fillVal}
            />
          );
        }
        if (el.type === 'circle') {
          return (
            <circle
              key={idx}
              cx={el.cx}
              cy={el.cy}
              r={el.r}
              stroke={stroke}
              strokeWidth={el.strokeWidth ?? 3.4}
              fill={fillVal}
            />
          );
        }
        if (el.type === 'ellipse') {
          return (
            <ellipse
              key={idx}
              cx={el.cx}
              cy={el.cy}
              rx={el.rx}
              ry={el.ry}
              stroke={stroke}
              strokeWidth={el.strokeWidth ?? 3.4}
              fill={fillVal}
            />
          );
        }
        if (el.type === 'rect') {
          return (
            <rect
              key={idx}
              x={el.x}
              y={el.y}
              width={el.width}
              height={el.height}
              rx={el.rx ?? 6}
              stroke={stroke}
              strokeWidth={el.strokeWidth ?? 3.4}
              fill={fillVal}
            />
          );
        }
        if (el.type === 'line') {
          return (
            <line
              key={idx}
              x1={el.x1}
              y1={el.y1}
              x2={el.x2}
              y2={el.y2}
              stroke={stroke}
              strokeWidth={el.strokeWidth ?? 3.4}
              strokeLinecap="round"
              strokeDasharray={el.dashed ? '9 7' : undefined}
            />
          );
        }
        if (el.type === 'polyline') {
          return (
            <polyline
              key={idx}
              points={el.points}
              stroke={stroke}
              strokeWidth={el.strokeWidth ?? 3.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill={fillVal}
            />
          );
        }
        if (el.type === 'text') {
          return (
            <text
              key={idx}
              x={el.x}
              y={el.y}
              fill={stroke}
              fontSize={el.size ?? 22}
              fontWeight="700"
              textAnchor={el.anchor ?? 'middle'}
              fontFamily='"Patrick Hand", "DM Sans", sans-serif'
            >
              {el.text}
            </text>
          );
        }
        return null;
      })}
    </svg>
  );
}
