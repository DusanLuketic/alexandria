import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

const darkBackground = '#15191e'

export default defineConfig({
  headLinkOptions: {
    preset: '2023',
  },
  preset: {
    ...minimal2023Preset,
    maskable: {
      ...minimal2023Preset.maskable,
      resizeOptions: { background: darkBackground },
    },
    apple: {
      ...minimal2023Preset.apple,
      resizeOptions: { background: darkBackground },
    },
  },
  images: ['public/logo.svg'],
})
