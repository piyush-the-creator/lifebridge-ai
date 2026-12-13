import type { Config } from 'tailwindcss';

// LIFEBridge AI design tokens: calm, trustworthy emergency palette.
// Contrast ratios computed with the WCAG 2.1 relative luminance formula;
// every text/background pair below passes 4.5:1.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#FFFFFF',
        surface: '#F2F7F5', // ink on surface 15.40:1, muted on surface 7.42:1
        ink: '#12211C', // on paper 16.67:1
        muted: '#3F554C', // on paper 8.03:1
        primary: {
          DEFAULT: '#0B5C4B', // white on primary 7.93:1, primary on paper 7.93:1
          hover: '#084A3D', // white on hover 10.21:1
          soft: '#E6F2ED', // primary on soft 6.91:1, ink on soft 14.51:1
        },
        danger: {
          DEFAULT: '#B42318', // white on danger 6.57:1, danger on paper 6.57:1
          hover: '#912018', // white on hover 8.66:1
          soft: '#FEF3F2', // danger on soft 6.05:1
        },
        warning: {
          DEFAULT: '#B54708', // on paper 5.43:1
          soft: '#FFFAEB', // warning on soft 5.20:1
        },
        medium: {
          DEFAULT: '#7A5C00', // on paper 6.25:1
          soft: '#FFF8E1', // medium on soft 5.89:1
        },
        success: {
          DEFAULT: '#067647', // on paper 5.69:1
          soft: '#ECFDF3', // success on soft 5.40:1
        },
        line: '#D8E2DC', // decorative dividers only, never essential boundaries
        'line-strong': '#5B6B64', // input boundaries, 5.63:1 on paper
      },
      fontFamily: {
        sans: [
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
} satisfies Config;
