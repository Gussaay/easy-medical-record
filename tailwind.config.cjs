/*
  Design tokens. Every colour is a CSS variable (RGB channels) set in
  index.css for the light and dark themes, so one class works in both.
  Colour carries meaning: triage colours for urgency only, growth bands for
  growth only, the primary for actions and the current place.
*/
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: v('ink'), soft: v('ink-soft'), faint: v('ink-faint') },
        paper: { DEFAULT: v('paper'), sheet: v('sheet'), grid: v('grid'), raised: v('raised') },
        rule: v('rule'),
        pen: { DEFAULT: v('pen'), deep: v('pen-deep'), wash: v('pen-wash') },
        triage: { emergency: v('emergency'), priority: v('priority'), routine: v('routine') },
        tint: { emergency: v('emergency-tint'), priority: v('priority-tint'), routine: v('routine-tint') },
        band: { boy: '#DCEAF7', girl: '#F7DDE8' },
      },
      fontFamily: {
        sans: ['Rubik', 'Manrope', '"Readex Pro Variable"', '"Readex Pro"', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        vital: ['2.25rem', { lineHeight: '1', fontWeight: '300' }],
      },
      borderRadius: { slip: '20px', card: '28px', bubble: '20px' },
      boxShadow: {
        soft: '0 8px 24px rgb(18 58 158 / .08)',
        pop: '0 12px 32px -8px rgb(16 24 40 / .18), 0 4px 8px -4px rgb(16 24 40 / .08)',
      },
    },
  },
  plugins: [],
};
