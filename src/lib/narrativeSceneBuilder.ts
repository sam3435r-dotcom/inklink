import { type DoodleElement, type SceneDoodle } from '../types';

type HairStyle = 'short' | 'long' | 'curly' | 'spiky' | 'bald';
type Expression = 'neutral' | 'happy' | 'angry' | 'shocked' | 'sad' | 'focused';
type HeldProp =
  | 'phone'
  | 'laptop'
  | 'coffee'
  | 'book'
  | 'money'
  | 'mic'
  | 'camera'
  | 'dumbbell'
  | 'steering'
  | 'trophy'
  | 'food'
  | 'none';
type Setting =
  | 'carInterior'
  | 'carExterior'
  | 'office'
  | 'gym'
  | 'cityStreet'
  | 'nature'
  | 'none';

interface SceneSpec {
  hasCharacter: boolean;
  muscular: boolean;
  female: boolean;
  hairStyle: HairStyle;
  hairDark: boolean;
  beard: boolean;
  glasses: boolean;
  hat: boolean;
  expression: Expression;
  prop: HeldProp;
  bothHands: boolean;
  setting: Setting;
  hasDog: boolean;
  hasCat: boolean;
  hasCarObject: boolean;
  hasTree: boolean;
  hasSun: boolean;
}

const r = (n: number) => Math.round(n * 10) / 10;

function parseSceneSpec(raw: string): SceneSpec {
  const s = raw.toLowerCase();

  const hasCharacter =
    /\b(guy|man|men|boy|male|dude|bro|brother|person|people|human|someone|driver|athlete|bodybuilder|boss|coach|doctor|student|hero|woman|women|girl|female|lady|he|she|his|her|him|himself|herself)\b/.test(
      s
    );

  const female = /\b(woman|women|girl|female|lady|she|her|herself|mom|mother|sister)\b/.test(s);
  const muscular =
    /\b(muscular|muscle|muscles|buff|strong|bodybuilder|jacked|shredded|ripped|broad|fit|athletic|big guy|built|swole|bicep|biceps|gym guy|heavy)\b/.test(
      s
    );

  let hairStyle: HairStyle = 'short';
  if (/\b(bald|shaved head|no hair)\b/.test(s)) hairStyle = 'bald';
  else if (/\b(long hair|ponytail|braid|braids)\b/.test(s)) hairStyle = 'long';
  else if (/\b(curly|afro|coily|wavy)\b/.test(s)) hairStyle = 'curly';
  else if (/\b(spiky|messy hair)\b/.test(s)) hairStyle = 'spiky';

  const hairDark = /\b(black hair|dark hair|black-haired|dark-haired|brunette|brown hair|jet black|raven)\b/.test(
    s
  );
  const beard = /\b(beard|bearded|mustache|goatee|stubble|facial hair)\b/.test(s);
  const glasses = /\b(glasses|sunglasses|shades|specs|eyewear)\b/.test(s);
  const hat = /\b(hat|cap|beanie|snapback|helmet)\b/.test(s);

  let expression: Expression = 'neutral';
  if (/\b(smil|happy|laugh|grin|joy|excited|cheer)\b/.test(s)) expression = 'happy';
  else if (/\b(angry|mad|furious|rage|annoyed|frustrat)\b/.test(s)) expression = 'angry';
  else if (/\b(shock|surpris|wow|scared|panic|afraid|stunned)\b/.test(s)) expression = 'shocked';
  else if (/\b(sad|cry|upset|depress|tired|stress|exhaust|worried)\b/.test(s)) expression = 'sad';
  else if (/\b(hold|look|read|text|scroll|watch|check|type|typing|focus|concentrat|use|using)\b/.test(s))
    expression = 'focused';

  const hasCar = /\b(car|cars|truck|van|suv|taxi|uber|lyft|sedan|jeep|vehicle|auto|cab|coupe|interior)\b/.test(
    s
  );
  const insideCarHint =
    /\b(inside|in a|in the|in his|in her|sit|sitting|seated|driving|driver|passenger|backseat|front seat|cabin|dashboard|windshield|seatbelt)\b/.test(
      s
    );

  let prop: HeldProp = 'none';
  if (/\b(phone|smartphone|iphone|android|mobile|cellphone|cell|texting|scrolling|calling)\b/.test(s))
    prop = 'phone';
  else if (/\b(laptop|macbook|computer|notebook computer|coding|typing)\b/.test(s)) prop = 'laptop';
  else if (/\b(coffee|mug|tea|drink|drinking|cup|bottle|water bottle|latte)\b/.test(s)) prop = 'coffee';
  else if (/\b(book|reading|bible|novel|journal|newspaper|magazine)\b/.test(s)) prop = 'book';
  else if (/\b(money|cash|dollar|dollars|bills|wallet|rich)\b/.test(s)) prop = 'money';
  else if (/\b(mic|microphone|podcast|singing|interview)\b/.test(s)) prop = 'mic';
  else if (/\b(camera|filming|vlogging|photo)\b/.test(s)) prop = 'camera';
  else if (/\b(dumbbell|dumbbells|weight|weights|barbell|lifting|lift|curl|curling)\b/.test(s))
    prop = 'dumbbell';
  else if (/\b(trophy|award|medal|cup)\b/.test(s)) prop = 'trophy';
  else if (/\b(burger|pizza|sandwich|food|eating|eat|snack|apple)\b/.test(s)) prop = 'food';
  else if (hasCar && /\b(driv|steer|wheel)\b/.test(s)) prop = 'steering';

  const bothHands =
    /\b(hands|both hands|two hands|with his hands|with her hands|in his hands|in her hands|holding)\b/.test(
      s
    ) || prop === 'phone' || prop === 'laptop' || prop === 'book';

  let setting: Setting = 'none';
  if (hasCar && (hasCharacter || insideCarHint)) setting = 'carInterior';
  else if (hasCar) setting = 'carExterior';
  else if (/\b(gym|fitness|workout|bench press|weights room)\b/.test(s)) setting = 'gym';
  else if (/\b(office|desk|room|bedroom|home|house|living room|kitchen|indoor|studio|table|couch|sofa)\b/.test(s))
    setting = 'office';
  else if (/\b(street|city|road|sidewalk|outside|outdoor|park|walk|walking|running|town|neighborhood)\b/.test(s))
    setting = 'cityStreet';
  else if (/\b(beach|ocean|sea|mountain|mountains|forest|nature|sunset|lake|river|garden|sky|cloud|clouds)\b/.test(s))
    setting = 'nature';

  return {
    hasCharacter,
    muscular,
    female,
    hairStyle,
    hairDark,
    beard,
    glasses,
    hat,
    expression,
    prop,
    bothHands,
    setting,
    hasDog: /\b(dog|puppy|hound)\b/.test(s),
    hasCat: /\b(cat|kitten|kitty)\b/.test(s),
    hasCarObject: hasCar,
    hasTree: /\b(tree|trees|forest|woods|palm)\b/.test(s),
    hasSun: /\b(sun|sunny|sunrise|sunset|morning|daylight)\b/.test(s),
  };
}

