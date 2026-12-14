import fs from 'node:fs'
import path from 'node:path'
import type { DefaultTheme } from 'vitepress'

/** Menu data, defined in menu.ts. */
export interface Menu {
  /** Labels of release folders, keyed by path from the docs root (default: the folder name). */
  labels?: Record<string, string>
  /** Nav items placed after the release sections. */
  nav: DefaultTheme.NavItem[]
}

/** Folders of the docs repo that are not release sections. */
const ignored = new Set(['node_modules', 'public', 'src'])

/** Compare version-like names (`3.20`, `3.20.1.md`, `4.X`) newest first. */
function byVersionDesc(a: string, b: string): number {
  const parts = (s: string) => s.replace(/\.md$/, '').replace(/\/$/, '').split('.')
  const [pa, pb] = [parts(a), parts(b)]
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const [x, y] = [pa[i] ?? '', pb[i] ?? '']
    const [nx, ny] = [Number(x), Number(y)]
    const diff = Number.isNaN(nx) || Number.isNaN(ny) ? y.localeCompare(x) : ny - nx
    if (diff) return diff
  }
  return 0
}

/** Turn a source path like `4.X/README.md` into a route like `/4.X/`. */
export function toLink(rel: string): string {
  return '/' + rel.replace(/(^|\/)README\.md$/, '$1').replace(/\.md$/, '')
}

function titleOf(file: string): string {
  const text = fs.readFileSync(file, 'utf8')
  const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  const fmTitle = fm?.[1].match(/^title:\s*['"]?(.+?)['"]?\s*$/m)?.[1]
  if (fmTitle) return fmTitle
  const h1 = text.match(/^#\s+(.+)$/m)?.[1]
  return h1?.trim() ?? path.basename(file, '.md')
}

/**
 * Build the theme's `nav` and `sidebar` from the docs on disk.
 *
 * Every top-level folder is a release section (`5.X/`), shown newest first. A section's sidebar
 * lists its `README.md`, then one group per version folder (`5.0/`) with its release pages
 * (`5.0.0.md`), newest first. Only the newest group starts expanded.
 */
export function buildNavigation(
  root: string,
  menu: Menu,
): {
  nav: DefaultTheme.NavItem[]
  sidebar: DefaultTheme.SidebarMulti
} {
  const label = (rel: string) => menu.labels?.[rel] ?? path.basename(rel)

  /** Entries of a folder (`x.md` / `x/`): README.md first, the rest newest first. */
  function entries(dir: string): string[] {
    return fs
      .readdirSync(path.join(root, dir), { withFileTypes: true })
      .filter((d) => !d.name.startsWith('.') && !ignored.has(d.name))
      .flatMap((d) => (d.isDirectory() ? [d.name + '/'] : d.name.endsWith('.md') ? [d.name] : []))
      .sort((a, b) => (a === 'README.md' ? -1 : b === 'README.md' ? 1 : byVersionDesc(a, b)))
  }

  function items(dir: string): DefaultTheme.SidebarItem[] {
    let groups = 0
    return entries(dir).map((entry) => {
      const rel = `${dir}/${entry}`
      if (entry.endsWith('/')) {
        const sub = rel.slice(0, -1)
        return { text: label(sub), collapsed: groups++ > 0, items: items(sub) }
      }
      return { text: entry === 'README.md' ? titleOf(path.join(root, rel)) : entry.slice(0, -3), link: toLink(rel) }
    })
  }

  const sections = entries('')
    .filter((e) => e.endsWith('/'))
    .map((e) => e.slice(0, -1))

  const sidebar: DefaultTheme.SidebarMulti = Object.fromEntries(
    sections.map((section) => {
      const list = items(section)
      const pages = list.filter((item) => item.link)
      const groups = list.filter((item) => !item.link)
      return [`/${section}/`, [{ text: label(section), items: pages }, ...groups]]
    }),
  )

  const nav: DefaultTheme.NavItem[] = [
    ...sections.map((section) => ({
      text: label(section),
      link: `/${section}/`,
      activeMatch: `^/${section.replace(/\./g, '\\.')}/`,
    })),
    ...menu.nav,
  ]

  return { nav, sidebar }
}
