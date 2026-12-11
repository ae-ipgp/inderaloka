# InderaMaya.ir — Design System 4.3

## Visual direction

Version 4.3 adopts the supplied InderaMaya screenshot as a layout and visual reference. It does not copy the screenshot's site content or claim the referenced live site is operated by Inderaloka.

### Core design principles

- **Institutional clarity:** a white horizontal masthead and grouped top navigation replace the former dense dashboard framing.
- **Royal restraint:** dark navy typography, gold accent rules and neutral borders communicate a formal state identity without decorative overload.
- **Editorial hierarchy:** serif display headings are paired with readable sans-serif interface text and monospaced metadata labels.
- **Information first:** national statistics, official announcements, royal household, parliamentary status and upcoming events are visible from the homepage.
- **Responsive navigation:** desktop navigation uses grouped menus; smaller screens use a compact collapsible menu.

## Palette

| Token / role | Intended use |
|---|---|
| Ivory / white | Main background, header and information panels |
| Deep navy | Main headings, body text and institutional labels |
| Antique gold | Active nav indicator, icon strokes, buttons and key accents |
| Slate grey | Secondary text, dividers, metadata |
| Midnight Sovereign | Optional dark theme |
| Emerald Sovereign | Optional dark green-and-gold theme |

Royal Ivory is the default theme. Theme preference is local to each device.

## Typography

- Cormorant Garamond: display headings and formal names.
- Inter: navigation, controls and reading text.
- IBM Plex Mono: compact labels, codes and status metadata.

The stylesheet includes a local fallback stack if external font delivery is unavailable.

## Iconography and crest

- `assets/icons.svg` contains the application's bundled SVG stroke icon set. UI icons are referenced using SVG `<use>` elements and remain available without an external icon CDN.
- `assets/crest.svg` is an original, editable provisional state crest in vector format.
- The navigation, national statistic cards, royal-household summary, royal court, secretariat, modal controls and other decorative UI actions use vector icons rather than emoji glyphs.
- The icon style is Lucide-inspired and locally bundled; it is not presented as a Flaticon download or third-party licensed asset.

## Reference fidelity

The supplied reference informed the top header, horizontal menu, white background, serif title scale, national statistic cards, icon tiles, fine borders, spacing and gold accent treatment. Inderaloka-specific text, data and institutional modules remain original to this project.