/**
 * Draws the interior cabin of a car (rear/front perspective framed around a seated driver/passenger).
 */
function drawCarInteriorBackground(): DoodleElement[] {
  return [
    // Outer rounded car cabin frame
    {
      type: 'path',
      d: 'M 72 346 L 96 138 Q 108 78 190 70 L 610 70 Q 692 78 704 138 L 728 346 Z',
      strokeWidth: 3.6,
      fill: 'none',
    },
    // Roof headliner trim line
    {
      type: 'path',
      d: 'M 118 112 Q 400 84 682 112',
      strokeWidth: 2.2,
    },
    // Left A-pillar & side window glass
    {
      type: 'path',
      d: 'M 112 248 L 128 138 Q 138 106 184 98 L 222 98 L 194 248 Z',
      strokeWidth: 2.6,
      fill: 'tint',
    },
    // Right A-pillar & side window glass
    {
      type: 'path',
      d: 'M 688 248 L 672 138 Q 662 106 616 98 L 578 98 L 606 248 Z',
      strokeWidth: 2.6,
      fill: 'tint',
    },
    // Passing clouds / sky breeze outside windows
    {
      type: 'path',
      d: 'M 134 148 Q 152 136 168 148 Q 180 144 188 152',
      strokeWidth: 2,
      dashed: true,
    },
    {
      type: 'path',
      d: 'M 608 150 Q 624 138 640 150 Q 652 146 660 154',
      strokeWidth: 2,
      dashed: true,
    },
    // Passing road stripes outside windshield
    { type: 'line', x1: 140, y1: 218, x2: 186, y2: 204, strokeWidth: 2, dashed: true },
    { type: 'line', x1: 614, y1: 204, x2: 660, y2: 218, strokeWidth: 2, dashed: true },
    // Rearview mirror hanging from top center windshield
    { type: 'line', x1: 400, y1: 72, x2: 400, y2: 96, strokeWidth: 3 },
    { type: 'rect', x: 356, y: 94, width: 88, height: 22, rx: 6, strokeWidth: 2.8, fill: 'tint' },
    // Car seat backrest & headrest centered behind the character
    { type: 'rect', x: 358, y: 128, width: 84, height: 54, rx: 16, strokeWidth: 2.6, fill: 'none' },
    { type: 'line', x1: 378, y1: 182, x2: 378, y2: 206, strokeWidth: 3 },
    { type: 'line', x1: 422, y1: 182, x2: 422, y2: 206, strokeWidth: 3 },
    {
      type: 'path',
      d: 'M 294 316 L 308 216 Q 320 198 400 198 Q 480 198 492 216 L 506 316',
      strokeWidth: 2.5,
      fill: 'none',
    },
    // Diagonal seatbelt strap hint on left shoulder
    { type: 'line', x1: 232, y1: 162, x2: 332, y2: 298, strokeWidth: 4, dashed: true },
  ];
}

/**
 * Draws the lower curved car dashboard & steering wheel rim in front of the seat.
 */
function drawCarInteriorForeground(): DoodleElement[] {
  return [
    // Curved dashboard top edge across bottom of cabin (drawn behind arms/phone)
    {
      type: 'path',
      d: 'M 72 346 L 78 308 Q 210 294 400 298 Q 590 294 722 308 L 728 346 Z',
      strokeWidth: 3.2,
      fill: 'tint',
    },
    // Center console vents
    { type: 'rect', x: 358, y: 312, width: 84, height: 20, rx: 4, strokeWidth: 2, fill: 'none' },
    { type: 'line', x1: 370, y1: 319, x2: 430, y2: 319, strokeWidth: 1.5 },
    { type: 'line', x1: 370, y1: 325, x2: 430, y2: 325, strokeWidth: 1.5 },
    // Steering wheel positioned neatly on the left side of the dashboard
    { type: 'ellipse', cx: 188, cy: 316, rx: 56, ry: 42, strokeWidth: 5, fill: 'none' },
    { type: 'ellipse', cx: 188, cy: 316, rx: 44, ry: 32, strokeWidth: 2.2, fill: 'none' },
    { type: 'circle', cx: 188, cy: 316, r: 14, strokeWidth: 2.6, fill: 'tint' },
    { type: 'line', x1: 142, y1: 316, x2: 174, y2: 316, strokeWidth: 3.8 },
    { type: 'line', x1: 202, y1: 316, x2: 234, y2: 316, strokeWidth: 3.8 },
    { type: 'line', x1: 188, y1: 330, x2: 188, y2: 348, strokeWidth: 3.8 },
    // Side door handle cue
    { type: 'rect', x: 102, y: 266, width: 32, height: 10, rx: 4, strokeWidth: 2.2, fill: 'none' },
    { type: 'rect', x: 666, y: 266, width: 32, height: 10, rx: 4, strokeWidth: 2.2, fill: 'none' },
  ];
}

function drawCarExterior(): DoodleElement[] {
  return [
    { type: 'line', x1: 70, y1: 304, x2: 730, y2: 304, strokeWidth: 3.4 },
    { type: 'line', x1: 120, y1: 324, x2: 210, y2: 324, strokeWidth: 2.4, dashed: true },
    { type: 'line', x1: 340, y1: 324, x2: 460, y2: 324, strokeWidth: 2.4, dashed: true },
    { type: 'line', x1: 580, y1: 324, x2: 670, y2: 324, strokeWidth: 2.4, dashed: true },
    // Car body
    {
      type: 'path',
      d: 'M 150 282 L 154 228 Q 168 206 232 200 L 292 146 Q 312 128 360 128 L 490 128 Q 538 128 568 176 L 618 198 Q 656 212 658 250 L 656 282 Z',
      strokeWidth: 3.8,
      fill: 'tint',
      accent: true,
    },
    // Windows
    {
      type: 'path',
      d: 'M 254 198 L 306 144 Q 320 138 358 138 L 404 138 L 404 198 Z',
      strokeWidth: 2.8,
      fill: 'none',
    },
    {
      type: 'path',
      d: 'M 418 138 L 484 138 Q 520 138 548 184 L 548 198 L 418 198 Z',
      strokeWidth: 2.8,
      fill: 'none',
    },
    // Headlight & tail light
    { type: 'rect', x: 634, y: 224, width: 22, height: 14, rx: 4, strokeWidth: 2.4, fill: 'solid', accent: true },
    { type: 'rect', x: 152, y: 222, width: 16, height: 16, rx: 3, strokeWidth: 2.4, fill: 'none' },
    // Wheels
    { type: 'circle', cx: 256, cy: 282, r: 36, strokeWidth: 4, fill: 'solid' },
    { type: 'circle', cx: 256, cy: 282, r: 16, strokeWidth: 2.4, fill: 'tint' },
    { type: 'circle', cx: 546, cy: 282, r: 36, strokeWidth: 4, fill: 'solid' },
    { type: 'circle', cx: 546, cy: 282, r: 16, strokeWidth: 2.4, fill: 'tint' },
    // Speed lines
    { type: 'line', x1: 86, y1: 196, x2: 140, y2: 196, strokeWidth: 2.4, accent: true },
    { type: 'line', x1: 68, y1: 226, x2: 132, y2: 226, strokeWidth: 2.4, accent: true },
  ];
}

