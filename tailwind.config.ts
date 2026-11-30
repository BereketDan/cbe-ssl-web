import type { Config } from 'tailwindcss';

/* Align UI [1.1] tokens, as bound in the CBE SSL Figma file.
   primary is CBE purple. The file paints #9F338E by hand on its primary
   buttons; the library's own primary-base is blue (#335CFF). darker is the
   #6B1870 under the Sign in button. */
const config: Config = {
  /* lib is scanned too: the sample data carries colour classes */
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: { base: '#9F338E', darker: '#6B1870' },
        bg: {
          'white-0': '#FFFFFF',
          'weak-50': '#F7F7F7',
          'soft-200': '#EBEBEB',
          'sub-300': '#D1D1D1',
        },
        text: {
          'strong-950': '#171717',
          'sub-600': '#5C5C5C',
          'soft-400': '#686868',
          'disabled-300': '#D1D1D1',
          'white-0': '#FFFFFF',
        },
        stroke: {
          'soft-200': '#EBEBEB',
          'sub-300': '#D1D1D1',
          'strong-950': '#171717',
        },
        state: {
          success: '#1FC16B',
          'success-lighter': '#E0FAEC',
          error: '#FB3748',
          warning: '#FA7319',
          away: '#F6B51E',
          information: '#335CFF',
          feature: '#7D52F4',
          stable: '#22D3BB',
        },
        cbe: { gold: '#BA8841' },
      },
      textColor: {
        'state-success': '#137842',
        'state-error': '#B42335',
        'state-warning': '#A34409',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'title-h5': ['24px', { lineHeight: '32px', fontWeight: '500' }],
        'label-lg': ['18px', { lineHeight: '24px', letterSpacing: '-0.015em', fontWeight: '500' }],
        'label-md': ['16px', { lineHeight: '24px', letterSpacing: '-0.011em', fontWeight: '500' }],
        'label-sm': ['14px', { lineHeight: '20px', letterSpacing: '-0.006em', fontWeight: '500' }],
        'label-xs': ['12px', { lineHeight: '16px', fontWeight: '500' }],
        'paragraph-md': ['16px', { lineHeight: '24px', letterSpacing: '-0.011em', fontWeight: '400' }],
        'paragraph-sm': ['14px', { lineHeight: '20px', letterSpacing: '-0.006em', fontWeight: '400' }],
        'paragraph-xs': ['12px', { lineHeight: '16px', fontWeight: '400' }],
        'subheading-xs': ['12px', { lineHeight: '16px', letterSpacing: '0.04em', fontWeight: '500' }],
        'subheading-2xs': ['11px', { lineHeight: '12px', letterSpacing: '0.02em', fontWeight: '500' }],
      },
      borderRadius: { '10': '10px' },
      boxShadow: {
        'regular-xs': '0 1px 2px 0 rgba(10, 13, 20, 0.03)',
        'regular-sm': '0 2px 4px 0 rgba(27, 28, 29, 0.04)',
        /* the file's custom-shadows/medium is an 8-layer stack; this is its outer layer */
        'custom-md': '0 16px 32px -12px rgba(14, 18, 27, 0.1)',
      },
    },
  },
  plugins: [],
};

export default config;
