/**
 * The design tokens: the one place a color, size or measure is set.
 *
 * docs/design.md says what each token is for, and its tables must match this file. The
 * generator in tokens-css.ts turns the tokens into CSS custom properties, and components
 * use those properties only. `make tokens:check` fails on a color written anywhere else, on
 * a token nothing uses, and on a design table that disagrees with this file. `make
 * contrast:check` measures the pairs declared in `contrast` below.
 *
 * Lengths are in px, as the design notes give them. The generated CSS uses rem, so text and
 * layout scale with the reader's font size; hairlines (2px or less) stay in px.
 */

type Themed = { light: string; dark: string }
type Responsive = { wide: string; phone?: string }

/** Colors, each with a value for the light theme and one for the dark. */
export const color = {
  paper: { light: "#F7EEDC", dark: "#202020" },
  paper2: { light: "#EFE4CD", dark: "#2A2826" },
  rule: { light: "#E2D5BD", dark: "#3A3631" },
  margin: { light: "#CF5A2C", dark: "#9E4A28" },
  ink: { light: "#1C1A17", dark: "#F3EAD3" },
  ink2: { light: "#5A534C", dark: "#ADA597" },
  accent: { light: "#A63C14", dark: "#F08B5E" },
  green: { light: "#446902", dark: "#8DBB5A" },
  blue: { light: "#3F5A7E", dark: "#8EA8CC" },
  "code-bg": { light: "#EFE4CD", dark: "#1A1918" },
  "code-text": { light: "#1C1A17", dark: "#F7EEDC" },
  "code-comment": { light: "#446902", dark: "#76A041" },
  "code-type": { light: "#3F5A7E", dark: "#7895BC" },
  "code-string": { light: "#A7354A", dark: "#E66E72" },
  "code-number": { light: "#844B73", dark: "#BD80AA" },
} as const satisfies Record<string, Themed>

type ColorName = keyof typeof color

/**
 * Where each color is drawn, for `make contrast:check`. Every color in `text` must reach
 * 4.5:1, and every color in `marks` 3:1, against each surface listed with it, in both
 * themes. Colors in neither list are decoration (the hairlines, the margin line) and are
 * exempt. A component that draws a color on a new surface adds the pair here first.
 */
export const contrast: {
  text: { colors: ColorName[]; on: ColorName[] }[]
  marks: { colors: ColorName[]; on: ColorName[] }[]
} = {
  text: [
    { colors: ["ink", "ink2", "accent", "green", "blue"], on: ["paper", "paper2"] },
    {
      colors: ["code-text", "code-comment", "code-type", "code-string", "code-number"],
      on: ["code-bg"],
    },
  ],
  marks: [],
}

export const font = {
  serif: '"EB Garamond", serif',
  mono: '"Red Hat Mono", monospace',
} as const

export const weight = {
  regular: "400",
  medium: "500",
  bold: "600",
} as const

/** The type scale, smallest to largest. */
export const text = {
  meta: "12.5px",
  aside: "16px",
  label: "17px",
  summary: "19.5px",
  body: "21px",
  lede: "23px",
  heading: "25px",
  number: "34px",
  name: "36px",
  title: "48px",
  "number-page": "60px",
} as const

export const leading = {
  tight: "1",
  title: "1.08",
  heading: "1.25",
  lede: "1.45",
  summary: "1.5",
  body: "1.66",
} as const

export const tracking = {
  label: "0.07em",
  title: "-0.012em",
} as const

/** The longest line each kind of text may run to. */
export const measure = {
  title: "15em",
  lede: "30em",
  body: "33em",
} as const

export const space = {
  "1": "4px",
  "2": "8px",
  "3": "12px",
  "4": "16px",
  "5": "24px",
  "6": "32px",
  "7": "48px",
} as const

/** The ruled margin, with the values that change at phone width. */
export const layout = {
  page: { wide: "1180px" },
  "page-pad": { wide: "32px", phone: "20px" },
  margin: { wide: "150px", phone: "100%" },
  "margin-align": { wide: "right", phone: "left" },
  gutter: { wide: "24px" },
  line: { wide: "1px", phone: "0" },
  "main-min": { wide: "480px" },
  "main-pad": { wide: "36px", phone: "0" },
  "aside-min": { wide: "200px", phone: "100%" },
  hairline: { wide: "1px" },
} as const satisfies Record<string, Responsive>

/** At or below this width, the layout's phone values apply. */
export const phoneWidth = "720px"

const total = (...lengths: string[]) =>
  `${lengths.map(length => Number.parseFloat(length)).reduce((sum, length) => sum + length, 0)}px`

/** The width a row needs for its margin and main column side by side. */
export const twoColumnsWidth = total(layout.margin.wide, layout["main-min"].wide)

/**
 * The width a row needs for its three columns side by side. A row between the two widths,
 * on a screen wider than a phone, puts its aside under the main column (base.css).
 */
export const threeColumnsWidth = total(twoColumnsWidth, layout["aside-min"].wide)

/** The room a classic scrollbar takes from a window's width, at its widest: Windows' 17px. */
const scrollbarWidth = "17px"

/**
 * The least the phone width may be: a row's margin and main column side by side, the page's
 * padding at both sides, and a classic scrollbar. A screen wider than a phone then always has
 * room for the two columns, so the main column never drops under the margin. make
 * tokens:check holds phoneWidth to it.
 */
export const phoneWidthAtLeast = total(
  layout["page-pad"].wide,
  twoColumnsWidth,
  layout["page-pad"].wide,
  scrollbarWidth,
)

export const control = {
  min: "44px",
  radius: "2px",
} as const

/** Color eases between states; a reduced-motion setting turns it off. */
export const motion = {
  ease: "0.25s ease",
} as const
