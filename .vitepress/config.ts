import { writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitepress'
import menu from './menu'
import { buildNavigation } from './navigation'
import { OG_HEIGHT, OG_WIDTH, ogImagePath, writeOgImages, type OgPage } from './og'
import { GA_ID, GH_REPO, SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from './site'

const root = resolve(fileURLToPath(import.meta.url), '../..')

// Pages seen by transformHead during the build; their social cards are rendered in buildEnd.
const ogPages = new Map<string, OgPage>()

const { nav, sidebar } = buildNavigation(root, menu)

export default defineConfig({
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  lang: 'en-US',

  vite: {
    // JPEG XL images in the release notes (unknown to Vite 5).
    assetsInclude: ['**/*.jxl'],
  },

  // Serve and link pages without the `.html` suffix (GitHub Pages resolves `/foo` to `foo.html`).
  cleanUrls: true,

  // Emit /sitemap.xml on build.
  sitemap: { hostname: SITE_URL },

  // Canonical URL plus Open Graph / Twitter card tags for every page.
  transformHead: ({ pageData }) => {
    const path = pageData.relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')
    const url = `${SITE_URL}/${path}`
    if (pageData.isNotFound) return [['link', { rel: 'canonical', href: url }]]
    const hero = pageData.frontmatter.hero
    const strip = (html?: string) => html?.replace(/<[^>]+>/g, '').trim()
    // The home page has no H1: use its hero text instead.
    const title = (hero && strip(hero.text)) || pageData.title || SITE_TITLE
    const description = pageData.description || (hero && strip(hero.tagline)) || ''
    const image = `${SITE_URL}/${ogImagePath(path)}`
    const fullTitle = path === '' ? SITE_TITLE : `${title} | ${SITE_TITLE}`

    ogPages.set(path, { path, title, description })

    return [
      ['link', { rel: 'canonical', href: url }],
      ['meta', { property: 'og:type', content: 'website' }],
      ['meta', { property: 'og:site_name', content: SITE_TITLE }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:title', content: fullTitle }],
      ['meta', { property: 'og:description', content: description || SITE_DESCRIPTION }],
      ['meta', { property: 'og:image', content: image }],
      ['meta', { property: 'og:image:width', content: String(OG_WIDTH) }],
      ['meta', { property: 'og:image:height', content: String(OG_HEIGHT) }],
      ['meta', { property: 'og:image:alt', content: fullTitle }],
      ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
      ['meta', { name: 'twitter:site', content: '@chevereto' }],
      ['meta', { name: 'twitter:title', content: fullTitle }],
      ['meta', { name: 'twitter:description', content: description || SITE_DESCRIPTION }],
      ['meta', { name: 'twitter:image', content: image }],
    ]
  },

  buildEnd: async ({ outDir }) => {
    await writeFile(
      join(outDir, 'robots.txt'),
      `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
    )
    await writeOgImages(ogPages.values(), outDir)
  },

  // Content lives at the repo root; keep repo-only files out of the site.
  srcExclude: ['**/node_modules/**'],
  // README.md files act as folder index pages (root README.md is the home page).
  rewrites: (id) => id.replace(/(^|\/)README\.md$/, '$1index.md'),

  markdown: {
    config: (md) => {
      // No :shortcode: emoji in release notes.
      md.disable('emoji')
      // Keep links like `../4.X/README.md` working after the rewrite above.
      md.core.ruler.push('readme-links', (state) => {
        const fix = (tokens: any[]) => {
          for (const t of tokens) {
            if (t.type === 'link_open') {
              const href = t.attrGet('href')
              if (href && !/^[a-z]+:/i.test(href)) {
                t.attrSet('href', href.replace(/(^|\/)README\.md(?=#|$)/, '$1index.md'))
              }
            }
            if (t.children) fix(t.children)
          }
        }
        fix(state.tokens)
      })
      // A paragraph holding only images (e.g. a light/dark pair) becomes a <figure>,
      // captioned with the first image's title: ![alt](src "Caption").
      md.core.ruler.push('image-figures', (state) => {
        const tokens = state.tokens
        for (let i = 0; i < tokens.length - 2; i++) {
          const [open, inline, close] = [tokens[i], tokens[i + 1], tokens[i + 2]]
          if (open.type !== 'paragraph_open' || open.hidden) continue
          if (inline.type !== 'inline' || close.type !== 'paragraph_close') continue
          const children = inline.children ?? []
          const images = children.filter((t) => t.type === 'image')
          const onlyImages = children.every(
            (t) => t.type === 'image' || t.type === 'softbreak' || (t.type === 'text' && !t.content.trim()),
          )
          const title = images[0]?.attrGet('title')
          if (!images.length || !onlyImages || !title) continue
          open.tag = close.tag = 'figure'
          const caption = new state.Token('html_block', '', 0)
          caption.content = `<figcaption>${md.utils.escapeHtml(title)}</figcaption>\n`
          tokens.splice(i + 2, 0, caption)
          i += 3
        }
      })
    },
  },

  lastUpdated: true,

  head: [
    ['link', { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' }],
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    ['link', { rel: 'apple-touch-icon', href: '/logo.png' }],
    ['link', { rel: 'manifest', href: '/manifest.json' }],
    ['meta', { name: 'theme-color', content: '#006edb' }],
    ['meta', { name: 'msapplication-TileColor', content: '#000000' }],
    // GitHub Pages can't issue server redirects: rewrite legacy `*.html` URLs before the app boots.
    [
      'script',
      {},
      "(function(){var p=location.pathname,c=p.replace(/\\/index\\.html$/,'/').replace(/\\.html$/,'');if(c!==p)history.replaceState(null,'',c+location.search+location.hash)})()",
    ],
    ['script', { async: '', src: `https://www.googletagmanager.com/gtag/js?id=${GA_ID}` }],
    [
      'script',
      {},
      `window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', '${GA_ID}');`,
    ],
  ],

  themeConfig: {
    logo: '/logo.svg',

    nav,

    sidebar,

    outline: { level: [2, 3] },

    editLink: {
      pattern: `https://github.com/${GH_REPO}/edit/main/:path`,
      text: 'Edit this page on GitHub',
    },

    // Local search works out of the box. To switch back to Algolia DocSearch,
    // replace this block with:
    // search: { provider: 'algolia', options: { appId: 'DA09ED37YY', apiKey: '…', indexName: 'chevereto-releases' } },
    search: { provider: 'local' },

    socialLinks: [{ icon: 'github', link: 'https://github.com/chevereto/chevereto' }],

    footer: {
      message: 'Chevereto release archive',
      copyright: 'Chevereto media sharing platform',
    },
  },
})