function drawOfficeBackground(): DoodleElement[] {
  return [
    // Floor / wall corner
    { type: 'line', x1: 64, y1: 320, x2: 736, y2: 320, strokeWidth: 3 },
    // Window frame on left
    { type: 'rect', x: 96, y: 84, width: 140, height: 118, rx: 6, strokeWidth: 2.8, fill: 'tint' },
    { type: 'line', x1: 166, y1: 84, x2: 166, y2: 202, strokeWidth: 2.2 },
    { type: 'line', x1: 96, y1: 143, x2: 236, y2: 143, strokeWidth: 2.2 },
    // Framed art on right wall
    { type: 'rect', x: 586, y: 92, width: 112, height: 82, rx: 4, strokeWidth: 2.4, fill: 'none' },
    { type: 'path', d: 'M 600 156 L 628 124 L 652 146 L 672 130 L 686 156', strokeWidth: 2, accent: true },
    // Desk surface
    { type: 'rect', x: 140, y: 274, width: 520, height: 18, rx: 4, strokeWidth: 3.2, fill: 'tint' },
    { type: 'line', x1: 176, y1: 292, x2: 176, y2: 344, strokeWidth: 3.2 },
    { type: 'line', x1: 624, y1: 292, x2: 624, y2: 344, strokeWidth: 3.2 },
  ];
}

function drawGymBackground(): DoodleElement[] {
  return [
    { type: 'line', x1: 64, y1: 332, x2: 736, y2: 332, strokeWidth: 3.2 },
    // Mirror outline
    { type: 'path', d: 'M 120 78 H 680 V 292 H 120 Z', strokeWidth: 2.2, dashed: true, fill: 'none' },
    // Background barbell rack on left
    { type: 'line', x1: 100, y1: 248, x2: 224, y2: 248, strokeWidth: 3.6 },
    { type: 'rect', x: 108, y: 222, width: 14, height: 52, rx: 3, strokeWidth: 2.8, fill: 'solid' },
    { type: 'rect', x: 198, y: 222, width: 14, height: 52, rx: 3, strokeWidth: 2.8, fill: 'solid' },
    // Background dumbbell on right
    { type: 'line', x1: 590, y1: 304, x2: 676, y2: 304, strokeWidth: 4 },
    { type: 'rect', x: 576, y: 286, width: 18, height: 36, rx: 4, strokeWidth: 2.8, fill: 'solid' },
    { type: 'rect', x: 672, y: 286, width: 18, height: 36, rx: 4, strokeWidth: 2.8, fill: 'solid' },
  ];
}

function drawCityStreetBackground(): DoodleElement[] {
  return [
    // Horizon road
    { type: 'line', x1: 64, y1: 326, x2: 736, y2: 326, strokeWidth: 3.2 },
    { type: 'line', x1: 90, y1: 344, x2: 180, y2: 344, strokeWidth: 2.4, dashed: true },
    { type: 'line', x1: 350, y1: 344, x2: 450, y2: 344, strokeWidth: 2.4, dashed: true },
    { type: 'line', x1: 610, y1: 344, x2: 710, y2: 344, strokeWidth: 2.4, dashed: true },
    // Left skyline buildings
    { type: 'rect', x: 84, y: 142, width: 82, height: 184, rx: 3, strokeWidth: 2.6, fill: 'tint' },
    { type: 'rect', x: 178, y: 184, width: 70, height: 142, rx: 3, strokeWidth: 2.4, fill: 'none' },
    // Right skyline buildings
    { type: 'rect', x: 560, y: 162, width: 76, height: 164, rx: 3, strokeWidth: 2.4, fill: 'none' },
    { type: 'rect', x: 646, y: 118, width: 74, height: 208, rx: 3, strokeWidth: 2.6, fill: 'tint' },
    // Sun & cloud
    { type: 'circle', cx: 520, cy: 108, r: 24, strokeWidth: 2.6, fill: 'tint', accent: true },
    { type: 'path', d: 'M 250 112 Q 266 94 286 106 Q 306 90 326 108 Q 344 110 342 124 L 246 124 Z', strokeWidth: 2.2 },
  ];
}

function drawNatureBackground(hasSun: boolean): DoodleElement[] {
  return [
    { type: 'path', d: 'M 64 316 Q 220 264 400 300 Q 580 268 736 316', strokeWidth: 3.2, fill: 'tint' },
    { type: 'path', d: 'M 100 286 L 210 156 L 312 276', strokeWidth: 2.6, fill: 'none' },
    { type: 'path', d: 'M 520 282 L 626 144 L 728 292', strokeWidth: 2.6, fill: 'none' },
    ...(hasSun
      ? [{ type: 'circle' as const, cx: 400, cy: 112, r: 30, strokeWidth: 2.8, fill: 'tint' as const, accent: true }]
      : []),
    // Trees
    { type: 'line', x1: 146, y1: 242, x2: 146, y2: 304, strokeWidth: 4 },
    { type: 'circle', cx: 146, cy: 224, r: 28, strokeWidth: 2.8, fill: 'tint' },
    { type: 'line', x1: 662, y1: 242, x2: 662, y2: 304, strokeWidth: 4 },
    { type: 'circle', cx: 662, cy: 224, r: 28, strokeWidth: 2.8, fill: 'tint' },
  ];
}

