# Design notes

The rules behind the site's look, and why. The values live in `src/styles/tokens.ts`; this
file says what they are for and what must stay true when they change. Its token tables must
match the tokens file, and `make tokens:check` compares them. If a change breaks a rule
here, change the rule here first, deliberately.

- [Intent](#intent)
- [Lineage and credit](#lineage-and-credit)
- [Type](#type)
- [Color](#color)
- [Layout: the ruled margin](#layout-the-ruled-margin)
- [Entries: numbers, confidence, cross-references](#entries-numbers-confidence-cross-references)
- [The home page](#the-home-page)
- [Notes](#notes)
- [Figures](#figures)
- [Register](#register)
- [Not in this design](#not-in-this-design)

## Intent

An engineer's working notebook, set like a well-made book. Hierarchy comes from type and a
ruled margin rather than boxes and color. The margin carries what a reader scans for (labels,
numbers, dates, confidence); the main column carries what they read; asides sit to the
right. It should look good, read easily, and say more than a résumé can, without being
flashy.

## Lineage and credit

The site's form owes a debt to _A Pattern Language_ (Christopher Alexander, Sara Ishikawa,
Murray Silverstein, with Max Jacobson, Ingrid Fiksdahl-King and Shlomo Angel; Oxford
University Press, 1977). The debt is credited wherever the form appears: the colophon on
every page, the Writing index, and the note "Why this site is numbered". The colophon also says
that the site is written and built with AI tools; it names none, so it stays true whichever are
used.

**Borrowed, and made the site's own:**

- Numbered entries that refer to one another. The book orders its numbers by scale; this site
  numbers in writing order.
- Honesty about confidence. The book uses asterisks; this site uses words in the margin.
- A problem-to-solution shape, for notes that state a rule. The book sets it in bold
  paragraphs; this site uses margin labels.
- Cream paper, black serif type and a red-orange accent: common book vocabulary, not the
  book's alone.

**Never used, because they are the book's own:** its cover, its emblem, its typography, a
frame around the page, diamond dividers, star marks after titles, red dots between words, a
three-word dotted tagline under the name, an opening "…" context line, and any of its text.

## Type

- **EB Garamond** for everything a reader reads: the name, headings, body, navigation, and
  labels. Essays are always set in a serif.
- **Red Hat Mono** for metadata and code: dates, versions, the domain under the name, tags,
  figure data.
- Both are self-hosted. Nothing loads from a font service or falls back to the machine's
  fonts.
- Each face is subset to what the design uses: Latin through Latin Extended-A, general
  punctuation and the four arrows; small caps, the four figure styles and case-sensitive
  forms; and the face's full weight range, so bold is never faked. EB Garamond has an italic;
  Red Hat Mono doesn't need one. A character or feature outside the subset changes
  `scripts/fonts.sh` first, then `make fonts`.
- Labels (margin labels, the confidence words) are small caps with slight tracking. Titles
  and cross-references are normal case.
- Punctuation is typographic everywhere a reader reads it: curly apostrophes and quotation
  marks, en and em dashes, and the ellipsis. Copy is written with plain `'`, `"`, `--`,
  `---` and `...`, and the build sets the marks. The Markdown processor sets them in the
  text; `src/lib/typography.ts` sets them, by the same rules, in front matter, current work
  and the résumé export as pages print them. Code, addresses and the files themselves keep
  what was written.

The type tokens. Sizes are given in px; the CSS sets them in rem, so they follow the
reader's font size.

| Token              | Value                       | Use                                                             |
| ------------------ | --------------------------- | --------------------------------------------------------------- |
| `font-serif`       | `"EB Garamond", serif`      | Everything a reader reads                                       |
| `font-mono`        | `"Red Hat Mono", monospace` | Metadata and code                                               |
| `weight-regular`   | `400`                       | Body text                                                       |
| `weight-medium`    | `500`                       | The name, titles and headings                                   |
| `weight-bold`      | `600`                       | Strong emphasis                                                 |
| `text-meta`        | `12.5px`                    | Metadata in Red Hat Mono: dates, versions, the domain, tags     |
| `text-aside`       | `16px`                      | Asides, captions, the theme switch                              |
| `text-label`       | `17px`                      | Margin labels, confidence words, cross-references, the colophon |
| `text-summary`     | `19.5px`                    | Entry summaries, navigation                                     |
| `text-body`        | `21px`                      | Essay body                                                      |
| `text-lede`        | `23px`                      | The italic summary under a title                                |
| `text-heading`     | `25px`                      | Section headings, entry titles                                  |
| `text-number`      | `34px`                      | Entry numbers in lists                                          |
| `text-name`        | `36px`                      | The name in the header                                          |
| `text-title`       | `48px`                      | Note titles and the home opening                                |
| `text-number-page` | `60px`                      | The number on an entry's own page                               |
| `leading-tight`    | `1`                         | The name, entry numbers                                         |
| `leading-title`    | `1.08`                      | Titles                                                          |
| `leading-heading`  | `1.25`                      | Section headings, entry titles                                  |
| `leading-lede`     | `1.45`                      | The italic summary                                              |
| `leading-summary`  | `1.5`                       | Entry summaries, asides                                         |
| `leading-body`     | `1.66`                      | Body text                                                       |
| `tracking-label`   | `0.07em`                    | Small caps                                                      |
| `tracking-title`   | `-0.012em`                  | The name and titles                                             |
| `measure-title`    | `15em`                      | The longest a title line runs                                   |
| `measure-lede`     | `30em`                      | The longest an italic summary line runs                         |
| `measure-body`     | `33em`                      | The longest a body line runs                                    |

The scale consolidates the approved mockups' sizes. The home opening (50px) and note titles
(48px) share `text-title`; navigation (19px) and entry summaries (19.5px) share
`text-summary`; metadata (12.5–13px) is 12.5px; and confidence words take the label size
wherever they appear.

## Color

The paper and ink come from Critical Rhino's palette (White `#F7EEDC`, Black `#202020`), so
the site and Matt's theme are related without one copying the other. A yellower "book" cream
was tried and rejected as too close to the book's cover. In the CSS, each color is
`--color-` followed by its token's name.

| Token    | Light     | Dark      | Use                                      |
| -------- | --------- | --------- | ---------------------------------------- |
| `paper`  | `#F7EEDC` | `#202020` | Page ground                              |
| `paper2` | `#EFE4CD` | `#2A2826` | Inline code, highlighted rows            |
| `rule`   | `#E2D5BD` | `#3A3631` | Hairlines between rows (decoration)      |
| `margin` | `#CF5A2C` | `#9E4A28` | The ruled margin line (decoration)       |
| `ink`    | `#1C1A17` | `#F3EAD3` | Text                                     |
| `ink2`   | `#5A534C` | `#ADA597` | Secondary text, cross-references, asides |
| `accent` | `#A63C14` | `#F08B5E` | Numbers, margin labels                   |
| `green`  | `#446902` | `#8DBB5A` | _settled_; active                        |
| `blue`   | `#3F5A7E` | `#8EA8CC` | Links; _holding_; on hold; aside labels  |

**Contrast, measured** (WCAG 2 formula). Every text token passes 4.5:1 on both surfaces it can
land on, in both themes. The tokens file declares which colors land on which surfaces, and
`make contrast:check` measures every pair: it fails a pair below its minimum, and fails
these tables if a ratio here, rounded to two places, differs from the measurement.

| On              | `ink` | `ink2` | `accent` | `green` | `blue` |
| --------------- | ----- | ------ | -------- | ------- | ------ |
| `paper`, light  | 15.06 | 6.56   | 5.56     | 5.58    | 6.12   |
| `paper2`, light | 13.77 | 6.00   | 5.08     | 5.10    | 5.60   |
| `paper`, dark   | 13.59 | 6.68   | 6.64     | 7.28    | 6.69   |
| `paper2`, dark  | 12.25 | 6.02   | 5.99     | 6.57    | 6.03   |

**Code** uses Critical Rhino's readable tones, on a ground of its own:

| Token          | Light     | Dark      | Use         |
| -------------- | --------- | --------- | ----------- |
| `code-bg`      | `#EFE4CD` | `#1A1918` | Code blocks |
| `code-text`    | `#1C1A17` | `#F7EEDC` | Code        |
| `code-comment` | `#446902` | `#76A041` | Comments    |
| `code-type`    | `#3F5A7E` | `#7895BC` | Types       |
| `code-string`  | `#A7354A` | `#E66E72` | Strings     |
| `code-number`  | `#844B73` | `#BD80AA` | Numbers     |

Code blocks are highlighted through a theme made of these tokens
(`src/styles/code-theme.ts`): comments, types, strings and numbers take their colors, and
everything else, keywords included, is `code-text`. A line too long for the column wraps at
its edge rather than scrolling, and the rest of it hangs two characters past the line's own
indentation, so a phone shows every line whole.

| On               | `code-text` | `code-comment` | `code-type` | `code-string` | `code-number` |
| ---------------- | ----------- | -------------- | ----------- | ------------- | ------------- |
| `code-bg`, light | 13.77       | 5.10           | 5.60        | 5.12          | 5.15          |
| `code-bg`, dark  | 15.23       | 5.75           | 5.70        | 5.72          | 5.71          |

Minimums are fixed: 4.5:1 for text, 3:1 for marks; decoration (rules, the margin line) is
exempt. When a pair fails, change the color, never the minimum.

## Layout: the ruled margin

- Every row has three columns: a **margin** (150px, right-aligned), the **main column**
  (behind a 1px line in `margin`), and an **aside** (at least 200px).
- The margin holds labels in small caps, entry numbers, confidence words, dates and
  versions. The aside holds short notes, legends, sidenotes, a project's links and
  "connects to" blocks.
- Rows are separated by hairlines in `rule`.
- At phone width the margin moves above the main column, the margin line goes, and asides
  follow the content. A label then sits just above what it labels, and an aside just below
  the text it follows: the space that levels the columns side by side goes.
- `layout-phone` is never less than `layout-two` with `layout-page-pad` at both sides and
  room for a classic scrollbar (17px), so a screen wider than a phone always has room for a
  row's margin and main column side by side.
- A row with room for its margin and main column side by side (`layout-two`) but not its
  aside (`layout-three`), on a screen wider than a phone, puts the aside under the text it
  follows. Its text lines up with the main column's at both edges, the margin line runs on
  beside it as a single line, and the space that levels the columns side by side goes, as at
  phone width. Each row measures its own width, so this happens exactly where its aside would
  otherwise wrap, however long a word in the aside.
- The header holds the name and the navigation, the same on every page: Now, Writing,
  Projects, Work. Now leads to the Current work page and Projects to its section of the home
  page; each appears once it has something to show. The current page's link is in `accent`.
- Every page ends with two rows. The first, labeled _elsewhere_, holds the LinkedIn and
  GitHub profiles in small caps. The colophon closes the page: how the site is made and set,
  how visits are counted, its licenses, its debt to _A Pattern Language_, and the version.
  The profiles are names, not badges, and stay out of the header, which holds only the
  site's own navigation.
- Light and dark themes follow `prefers-color-scheme`; a control in the navigation switches
  them, and the choice is remembered. Choosing the system's own theme again forgets the
  choice. Without JavaScript the control is hidden and the system setting applies.
- A link preview shows the site's card: the name and the address, then the opening and its
  lede at the ruled margin, on paper. The icon is a cream M on a tile of `accent`. Both are
  drawn from the tokens and the fonts (`make images`).
- An address the site doesn't hold gets a page that says so and points to the Writing
  index. It is never indexed, and the counter still counts it, under the address asked for.

The layout tokens. Where a token has a phone value, it applies at or below `layout-phone`.
The site never sets the root font size: a row's widths, `layout-two` and `layout-three`, are
measured in rem, and `layout-phone` in em, and the two agree only while the root's size is
the reader's own.

| Token                 | Wide     | Phone  | Use                                                |
| --------------------- | -------- | ------ | -------------------------------------------------- |
| `layout-page`         | `1180px` |        | The widest the page runs                           |
| `layout-page-pad`     | `32px`   | `20px` | Space at the page's sides                          |
| `layout-margin`       | `150px`  | `100%` | The margin column                                  |
| `layout-margin-align` | `right`  | `left` | How the margin's text aligns                       |
| `layout-gutter`       | `24px`   |        | Space between the margin's text and the ruled line |
| `layout-line`         | `1px`    | `0`    | The ruled margin line                              |
| `layout-main-min`     | `480px`  |        | The main column's starting width                   |
| `layout-main-pad`     | `36px`   | `0`    | Space on either side of the main column's text     |
| `layout-aside-min`    | `200px`  | `100%` | The aside's narrowest width                        |
| `layout-hairline`     | `1px`    |        | Hairlines between rows, and borders                |
| `layout-phone`        | `720px`  |        | At or below this width, the phone values apply     |
| `layout-two`          | `630px`  |        | Width for a row's margin and main, side by side    |
| `layout-three`        | `830px`  |        | Width for a row's three columns, side by side      |

Spacing, controls and motion:

| Token            | Value        | Use                                                                |
| ---------------- | ------------ | ------------------------------------------------------------------ |
| `space-1`        | `4px`        | A title to its summary; inline code's padding                      |
| `space-2`        | `8px`        | A number to its confidence word; a summary to its references       |
| `space-3`        | `12px`       | Between short paragraphs, such as the colophon's                   |
| `space-4`        | `16px`       | Between paragraphs; gaps in the header                             |
| `space-5`        | `24px`       | Padding within a row; space under a title                          |
| `space-6`        | `32px`       | Above a section heading                                            |
| `space-7`        | `48px`       | Around the opening                                                 |
| `control-min`    | `44px`       | The least height of a button or other control                      |
| `control-radius` | `2px`        | A control's corners                                                |
| `motion-ease`    | `0.25s ease` | Color easing between states; a reduced-motion setting turns it off |

## Entries: numbers, confidence, cross-references

- **Numbers** are given in writing order, the order in which entries are finished and
  published (the entries at launch, in the order their work began), and are never reused or
  changed once published. A withdrawn entry keeps its number and gets a short "withdrawn"
  page. Groups (notes, projects, lab) never own a range of numbers; the page groups them.
- **Addresses** use readable names (`/notes/measure-a-color-where-its-drawn/`) and never
  change once published; if one must, the old address forwards. Every entry also has a
  short form (`/2/`) that forwards to the readable one.
- **Confidence** is one of three words, shown in the margin under the number and atop each
  note as "Confidence: _settled_." with one sentence of reason:
  - _settled_ (green): tested, stated without reservation
  - _holding_ (blue): supported so far, still under test
  - _open_ (`ink2`): a working position, not yet resolved

  Notes and lab entries carry confidence. Projects do not.

- **Cross-references** read "Critical Rhino (1)": the title in normal case, the number in
  parentheses, linked to the entry's address. In lists they follow an arrow; on an entry's
  own page they sit in the aside under "connects to". A lab entry has no page, so a
  cross-reference to it lands on its row in the Writing index, which is highlighted on
  arrival.
- **The Writing index** lists every entry in writing order, with its number and confidence
  in the margin. Without JavaScript it is a complete list, and the controls stay hidden.
  With it, the list filters by kind, and selecting a number highlights its row and every
  row it connects to, in either direction, on `paper2`; each highlighted row's aside names
  its state. A highlighted row gets no colored edge (see "Not in this design").

## The home page

- The opening comes first: its title, the italic lede and its paragraphs, with the LinkedIn
  and GitHub profiles under them in small caps. `space-7` sets it apart.
- Then, in summary: Selected work, the entries the opening's front matter chooses, in its order; what is active in current work; and the notes, projects and lab entries, selected ones included,
  each a group whose heading is set `space-6` below the hairline, its label in the margin.
  The most recent roles close the page, each as title and organization only, with a link
  to the Experience page. A group with nothing in it is left out.
- Current work marks each line with its state in Red Hat Mono, in a hairline box of the
  state's color: _active_ in `green`, _on hold_ in `blue`, _released_ in `ink2`. The month
  it was last brought up to date sits in the margin. Its own page, `/now/`, shows every
  line in the order written.
- The confidence words are explained once, in the aside beside the first group that shows
  them.

## Notes

- A note opens with its number and confidence in the margin, a title, an italic summary,
  and the confidence line.
- Notes that state a rule may use the margin labels _problem_ and _therefore_, with the
  statements in the main column at a larger size, in regular weight. Other notes don't.
- Project pages use a plain problem → approach shape, with labels in the margin.
- A project page's aside links the project under a label for each kind of link, in this
  order: _source_, its repository; _site_, its own site; _documentation_; and _install
  from_, the places it is installed from, each by its name. Addresses are set in Red Hat
  Mono, without their scheme. A link appears only where the project has one, and "connects
  to" follows.
- A note closes with "connects to" in the margin and a sentence that links onward.

## Figures

- Every figure has a caption that says what to notice.
- Diagrams are typograms: drawn as plain text in the entry and rendered to SVG at build
  time, without typograms' own styles. Lines, shapes and labels take `ink`, a hollow
  circle's center takes `paper`, and labels are set in Red Hat Mono at the aside size, so a
  diagram follows the theme like the text around it. A diagram sits on the page itself,
  aligned with the text, not on a panel as code does.
- If a sentence would do, use the sentence.
- Motion only explains a change: color eases between states, nothing animates on load, and
  reduced-motion settings turn it off.
- Every figure works without JavaScript, at least as a static image with its caption.
- Interactive controls are real buttons, at least 44px tall, with visible selected states.
- A red-orange note in the aside may comment on the figure's current state (for example,
  "fails here"), in Red Hat Mono.

## Register

Formal and considered, never chatty, in every label and line of copy. "Confidence", not "How
sure I am"; "Current work", not "What I'm on"; "Projects", not "Things I've built". Plain
words, short sentences, no boilerplate.

A page's description, which search results and link previews show, is a sentence already
on it: the home page's lede, an entry's summary, the Writing index's intro. A page with no
such sentence has none; none is written for the purpose.

## Not in this design

Anything on the "never used" list above; icons beside headings; photos of Matt; skill bars or
ratings; a drawn timeline of job history; gradients; cards with colored left borders; emoji;
animation for its own sake;
a PDF résumé; any contact detail beyond LinkedIn and GitHub; Google Analytics, or anything
else that sets cookies or needs a consent banner. Visits are counted without cookies
(GoatCounter), and the colophon says so. Its script is served from the site itself, and the
counter it reports to is the only outside address a page contacts.
