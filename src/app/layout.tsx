import React from 'react'
import './globals.css'

const title = 'The Mack Chocolate Shop'
const description =
  'Chocolate gift boxes and hampers from The Mack in Matara. Pick a ready-made box or pack your own, and order on WhatsApp.'

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Store',
  name: 'The Mack Chocolate Shop',
  alternateName: 'The Mack',
  description,
  telephone: '+94712463619',
  email: 'themackchocolate22@gmail.com',
  address: {
    '@type': 'PostalAddress',
    streetAddress: '4D, Akuressa Road, Nupe',
    addressLocality: 'Matara',
    addressCountry: 'LK',
  },
}

export const head = {
  title,
  meta: [
    { name: 'description', content: description },
    {
      name: 'keywords',
      content:
        'The Mack, chocolate shop Matara, chocolate gift box Sri Lanka, gift hampers Matara, custom gift box, birthday gifts, Christmas gifts, KitKat, Dairy Milk, Toblerone, Nutella',
    },
    { name: 'theme-color', content: '#c40f17' },

    { property: 'og:type', content: 'website' },
    { property: 'og:site_name', content: 'The Mack' },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:image', content: '/og-image.png' },
    { property: 'og:image:width', content: '1200' },
    { property: 'og:image:height', content: '630' },

    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: '/og-image.png' },
  ],
  link: [
    { rel: 'manifest', href: '/site.webmanifest' },
    { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
    { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
  ],
  script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(jsonLd) }],
}

export default function RootLayout({
  children,
  modal,
}: {
  children: React.ReactNode
  modal?: React.ReactNode
}) {
  return (
    <React.Fragment>
      {children}
      {modal}
    </React.Fragment>
  )
}