function drawHair(
  cx: number,
  headY: number,
  headR: number,
  style: HairStyle,
  dark: boolean
): DoodleElement[] {
  if (style === 'bald') return [];
  const fill = dark ? 'solid' : 'tint';

  if (style === 'long') {
    return [
      {
        type: 'path',
        d: `M ${r(cx - headR - 4)} ${r(headY + headR + 24)} Q ${r(cx - headR - 14)} ${r(headY - 12)} ${r(cx - headR + 2)} ${r(headY - headR + 4)} Q ${r(cx)} ${r(headY - headR - 16)} ${r(cx + headR - 2)} ${r(headY - headR + 4)} Q ${r(cx + headR + 14)} ${r(headY - 12)} ${r(cx + headR + 4)} ${r(headY + headR + 24)} L ${r(cx + headR - 8)} ${r(headY + headR + 10)} Q ${r(cx + headR)} ${r(headY - headR + 18)} ${r(cx)} ${r(headY - headR + 12)} Q ${r(cx - headR)} ${r(headY - headR + 18)} ${r(cx - headR + 8)} ${r(headY + headR + 10)} Z`,
        strokeWidth: 2.8,
        fill,
      },
    ];
  }

  if (style === 'curly') {
    return [
      { type: 'circle', cx: r(cx - 24), cy: r(headY - 22), r: 14, strokeWidth: 2.6, fill },
      { type: 'circle', cx: r(cx - 10), cy: r(headY - 34), r: 16, strokeWidth: 2.6, fill },
      { type: 'circle', cx: r(cx + 10), cy: r(headY - 34), r: 16, strokeWidth: 2.6, fill },
      { type: 'circle', cx: r(cx + 24), cy: r(headY - 22), r: 14, strokeWidth: 2.6, fill },
    ];
  }

  if (style === 'spiky') {
    return [
      {
        type: 'path',
        d: `M ${r(cx - headR)} ${r(headY - 8)} L ${r(cx - headR - 4)} ${r(headY - 26)} L ${r(cx - 18)} ${r(headY - 22)} L ${r(cx - 12)} ${r(headY - 44)} L ${r(cx + 2)} ${r(headY - 26)} L ${r(cx + 16)} ${r(headY - 44)} L ${r(cx + 22)} ${r(headY - 22)} L ${r(cx + headR + 4)} ${r(headY - 26)} L ${r(cx + headR)} ${r(headY - 8)} Q ${r(cx)} ${r(headY - 22)} ${r(cx - headR)} ${r(headY - 8)} Z`,
        strokeWidth: 2.6,
        fill,
      },
    ];
  }

  // Short crisp swept haircut (reads unmistakably as full BLACK hair when hairDark=true!)
  return [
    {
      type: 'path',
      d: `M ${r(cx - headR + 1)} ${r(headY - 4)} Q ${r(cx - headR - 5)} ${r(headY - 32)} ${r(cx - 8)} ${r(headY - headR - 11)} Q ${r(cx + 16)} ${r(headY - headR - 14)} ${r(cx + headR + 4)} ${r(headY - 26)} Q ${r(cx + headR + 2)} ${r(headY - 8)} ${r(cx + headR - 1)} ${r(headY - 4)} Q ${r(cx + 14)} ${r(headY - 22)} ${r(cx - 2)} ${r(headY - 19)} Q ${r(cx - 18)} ${r(headY - 22)} ${r(cx - headR + 1)} ${r(headY - 4)} Z`,
      strokeWidth: 2.8,
      fill,
    },
  ];
}

