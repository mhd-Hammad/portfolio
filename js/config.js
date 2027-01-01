// Site-wide settings for the 3D story.

// The shared 3D character: the robot (assets/robot.glb). With no fallback, a simple primitive robot is drawn.
// `url` is checked first with a HEAD request; when it is missing, `fallback` is used.
// A missing `url` shows one 404 line in the browser console (browsers log it, scripts can't hide it),
// so `probe: false` skips the check and loads `fallback` straight away.
// For testing without editing this file: ?character=0 (none), ?character=1 (url), ?character=path/to/file.glb
export const CHARACTER = {
  url: 'assets/robot.glb',
  fallback: '',
  probe: true,
  enabled: true,
};

// Number of story chapters (scenes/scene0.js … scene8.js).
export const CHAPTERS = 9;

// Crossfade length between two scenes, in seconds.
export const FADE_SECONDS = 0.6;

// Scenes kept alive on each side of the active one. Others are disposed.
export const KEEP_RADIUS = 2;

// Progress used for every scene when the visitor prefers reduced motion.
export const STILL_PROGRESS = 0.5;

// Background colour of the canvas (Signal Paper --bg).
export const CLEAR_COLOR = 0xf2ece1;

// Lower the pixel ratio when the high tier can't keep up: if the average frame rate over `window`
// seconds stays under `minFps`, the next step in `steps` is used. Only steps down, once per step.
export const QUALITY_DROP = { minFps: 40, window: 3, steps: [1.25, 1] };
