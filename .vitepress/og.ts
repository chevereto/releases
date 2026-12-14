/**
 * Build-time Open Graph images: one 1200×630 PNG per page, written to
 * `<outDir>/og/<page>.png` and referenced from `og:image` / `twitter:image`.
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'
import { SITE_TITLE, SITE_URL } from './site'

const require = createRequire(import.meta.url)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export const OG_WIDTH = 1200
export const OG_HEIGHT = 630

export interface OgPage {
  /** Clean URL path without leading slash, e.g. `guides/docker/` or `api/4/upload`. */
  path: string
  title: string
  description?: string
}

/** `guides/docker/` → `og/guides/docker/index.png`, `api/4/upload` → `og/api/4/upload.png`. */
export const ogImagePath = (pagePath: string) =>
  `og/${pagePath === '' || pagePath.endsWith('/') ? `${pagePath}index` : pagePath}.png`

const font = (weight: number) =>
  fs.readFileSync(require.resolve(`@fontsource/inter/files/inter-latin-${weight}-normal.woff`))

const logo = `data:image/svg+xml;base64,${fs.readFileSync(path.join(root, 'public/logo.svg')).toString('base64')}`

const acronyms: Record<string, string> = { api: 'API', cpanel: 'cPanel' }
const humanize = (segment: string) =>
  acronyms[segment] ?? (/^\d+$/.test(segment) ? `V${segment}` : segment.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase()))

/** Section breadcrumb from the first two folders, e.g. `Guides / Docker`. */
const sectionOf = (pagePath: string) =>
  pagePath.split('/').slice(0, -1).slice(0, 2).map(humanize).join('  /  ')

const el = (type: string, style: Record<string, any>, children?: any) => ({
  type,
  props: { style, children },
})

function card({ path: pagePath, title, description }: OgPage) {
  const section = sectionOf(pagePath)
  const titleSize = title.length > 60 ? 60 : title.length > 32 ? 72 : 88

  return el(
    'div',
    {
      width: OG_WIDTH,
      height: OG_HEIGHT,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      position: 'relative',
      padding: '64px 72px 72px',
      fontFamily: 'Inter',
      color: '#fff',
      backgroundColor: '#0a1222',
      backgroundImage:
        'radial-gradient(circle at 92% 0%, rgba(35, 168, 224, 0.55), rgba(35, 168, 224, 0) 55%), radial-gradient(circle at 0% 100%, rgba(0, 110, 219, 0.5), rgba(0, 110, 219, 0) 50%)',
    },
    [
      // Header: logo + site name
      el('div', { display: 'flex', alignItems: 'center', gap: 24 }, [
        { type: 'img', props: { src: logo, width: 72, height: 72, style: { borderRadius: 18 } } },
        el('div', { fontSize: 34, fontWeight: 600, letterSpacing: -0.5 }, SITE_TITLE),
      ]),

      // Body: section, title, description
      el('div', { display: 'flex', flexDirection: 'column', gap: 20, width: OG_WIDTH - 144 }, [
        section
          ? el(
              'div',
              {
                fontSize: 28,
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: 2,
                color: '#4d9bff',
              },
              section,
            )
          : null,
        el(
          'div',
          {
            display: 'block',
            fontSize: titleSize,
            fontWeight: 800,
            lineHeight: 1.1,
            letterSpacing: -2,
            lineClamp: 3,
          },
          title,
        ),
        description
          ? el(
              'div',
              { display: 'block', fontSize: 30, lineHeight: 1.4, color: '#a9b8d0', lineClamp: 2 },
              description,
            )
          : null,
      ].filter(Boolean)),

      // Footer: domain + brand gradient bar
      el('div', { display: 'flex', fontSize: 26, color: '#7d8da8' }, new URL(SITE_URL).host),
      el('div', {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 12,
        backgroundImage: 'linear-gradient(to right, #00e97e, #2a97ff, #3b82f6)',
      }),
    ],
  )
}

export async function renderOgImage(page: OgPage): Promise<Buffer> {
  const svg = await satori(card(page) as any, {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts: [
      { name: 'Inter', data: font(400), weight: 400, style: 'normal' },
      { name: 'Inter', data: font(600), weight: 600, style: 'normal' },
      { name: 'Inter', data: font(800), weight: 800, style: 'normal' },
    ],
  })
  return new Resvg(svg, { fitTo: { mode: 'width', value: OG_WIDTH } }).render().asPng()
}

export async function writeOgImages(pages: Iterable<OgPage>, outDir: string) {
  for (const page of pages) {
    const file = path.join(outDir, ogImagePath(page.path))
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, await renderOgImage(page))
  }
}