function drawFace(
  cx: number,
  headY: number,
  headR: number,
  spec: SceneSpec
): DoodleElement[] {
  const els: DoodleElement[] = [];
  const lookDown = spec.prop === 'phone' || spec.prop === 'laptop' || spec.prop === 'book';
  const eyeY = headY + (lookDown ? 1 : -2);

  // Ears
  els.push(
    { type: 'path', d: `M ${r(cx - headR + 1)} ${r(headY - 2)} Q ${r(cx - headR - 7)} ${r(headY + 4)} ${r(cx - headR + 2)} ${r(headY + 12)}`, strokeWidth: 2.4 },
    { type: 'path', d: `M ${r(cx + headR - 1)} ${r(headY - 2)} Q ${r(cx + headR + 7)} ${r(headY + 4)} ${r(cx + headR - 2)} ${r(headY + 12)}`, strokeWidth: 2.4 }
  );

  // Eyes (glancing down toward phone when holding phone!)
  els.push(
    { type: 'circle', cx: r(cx - 11), cy: r(eyeY), r: spec.expression === 'shocked' ? 4.5 : 3.2, strokeWidth: 2, fill: 'solid' },
    { type: 'circle', cx: r(cx + 11), cy: r(eyeY), r: spec.expression === 'shocked' ? 4.5 : 3.2, strokeWidth: 2, fill: 'solid' }
  );

  // Eyebrows
  if (spec.expression === 'angry') {
    els.push(
      { type: 'line', x1: r(cx - 19), y1: r(eyeY - 12), x2: r(cx - 5), y2: r(eyeY - 7), strokeWidth: 2.8 },
      { type: 'line', x1: r(cx + 19), y1: r(eyeY - 12), x2: r(cx + 5), y2: r(eyeY - 7), strokeWidth: 2.8 }
    );
  } else if (spec.expression === 'shocked') {
    els.push(
      { type: 'path', d: `M ${r(cx - 18)} ${r(eyeY - 12)} Q ${r(cx - 11)} ${r(eyeY - 18)} ${r(cx - 4)} ${r(eyeY - 12)}`, strokeWidth: 2.4 },
      { type: 'path', d: `M ${r(cx + 4)} ${r(eyeY - 12)} Q ${r(cx + 11)} ${r(eyeY - 18)} ${r(cx + 18)} ${r(eyeY - 12)}`, strokeWidth: 2.4 }
    );
  } else {
    els.push(
      { type: 'path', d: `M ${r(cx - 18)} ${r(eyeY - 9)} Q ${r(cx - 11)} ${r(eyeY - 12)} ${r(cx - 5)} ${r(eyeY - 9)}`, strokeWidth: spec.muscular ? 3.2 : 2.2 },
      { type: 'path', d: `M ${r(cx + 5)} ${r(eyeY - 9)} Q ${r(cx + 11)} ${r(eyeY - 12)} ${r(cx + 18)} ${r(eyeY - 9)}`, strokeWidth: spec.muscular ? 3.2 : 2.2 }
    );
  }

  // Nose
  els.push({
    type: 'path',
    d: `M ${r(cx)} ${r(eyeY + 3)} L ${r(cx - 3)} ${r(eyeY + 12)} Q ${r(cx)} ${r(eyeY + 14)} ${r(cx + 3)} ${r(eyeY + 12)}`,
    strokeWidth: 2,
  });

  // Mouth
  if (spec.expression === 'happy') {
    els.push({
      type: 'path',
      d: `M ${r(cx - 11)} ${r(headY + 17)} Q ${r(cx)} ${r(headY + 27)} ${r(cx + 11)} ${r(headY + 17)}`,
      strokeWidth: 2.4,
    });
  } else if (spec.expression === 'sad' || spec.expression === 'angry') {
    els.push({
      type: 'path',
      d: `M ${r(cx - 10)} ${r(headY + 22)} Q ${r(cx)} ${r(headY + 15)} ${r(cx + 10)} ${r(headY + 22)}`,
      strokeWidth: 2.4,
    });
  } else if (spec.expression === 'shocked') {
    els.push({
      type: 'circle',
      cx: r(cx),
      cy: r(headY + 20),
      r: 6,
      strokeWidth: 2.4,
      fill: 'none',
    });
  } else {
    els.push({
      type: 'path',
      d: `M ${r(cx - 8)} ${r(headY + 19)} Q ${r(cx)} ${r(headY + 22)} ${r(cx + 8)} ${r(headY + 19)}`,
      strokeWidth: 2.2,
    });
  }

  if (spec.glasses) {
    els.push(
      { type: 'rect', x: r(cx - 21), y: r(eyeY - 8), width: 17, height: 12, rx: 3, strokeWidth: 2.4, fill: 'none' },
      { type: 'rect', x: r(cx + 4), y: r(eyeY - 8), width: 17, height: 12, rx: 3, strokeWidth: 2.4, fill: 'none' },
      { type: 'line', x1: r(cx - 4), y1: r(eyeY - 2), x2: r(cx + 4), y2: r(eyeY - 2), strokeWidth: 2.4 }
    );
  }

  if (spec.beard) {
    els.push({
      type: 'path',
      d: `M ${r(cx - headR + 4)} ${r(headY + 10)} Q ${r(cx - headR + 4)} ${r(headY + headR + 2)} ${r(cx)} ${r(headY + headR + 4)} Q ${r(cx + headR - 4)} ${r(headY + headR + 2)} ${r(cx + headR - 4)} ${r(headY + 10)} Q ${r(cx + 10)} ${r(headY + 26)} ${r(cx)} ${r(headY + 26)} Q ${r(cx - 10)} ${r(headY + 26)} ${r(cx - headR + 4)} ${r(headY + 10)} Z`,
      strokeWidth: 2,
      fill: spec.hairDark ? 'solid' : 'tint',
    });
  }

  if (spec.hat) {
    els.push(
      {
        type: 'path',
        d: `M ${r(cx - headR - 2)} ${r(headY - 14)} Q ${r(cx)} ${r(headY - headR - 24)} ${r(cx + headR + 2)} ${r(headY - 14)} Z`,
        strokeWidth: 2.8,
        fill: 'tint',
        accent: true,
      },
      { type: 'line', x1: r(cx - headR - 6), y1: r(headY - 14), x2: r(cx + headR + 18), y2: r(headY - 14), strokeWidth: 3.4, accent: true }
    );
  }

  return els;
}

/**
 * Draws the expressive torso, broad muscular shoulders/arms when muscular=true,
 * and hands gripping the requested held prop directly in front!
 */
