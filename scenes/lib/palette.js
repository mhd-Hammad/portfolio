// Signal Paper palette, shared by every scene. One object, two names:
// `palette` (scenes 0-4 style) and `PALETTE` (scenes 5-8 style) are the same object.
// Rule: `accent` (signal orange) marks only what is ACTIVE right now.
export const palette = {
  bg: '#F2ECE1',        // page / studio backdrop (matches --bg in css/style.css)
  surface: '#FAF6EE',   // cards, tiles, paper objects
  ink: '#17150F',       // text, ink lines, frames
  muted: '#7B7366',     // secondary text, inactive marks
  accent: '#FF4A1C',    // signal orange: active
  accent2: '#2B3A67',   // ink blue: data, done, safe, structure
  threat: '#E8361A',    // orange-red, used sparingly for attacks / failures

  // derived paper tones
  paperShade: '#E8E0D2', // slightly darker paper (shelves, spines)
  paperDeep: '#D9CEBB',  // deepest paper tone
  shade: '#E6DED0',      // rails, pedestals
  line: '#CFC6B6',       // hairlines on paper
  shadow: '#4A3B28',     // warm shadow tint
  keyLight: '#FFF0DC',   // warm key light
  fillLight: '#E4E8F5',  // cool fill light
};
export const PALETTE = palette;

// Same stacks as css/style.css. The page loads the webfonts; scenes wait for them (see loadFonts).
export const fonts = {
  display: '"Instrument Serif", Georgia, serif',
  text: 'Inter, "Helvetica Neue", Arial, system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, Menlo, monospace',
};
export const FONTS = fonts;

/** Canvas font string: f('mono', 28, 500) */
export const f = (kind, px, weight = 400, style = '') =>
  `${style} ${weight} ${Math.round(px)}px ${fonts[kind]}`.trim();
