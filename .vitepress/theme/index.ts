import { h } from 'vue'
import { withBase } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      'aside-ads-before': () =>
        h(
          'a',
          {
            class: 'cloud-promo',
            href: 'https://cloud.chevereto.com',
            target: '_blank',
            rel: 'noopener noreferrer',
          },
          [
            h('img', { src: withBase('/products/cloud/social-preview.png'), alt: 'Chevereto Cloud' }),
            h('span', { class: 'cloud-promo__text' }, 'Deploy your Chevereto application in seconds'),
          ],
        ),
    }),
} satisfies Theme