function drawCharacterWithProp(
  cx: number,
  headY: number,
  spec: SceneSpec
): DoodleElement[] {
  const els: DoodleElement[] = [];
  const headR = spec.muscular ? 33 : 30;
  const shoulderW = spec.muscular ? 92 : spec.female ? 56 : 68;
  const neckW = spec.muscular ? 22 : 14;
  const shoulderY = headY + headR + 18;
  const torsoBottomY = shoulderY + 94;

  // Hair BEHIND head for long hair
  if (spec.hairStyle === 'long') {
    els.push(...drawHair(cx, headY, headR, spec.hairStyle, spec.hairDark));
  }

  // Head & jawline (slightly squarer strong jaw for muscular guy)
  if (spec.muscular && !spec.female) {
    els.push({
      type: 'path',
      d: `M ${r(cx - headR)} ${r(headY - 8)} Q ${r(cx - headR)} ${r(headY - headR)} ${r(cx)} ${r(headY - headR)} Q ${r(cx + headR)} ${r(headY - headR)} ${r(cx + headR)} ${r(headY - 8)} L ${r(cx + headR - 3)} ${r(headY + 14)} Q ${r(cx + headR - 8)} ${r(headY + headR + 2)} ${r(cx)} ${r(headY + headR + 3)} Q ${r(cx - headR + 8)} ${r(headY + headR + 2)} ${r(cx - headR + 3)} ${r(headY + 14)} Z`,
      strokeWidth: 3.4,
      fill: 'none',
    });
  } else {
    els.push({
      type: 'ellipse',
      cx: r(cx),
      cy: r(headY),
      rx: headR,
      ry: headR + 2,
      strokeWidth: 3.2,
      fill: 'none',
    });
  }

  // Face details
  els.push(...drawFace(cx, headY, headR, spec));

  // Hair on TOP of head (short/curly/spiky)
  if (spec.hairStyle !== 'long') {
    els.push(...drawHair(cx, headY, headR, spec.hairStyle, spec.hairDark));
  }

  // Strong neck & traps
  els.push(
    { type: 'line', x1: r(cx - neckW), y1: r(headY + headR - 2), x2: r(cx - neckW - (spec.muscular ? 16 : 6)), y2: r(shoulderY), strokeWidth: 3.2 },
    { type: 'line', x1: r(cx + neckW), y1: r(headY + headR - 2), x2: r(cx + neckW + (spec.muscular ? 16 : 6)), y2: r(shoulderY), strokeWidth: 3.2 }
  );

  // Torso (broad V-taper with pec/chest definition when muscular!)
  els.push({
    type: 'path',
    d: `M ${r(cx - shoulderW)} ${r(shoulderY + 14)} Q ${r(cx - shoulderW + 18)} ${r(shoulderY - 6)} ${r(cx - neckW - (spec.muscular ? 14 : 6))} ${r(shoulderY)} Q ${r(cx)} ${r(shoulderY + 16)} ${r(cx + neckW + (spec.muscular ? 14 : 6))} ${r(shoulderY)} Q ${r(cx + shoulderW - 18)} ${r(shoulderY - 6)} ${r(cx + shoulderW)} ${r(shoulderY + 14)} L ${r(cx + shoulderW - (spec.muscular ? 24 : 16))} ${r(torsoBottomY)} L ${r(cx - shoulderW + (spec.muscular ? 24 : 16))} ${r(torsoBottomY)} Z`,
    strokeWidth: 3.6,
    fill: 'none',
  });

  if (spec.muscular) {
    // Defined chest / pecs contour & subtle collar
    els.push(
      { type: 'path', d: `M ${r(cx - 52)} ${r(shoulderY + 40)} Q ${r(cx - 24)} ${r(shoulderY + 52)} ${r(cx - 2)} ${r(shoulderY + 40)}`, strokeWidth: 2.2 },
      { type: 'path', d: `M ${r(cx + 2)} ${r(shoulderY + 40)} Q ${r(cx + 24)} ${r(shoulderY + 52)} ${r(cx + 52)} ${r(shoulderY + 40)}`, strokeWidth: 2.2 },
      { type: 'line', x1: r(cx), y1: r(shoulderY + 26), x2: r(cx), y2: r(shoulderY + 46), strokeWidth: 2 }
    );
  }

  // Arms & Held Prop!
  if (spec.prop === 'phone') {
    const phX = cx;
    const phY = shoulderY + 62;
    const phW = 54;
    const phH = 88;
    const armThick = spec.muscular ? 3.8 : 3.2;

    // Left muscular bent upper arm & bicep curving inward to grip phone
    els.push(
      {
        type: 'path',
        d: `M ${r(cx - shoulderW)} ${r(shoulderY + 14)} Q ${r(cx - shoulderW - (spec.muscular ? 26 : 10))} ${r(shoulderY + 64)} ${r(phX - phW / 2 - 4)} ${r(phY + 16)}`,
        strokeWidth: armThick,
      },
      {
        type: 'path',
        d: `M ${r(cx - shoulderW + (spec.muscular ? 28 : 16))} ${r(shoulderY + 34)} Q ${r(cx - shoulderW + (spec.muscular ? 6 : 4))} ${r(shoulderY + 58)} ${r(phX - phW / 2 - 2)} ${r(phY - 6)}`,
        strokeWidth: armThick - 0.6,
      }
    );
    // Right muscular bent upper arm & bicep curving inward to grip phone
    els.push(
      {
        type: 'path',
        d: `M ${r(cx + shoulderW)} ${r(shoulderY + 14)} Q ${r(cx + shoulderW + (spec.muscular ? 26 : 10))} ${r(shoulderY + 64)} ${r(phX + phW / 2 + 4)} ${r(phY + 16)}`,
        strokeWidth: armThick,
      },
      {
        type: 'path',
        d: `M ${r(cx + shoulderW - (spec.muscular ? 28 : 16))} ${r(shoulderY + 34)} Q ${r(cx + shoulderW - (spec.muscular ? 6 : 4))} ${r(shoulderY + 58)} ${r(phX + phW / 2 + 2)} ${r(phY - 6)}`,
        strokeWidth: armThick - 0.6,
      }
    );

    if (spec.muscular) {
      // Subtle bicep peak curve cues
      els.push(
        { type: 'path', d: `M ${r(cx - shoulderW - 6)} ${r(shoulderY + 30)} Q ${r(cx - shoulderW - 18)} ${r(shoulderY + 46)} ${r(cx - shoulderW - 4)} ${r(shoulderY + 58)}`, strokeWidth: 2 },
        { type: 'path', d: `M ${r(cx + shoulderW + 6)} ${r(shoulderY + 30)} Q ${r(cx + shoulderW + 18)} ${r(shoulderY + 46)} ${r(cx + shoulderW + 4)} ${r(shoulderY + 58)}`, strokeWidth: 2 }
      );
    }

    // Smartphone right in front, held clearly by BOTH hands
    els.push(
      { type: 'rect', x: r(phX - phW / 2), y: r(phY - phH / 2), width: phW, height: phH, rx: 10, strokeWidth: 3.8, fill: 'tint', accent: true },
      { type: 'rect', x: r(phX - phW / 2 + 6), y: r(phY - phH / 2 + 10), width: phW - 12, height: phH - 22, rx: 4, strokeWidth: 2, fill: 'none' },
      { type: 'line', x1: r(phX - 9), y1: r(phY - phH / 2 + 5), x2: r(phX + 9), y2: r(phY - phH / 2 + 5), strokeWidth: 2.2 },
      // Screen content lines
      { type: 'line', x1: r(phX - 15), y1: r(phY - 18), x2: r(phX + 15), y2: r(phY - 18), strokeWidth: 2.2, accent: true },
      { type: 'line', x1: r(phX - 15), y1: r(phY - 6), x2: r(phX + 10), y2: r(phY - 6), strokeWidth: 2 },
      { type: 'line', x1: r(phX - 15), y1: r(phY + 6), x2: r(phX + 14), y2: r(phY + 6), strokeWidth: 2 },
      { type: 'line', x1: r(phX - 15), y1: r(phY + 18), x2: r(phX + 6), y2: r(phY + 18), strokeWidth: 2 },
      // Soft screen glow accent ticks
      { type: 'line', x1: r(phX - 42), y1: r(phY - 36), x2: r(phX - 34), y2: r(phY - 28), strokeWidth: 2.4, accent: true },
      { type: 'line', x1: r(phX + 42), y1: r(phY - 36), x2: r(phX + 34), y2: r(phY - 28), strokeWidth: 2.4, accent: true }
    );

    // Hands & gripping fingers wrapped cleanly over BOTH edges of the phone!
    els.push(
      { type: 'ellipse', cx: r(phX - phW / 2 - 2), cy: r(phY + 6), rx: 10, ry: 18, strokeWidth: 2.8, fill: 'none' },
      { type: 'line', x1: r(phX - phW / 2 + 1), y1: r(phY - 4), x2: r(phX - phW / 2 + 9), y2: r(phY - 4), strokeWidth: 2.6 },
      { type: 'line', x1: r(phX - phW / 2 + 1), y1: r(phY + 5), x2: r(phX - phW / 2 + 9), y2: r(phY + 5), strokeWidth: 2.6 },
      { type: 'line', x1: r(phX - phW / 2 + 1), y1: r(phY + 14), x2: r(phX - phW / 2 + 9), y2: r(phY + 14), strokeWidth: 2.6 },
      { type: 'ellipse', cx: r(phX + phW / 2 + 2), cy: r(phY + 6), rx: 10, ry: 18, strokeWidth: 2.8, fill: 'none' },
      { type: 'line', x1: r(phX + phW / 2 - 1), y1: r(phY - 4), x2: r(phX + phW / 2 - 9), y2: r(phY - 4), strokeWidth: 2.6 },
      { type: 'line', x1: r(phX + phW / 2 - 1), y1: r(phY + 5), x2: r(phX + phW / 2 - 9), y2: r(phY + 5), strokeWidth: 2.6 },
      { type: 'line', x1: r(phX + phW / 2 - 1), y1: r(phY + 14), x2: r(phX + phW / 2 - 9), y2: r(phY + 14), strokeWidth: 2.6 }
    );
  } else if (spec.prop === 'laptop') {
    els.push(
      { type: 'path', d: `M ${r(cx - shoulderW)} ${r(shoulderY + 14)} Q ${r(cx - shoulderW - 14)} ${r(shoulderY + 56)} ${r(cx - 56)} ${r(shoulderY + 76)}`, strokeWidth: 3.4 },
      { type: 'path', d: `M ${r(cx + shoulderW)} ${r(shoulderY + 14)} Q ${r(cx + shoulderW + 14)} ${r(shoulderY + 56)} ${r(cx + 56)} ${r(shoulderY + 76)}`, strokeWidth: 3.4 },
      { type: 'rect', x: r(cx - 64), y: r(shoulderY + 34), width: 128, height: 76, rx: 8, strokeWidth: 3.6, fill: 'tint', accent: true },
      { type: 'circle', cx: r(cx), cy: r(shoulderY + 72), r: 8, strokeWidth: 2.4, fill: 'none' },
      { type: 'line', x1: r(cx - 78), y1: r(shoulderY + 112), x2: r(cx + 78), y2: r(shoulderY + 112), strokeWidth: 3.8 }
    );
  } else if (spec.prop === 'book') {
    els.push(
      { type: 'path', d: `M ${r(cx - shoulderW)} ${r(shoulderY + 14)} Q ${r(cx - shoulderW - 12)} ${r(shoulderY + 58)} ${r(cx - 54)} ${r(shoulderY + 68)}`, strokeWidth: 3.4 },
      { type: 'path', d: `M ${r(cx + shoulderW)} ${r(shoulderY + 14)} Q ${r(cx + shoulderW + 12)} ${r(shoulderY + 58)} ${r(cx + 54)} ${r(shoulderY + 68)}`, strokeWidth: 3.4 },
      { type: 'path', d: `M ${r(cx)} ${r(shoulderY + 32)} Q ${r(cx - 32)} ${r(shoulderY + 24)} ${r(cx - 58)} ${r(shoulderY + 34)} L ${r(cx - 58)} ${r(shoulderY + 94)} Q ${r(cx - 32)} ${r(shoulderY + 84)} ${r(cx)} ${r(shoulderY + 94)} Z`, strokeWidth: 3.2, fill: 'tint' },
      { type: 'path', d: `M ${r(cx)} ${r(shoulderY + 32)} Q ${r(cx + 32)} ${r(shoulderY + 24)} ${r(cx + 58)} ${r(shoulderY + 34)} L ${r(cx + 58)} ${r(shoulderY + 94)} Q ${r(cx + 32)} ${r(shoulderY + 84)} ${r(cx)} ${r(shoulderY + 94)} Z`, strokeWidth: 3.2, fill: 'tint', accent: true }
    );
  } else if (spec.prop === 'coffee') {
    els.push(
      { type: 'path', d: `M ${r(cx - shoulderW)} ${r(shoulderY + 14)} Q ${r(cx - shoulderW - 10)} ${r(shoulderY + 64)} ${r(cx - shoulderW + 16)} ${r(shoulderY + 94)}`, strokeWidth: 3.4 },
      { type: 'path', d: `M ${r(cx + shoulderW)} ${r(shoulderY + 14)} Q ${r(cx + shoulderW + 14)} ${r(shoulderY + 54)} ${r(cx + 42)} ${r(shoulderY + 52)}`, strokeWidth: 3.4 },
      { type: 'rect', x: r(cx + 18), y: r(shoulderY + 32), width: 32, height: 38, rx: 5, strokeWidth: 3.2, fill: 'tint', accent: true },
      { type: 'path', d: `M ${r(cx + 50)} ${r(shoulderY + 40)} Q ${r(cx + 62)} ${r(shoulderY + 44)} ${r(cx + 50)} ${r(shoulderY + 60)}`, strokeWidth: 2.6 },
      { type: 'path', d: `M ${r(cx + 28)} ${r(shoulderY + 24)} Q ${r(cx + 22)} ${r(shoulderY + 14)} ${r(cx + 30)} ${r(shoulderY + 8)}`, strokeWidth: 2, accent: true },
      { type: 'path', d: `M ${r(cx + 40)} ${r(shoulderY + 24)} Q ${r(cx + 34)} ${r(shoulderY + 14)} ${r(cx + 42)} ${r(shoulderY + 8)}`, strokeWidth: 2, accent: true }
    );
  } else if (spec.prop === 'dumbbell') {
    els.push(
      { type: 'path', d: `M ${r(cx - shoulderW)} ${r(shoulderY + 14)} L ${r(cx - shoulderW - 26)} ${r(shoulderY + 50)} L ${r(cx - shoulderW - 6)} ${r(shoulderY + 4)}`, strokeWidth: 3.8 },
      { type: 'path', d: `M ${r(cx + shoulderW)} ${r(shoulderY + 14)} L ${r(cx + shoulderW + 26)} ${r(shoulderY + 50)} L ${r(cx + shoulderW + 6)} ${r(shoulderY + 4)}`, strokeWidth: 3.8 },
      // Left dumbbell
      { type: 'line', x1: r(cx - shoulderW - 30), y1: r(shoulderY + 2), x2: r(cx - shoulderW + 18), y2: r(shoulderY + 2), strokeWidth: 4 },
      { type: 'rect', x: r(cx - shoulderW - 36), y: r(shoulderY - 14), width: 12, height: 32, rx: 3, strokeWidth: 2.6, fill: 'solid', accent: true },
      { type: 'rect', x: r(cx - shoulderW + 12), y: r(shoulderY - 14), width: 12, height: 32, rx: 3, strokeWidth: 2.6, fill: 'solid', accent: true },
      // Right dumbbell
      { type: 'line', x1: r(cx + shoulderW - 18), y1: r(shoulderY + 2), x2: r(cx + shoulderW + 30), y2: r(shoulderY + 2), strokeWidth: 4 },
      { type: 'rect', x: r(cx + shoulderW - 24), y: r(shoulderY - 14), width: 12, height: 32, rx: 3, strokeWidth: 2.6, fill: 'solid', accent: true },
      { type: 'rect', x: r(cx + shoulderW + 24), y: r(shoulderY - 14), width: 12, height: 32, rx: 3, strokeWidth: 2.6, fill: 'solid', accent: true }
    );
  } else {
    // Natural confident arms down
    els.push(
      { type: 'path', d: `M ${r(cx - shoulderW)} ${r(shoulderY + 14)} Q ${r(cx - shoulderW - (spec.muscular ? 18 : 8))} ${r(shoulderY + 56)} ${r(cx - shoulderW + 6)} ${r(torsoBottomY)}`, strokeWidth: spec.muscular ? 4 : 3.2 },
      { type: 'path', d: `M ${r(cx + shoulderW)} ${r(shoulderY + 14)} Q ${r(cx + shoulderW + (spec.muscular ? 18 : 8))} ${r(shoulderY + 56)} ${r(cx + shoulderW - 6)} ${r(torsoBottomY)}`, strokeWidth: spec.muscular ? 4 : 3.2 }
    );
  }

  return els;
}

