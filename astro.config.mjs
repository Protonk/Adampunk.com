import { defineConfig } from 'astro/config'
import sitemap from '@astrojs/sitemap'
import { globSync } from 'glob'

const site = 'https://adampunk.com'
const assetPages = globSync('public/{documents,presentations}/*.pdf', {
  // Keep the original address for the citation in It hath no bottom.
  ignore: 'public/documents/eulers-identity-five-questions.pdf',
}).map(
  (p) => `${site}/${p.replace(/^public\//, '')}`,
)

export default defineConfig({
  site,
  integrations: [sitemap({ customPages: assetPages })],
})
