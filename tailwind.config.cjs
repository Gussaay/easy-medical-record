/*
  Design tokens: "ballpoint on chart paper".
  Colour carries meaning. The triage colours are used for triage only,
  the growth bands for growth only, ballpoint for actions only.
*/
module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#18233A', soft: '#4A5568', faint: '#7B8798' },
        paper: { DEFAULT: '#F5F8FA', sheet: '#FFFFFF', grid: '#E6ECF1' },
        rule: '#D8E0E8',
        pen: { DEFAULT: '#2B3FB4', deep: '#1F2E8A', wash: '#E8EBF8' },
        triage: { emergency: '#C8102E', priority: '#D97000', routine: '#2E7D4F' },
        band: { boy: '#DCEAF7', girl: '#F7DDE8' },
      },
      fontFamily: {
        sans: ['"Readex Pro Variable"', '"Readex Pro"', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        vital: ['2.25rem', { lineHeight: '1', fontWeight: '300' }],
      },
      borderRadius: { slip: '3px' },
    },
  },
  plugins: [],
};