function drawPet(kind: 'dog' | 'cat', cx: number, cy: number): DoodleElement[] {
  if (kind === 'cat') {
    return [
      { type: 'ellipse', cx: r(cx), cy: r(cy + 20), rx: 38, ry: 26, strokeWidth: 3.2, fill: 'tint' },
      { type: 'circle', cx: r(cx + 28), cy: r(cy - 12), r: 22, strokeWidth: 3.2, fill: 'none' },
      { type: 'polyline', points: `${r(cx + 12)},${r(cy - 28)} ${r(cx + 18)},${r(cy - 48)} ${r(cx + 28)},${r(cy - 32)}`, strokeWidth: 2.8, fill: 'tint' },
      { type: 'polyline', points: `${r(cx + 30)},${r(cy - 32)} ${r(cx + 42)},${r(cy - 48)} ${r(cx + 46)},${r(cy - 26)}`, strokeWidth: 2.8, fill: 'tint' },
      { type: 'circle', cx: r(cx + 22), cy: r(cy - 14), r: 2.6, strokeWidth: 1.5, fill: 'solid' },
      { type: 'circle', cx: r(cx + 36), cy: r(cy - 14), r: 2.6, strokeWidth: 1.5, fill: 'solid' },
      { type: 'path', d: `M ${r(cx - 36)} ${r(cy + 16)} Q ${r(cx - 64)} ${r(cy - 10)} ${r(cx - 48)} ${r(cy - 32)}`, strokeWidth: 3.2, accent: true },
    ];
  }
  return [
    { type: 'ellipse', cx: r(cx), cy: r(cy + 18), rx: 46, ry: 24, strokeWidth: 3.4, fill: 'tint' },
    { type: 'circle', cx: r(cx + 42), cy: r(cy - 10), r: 22, strokeWidth: 3.4, fill: 'none' },
    { type: 'ellipse', cx: r(cx + 62), cy: r(cy - 2), rx: 12, ry: 8, strokeWidth: 2.8, fill: 'none' },
    { type: 'circle', cx: r(cx + 70), cy: r(cy - 5), r: 3.5, strokeWidth: 1.8, fill: 'solid' },
    { type: 'ellipse', cx: r(cx + 28), cy: r(cy - 10), rx: 8, ry: 16, strokeWidth: 2.6, fill: 'solid' },
    { type: 'line', x1: r(cx - 26), y1: r(cy + 36), x2: r(cx - 28), y2: r(cy + 62), strokeWidth: 3.4 },
    { type: 'line', x1: r(cx + 24), y1: r(cy + 36), x2: r(cx + 28), y2: r(cy + 62), strokeWidth: 3.4 },
    { type: 'path', d: `M ${r(cx - 44)} ${r(cy + 10)} Q ${r(cx - 64)} ${r(cy - 10)} ${r(cx - 56)} ${r(cy - 22)}`, strokeWidth: 3.2, accent: true },
  ];
}

