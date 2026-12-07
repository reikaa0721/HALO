import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'webgl', test: /node_modules\/three/ }],
        },
      },
    },
  },
})
