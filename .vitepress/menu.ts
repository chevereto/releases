import type { Menu } from './navigation'

/**
 * Site menu. The release sections (`5.X/`, `4.X/`, …) and their sidebars are read from the
 * docs repo and sorted by version, newest first: see navigation.ts.
 */
export default {
  /** Nav items placed after the release sections. */
  nav: [
    {
      text: 'Resources',
      items: [
        {
          text: 'Manuals',
          items: [
            { text: 'Docs', link: 'https://v5-docs.chevereto.com/' },
            { text: 'Admin manual', link: 'https://v5-admin.chevereto.com/' },
            { text: 'User manual', link: 'https://v5-user.chevereto.com/' },
          ],
        },
        {
          text: 'Chevereto',
          items: [
            { text: 'Website', link: 'https://chevereto.com' },
            { text: 'Community', link: 'https://chevereto.com/community/' },
            { text: 'Links', link: 'https://v5-docs.chevereto.com/introduction/get-started/links' },
          ],
        },
      ],
    },
  ],
} satisfies Menu
