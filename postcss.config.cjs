module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
    'postcss-preset-env': {
      stage: 1,
      features: {
        'custom-properties': true,
        'custom-media-queries': true,
        'media-query-ranges': true,
        'custom-selectors': true,
        'nesting-rules': true,
        'color-functional-notation': true,
        'cascade-layers': true,
        'logical-properties-and-values': true,
        'has-pseudo-class': true,
        'focus-visible-pseudo-class': true,
        'focus-within-pseudo-class': true,
        'is-pseudo-class': true,
      },
    },
  },
}
