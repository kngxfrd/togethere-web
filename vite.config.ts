import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Amplify sets these two for the build and for `local run`. Both are safe in a
// browser: row level security decides what each user can reach.
export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ''),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''),
  },
})
