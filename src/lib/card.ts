// The site's card and icons: the images a link preview, a browser tab and a phone's home
// screen show. make images renders them (scripts/images.ts) from the tokens, the fonts and
// the home page's opening; they are committed, so building never needs a browser.

/** The link-preview card, at the size link previews ask for. */
export const CARD = { path: "/card.png", width: 1200, height: 630 }

/** The icons: a tab's, a large one for search results, and a phone's home-screen icon. */
export const ICONS = {
  favicon: { path: "/favicon.ico", size: 32 },
  icon: { path: "/icon.png", size: 192 },
  touch: { path: "/apple-touch-icon.png", size: 180 },
}
