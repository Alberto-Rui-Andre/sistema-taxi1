module.exports = {
  content: ["./public/**/*.{html,js}", "./public/*.{html,js}"],
  theme: {
    extend: {
      colors: {
        'taxi': '#FDB813',
        'taxi-dark': '#e5a612',
      },
      animation: {
        'bounce-slow': 'bounce 2s infinite',
        'pulse-slow': 'pulse 3s infinite',
        'slide-up': 'slideUp 0.5s ease-out',
      },
      keyframes: {
        slideUp: {
          '0%': { transform: 'translateY(100%)', opacity: 0 },
          '100%': { transform: 'translateY(0)', opacity: 1 },
        }
      }
    },
  },
  plugins: [],
}