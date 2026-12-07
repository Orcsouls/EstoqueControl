import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { simuladorTintometrico } from './simulador-tintometrico/api'

export default defineConfig({
  plugins: [react(), tailwindcss(), simuladorTintometrico()],
})