/**
 * Composes a real multi-layer narrative scene directly from a natural English
 * description (character build + hair + face + held props + environment setting).
 * Returns null when the prompt is better served by a diagram/chart/VS/checklist layout.
 */
export function tryComposeNarrativeScene(description: string): SceneDoodle | null {
  const lower = description.toLowerCase();
  // Leave explicit diagram/layout prompts to sketchComposer's structured layouts
  if (
    /\bvs\.?\b|\bversus\b|\bchecklist\b|\bchart\b|\bgraph\b|\btimeline\b|\bloop\b|\bcycle\b|\bcomparison\b|\bbefore\b.*\bafter\b/.test(
      lower
    )
  ) {
    return null;
  }

  const spec = parseSceneSpec(description);
  const hasRichNarrative =
    spec.hasCharacter ||
    spec.setting === 'carExterior' ||
    spec.setting === 'carInterior' ||
    spec.hasDog ||
    spec.hasCat ||
    spec.setting === 'gym' ||
    spec.setting === 'cityStreet' ||
    spec.setting === 'nature';

  if (!hasRichNarrative) return null;

  const elements: DoodleElement[] = [];

  // Layer 1: Environment background (+ car dashboard behind foreground arms/phone)
  if (spec.setting === 'carInterior') {
    elements.push(...drawCarInteriorBackground(), ...drawCarInteriorForeground());
  }
  else if (spec.setting === 'carExterior') elements.push(...drawCarExterior());
  else if (spec.setting === 'office') elements.push(...drawOfficeBackground());
  else if (spec.setting === 'gym') elements.push(...drawGymBackground());
  else if (spec.setting === 'cityStreet') elements.push(...drawCityStreetBackground());
  else if (spec.setting === 'nature') elements.push(...drawNatureBackground(spec.hasSun || true));

  // Layer 2 & 3: Main character + held prop in front of setting
  if (spec.hasCharacter) {
    const headY = spec.setting === 'carInterior' ? 148 : 148;
    elements.push(...drawCharacterWithProp(400, headY, spec));
  } else if (spec.hasDog) {
    elements.push(...drawPet('dog', 400, 250));
  } else if (spec.hasCat) {
    elements.push(...drawPet('cat', 400, 250));
  }

  // Compact title badge only if needed for non-character exterior shots
  if (!spec.hasCharacter && spec.hasCarObject && spec.setting === 'carExterior') {
    elements.push(
      { type: 'text', x: 400, y: 356, text: 'ON THE ROAD', size: 20, anchor: 'middle', accent: true }
    );
  }

  return elements.length > 0 ? { viewBox: '0 0 800 450', elements } : null;
}
