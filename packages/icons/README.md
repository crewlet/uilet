# @crewlethq/icons

Everything a Crewlet surface draws that is not text: the Lucide glyph set, the marks of the applications the platform integrates with, and the Crewlet signature illustrations.

All three are React components compiled from SVG files that ship in the package; the Google Analytics lockup ships as files, and the App Store Connect and Meta Ads Manager marks embed their owners' PNGs. Nothing here fetches a font, a sprite or an image from another host, so a closed network draws exactly what an open one does.

| What | Import from | Looks like |
| ---- | ----------- | ---------- |
| Glyphs (Lucide, stroke on the 24 grid) | `@crewlethq/icons/glyphs` | `<XGlyph size="md" />` |
| A glyph chosen from a value | `@crewlethq/icons/glyphs/registry` | `glyphByName(name)` |
| Vendor marks | `@crewlethq/icons` | `<VendorMark vendor="slack" />` |
| Signature illustrations | `@crewlethq/icons` | `<AgentReading />`, `<Icon name="AgentReading" />` |
| The Crewlet character | `@crewlethq/icons` | `<CrewletFigure motion="wave" />` |
| The Crewlet mark at Christmas | `@crewlethq/icons/christmas` | `<CrewletChristmas width={30} height={20} />` |
| The thirty agent characters | `@crewlethq/icons/characters` | `<CrewletCharacter character="hexlet" />` |
| Product marks | `@crewlethq/icons/product-mark` (also the root) | `<ProductMark product="assistant" />` |
| The Google Analytics logo, as files | `@crewlethq/icons/attribution/google-analytics/*` | `<img src={onLight} alt="" />` in a link |

## Glyphs

```tsx
import { StarGlyph, XGlyph } from '@crewlethq/icons/glyphs';

<XGlyph size="md" />
<XGlyph size="lg" title="Close" />
<StarGlyph filled={kept} />
```

Lucide drawings, vendored unchanged from `lucide-static` and drawn as the approved design draws them: a stroke on the 24 unit grid at a weight of 1.75, with round caps and round joins. [`glyphs/README.md`](./glyphs/README.md) records which glyphs the set carries and why, their provenance, the checksums and how to add or replace one.

| Prop | Type | Default | Purpose |
| ---- | ---- | ------- | ------- |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` (12, 14, 16, 20, 24), a number of px, or any CSS length | `'1em'` | How big it draws. |
| `title` | string | none | Names the glyph for assistive technology. Without one the glyph is `aria-hidden` and unfocusable, which is right wherever a label sits beside it. |
| `filled` | boolean | `false` | Paints the drawing's inside in the text colour. Only a glyph listed in `FILLABLE` takes it; see below. |

Every other SVG attribute a caller sets on an icon passes through (a class, a style, a colour, a handler, an `aria-` or `data-` attribute), and `className` is added to the component's own `crewlet-glyph`. What the frame owns does not: `viewBox`, `fill`, `strokeWidth`, `strokeLinecap` and `strokeLinejoin` are not props, and the frame keeps them even against a caller the types do not reach, because each changes the drawing rather than where it sits or how big it is.

**Names are Lucide's, with a `Glyph` suffix,** because the bare words collide: `Timeline`, `List`, `Menu`, `Tag`, `Link` and `Code` are all `@crewlethq/ui` components, and a glyph taking one of those names would shadow the component at every import site that wanted both. `x` is `XGlyph`, `chevron-down` is `ChevronDownGlyph`, `columns-3` is `Columns3Glyph`. `GLYPH_NAMES` lists every vendored name and `GlyphName` is the union of them, so a name the package does not ship is a compile error.

### The stroke

The weight is 1.75 units of the 24 grid, where Lucide's own files say 2, and it scales with the glyph as the design's does: a 16 px glyph draws a 1.17 px line and a 24 px one a 1.75 px line. `--crewlet-glyph-stroke` moves it for every glyph beneath the element that sets it, and it is the one way to:

```css
.dense-toolbar {
  --crewlet-glyph-stroke: 2;
}
```

The glyph carries the weight twice: as a style that reads the variable, and as a plain `stroke-width="1.75"` attribute beneath it, so markup rendered on a server under a `style-src` policy that refuses style attributes still draws at the design weight rather than at the SVG default of 1. `GLYPH_STROKE` is the number, for a drawing of your own that stands beside a glyph.

### The filled state

**Only a `FILLABLE` glyph takes `filled`.** A stroke drawing with its inside painted reads as the mark only where the drawing is one closed silhouette: `bell` has an open clapper and would fill into a blob with a line through it, and `compass` and `target` are closed but would fill into a disc with nothing left to say which disc it is. So `FILLABLE` is a decision about meaning rather than a property of the geometry, the build refuses a name there whose drawing has an open stroke, and the component of every other glyph has no `filled` prop at all, so passing one is a compile error. It is `['star', 'mouse-pointer-2']` today: the kept state of the Crewlet console's favourite toggle, and a collaborator's live cursor, a solid pointer in their presence hue.

A glyph a surface draws in two states that `FILLABLE` does not cover changes colour or changes glyph, rather than filling.

### Choosing a glyph from a value

```ts
import { glyphByName } from '@crewlethq/icons/glyphs/registry';
```

**This entry pulls in every glyph**, because a lookup by name is a lookup over all of them. That is the right trade where the name really is data (a navigation table, an event category, a configured integration kind) and the wrong one everywhere else, which is why it is a separate entry: code that imports one glyph never reaches it. The answer is the component registered under the name, with its own type: `glyphByName('star')` takes `filled` and `glyphByName('x')` does not.

## Vendor marks

```tsx
import { VendorMark } from '@crewlethq/icons';

<VendorMark vendor="slack" size={24} />
<VendorMark vendor="datadog" size={24} muted />
```

| Prop | Type | Default | Purpose |
| ---- | ---- | ------- | ------- |
| `vendor` | `Vendor`: `'app-store-connect' \| 'apple' \| 'apple-ads' \| 'atlassian' \| 'aws' \| 'claude' \| 'clickup' \| 'cloudflare' \| 'copilot' \| 'crewlet' \| 'cursor' \| 'datadog' \| 'digitalocean' \| 'discord' \| 'expo' \| 'figma' \| 'gemini-cli' \| 'github' \| 'github-sign-in' \| 'gitlab' \| 'google' \| 'google-admob' \| 'google-ads' \| 'google-adsense' \| 'google-analytics' \| 'google-cloud' \| 'google-play' \| 'google-search-console' \| 'google-sign-in' \| 'grok' \| 'hermes' \| 'kimi' \| 'linear' \| 'meta' \| 'meta-ads' \| 'microsoft-teams' \| 'notion' \| 'openai' \| 'opencode' \| 'pi' \| 'postgresql' \| 'qwen' \| 'scaleway' \| 'sentry' \| 'slack' \| 'ssh' \| 'stripe' \| 'telegram'` | required | Which mark. |
| `size` | as `Glyph` | `'1em'` | How big it draws. |
| `title` | string | none | Names the mark. Without one it is `aria-hidden`. |
| `muted` | boolean | `false` | Drains the colour, for an application that is available but not connected. |

**This is the one place the design system draws somebody else's colours.** Colour here carries state and never identity, and a third-party application's mark is the deliberate exception: identity is exactly what a mark is for, and a recoloured Slack mark is not Slack's. No hue in `svg/vendor/` is a token, nothing reads state from a mark, and a mark appears only beside the name of the application it belongs to.

GitHub's (and so Copilot's), Notion's, OpenCode's, Expo's, DigitalOcean's, Cursor's, OpenAI's and Apple's (and so Apple Ads') marks are monochrome by design and take the current text colour, so they read on either theme. That is each vendor's own instruction rather than an exemption: each publishes one mark, black on a light ground and white on a dark one, so a fixed hex would be wrong in one theme whichever was picked.

Qwen's blue mark, Scaleway's purple one and Sentry's violet one are each drawn for a light ground, and each vendor publishes the same drawing in white or in the text colour for a dark one, which is what the dark themes draw: on the dark ground Qwen's blue falls under 2.5:1, and Scaleway's purple and Sentry's violet under 2:1, and each mark all but disappears.

**Grok, Hermes, Kimi and App Store Connect publish a second drawing for a dark ground** (`svg/vendor/dark/`). The mark mounts both, and `VendorMark.css` shows the one for the document's theme.

**`claude`, `openai` (Codex), `cursor`, `gemini-cli`, `copilot`, `grok`, `hermes`, `kimi` (Kimi Code), `meta` (Muse Code), `opencode`, `pi` and `qwen` name the coding harness a model runs.** Each is its owner's trademark, from the owner's own file (read on 2026-11-16, and on 2026-11-17 for `openai`, `meta` and `kimi`):

| Vendor | Source | Terms or licence | As drawn |
| ------ | ------ | ---------------- | -------- |
| `claude` | anthropic.com/press-kit, Claude Spark (Clay) | Press kit | Unchanged |
| `openai` | github.com/openai/openai-agents-python, `docs/assets/logo.svg` (the blossom) | MIT | No-op clips removed, framed to its drawing, text colour |
| `cursor` | cursor.com/brand, `Cube/SVG/CUBE_2D_*.svg` | Brand assets | Text colour (Cursor's pair is #26251e and #edecec) |
| `gemini-cli` | geminicli.com/brand-kit, `gemini-cli-icon_full-color.svg` | Never alter the assets | No-op full-frame clip removed |
| `copilot` | brand.github.com/brand-identity/copilot | Copilot's own logo retired in 2025; lockups use the Invertocat | The `github` drawing |
| `grok` | x.ai/legal/brand-guidelines, `Grok_Logomark_Dark.svg` and `_Light.svg` | Use only exactly as provided | Both files unchanged |
| `hermes` | github.com/NousResearch/hermes-agent, `assets/icon-master.svg` and `-dark.svg` | MIT | Nested viewport folded into the paths |
| `kimi` | kimi.com/en/resources/kimi-brand, `Logomark/SVG/Logomark_Light.svg` and `_Dark.svg` | Kimi logo usage terms; never recoloured | Both files unchanged |
| `meta` | meta.com/brand/resources/meta/company-brand, the page's own icon (`static.xx.fbcdn.net/rsrc.php/yf/r/-7pQO6hUGK_.svg`) | Meta brand guidelines | Framed to its drawing |
| `opencode` | opencode.ai/brand | Brand page | No-op clip and mask removed, text colour |
| `pi` | pi.dev/press-kit, `logo.svg` | MIT | Framed to its drawing |
| `qwen` | github.com/QwenLM/qwen-code, `packages/desktop/bootstrap/qwen-code-logo.svg` | Apache-2.0 | Blue moved to the root |

**Codex's, Muse Code's and Kimi Code's marks were supplied for this use** as small raster files. Each is drawn from its owner's own vector of the same mark, so it is sharp at any size; Kimi's is the logomark without the app icon's grain.

**`expo` is Expo's mark**, from Expo's own logo pack (github.com/expo/logos, `svg/logo-type-a.svg`, the download that expo.dev/brand links), its path unchanged and its black taken from the text, as Expo's own site and documentation draw it.

**`digitalocean` is DigitalOcean's icon**, Simple Icons' rendering (CC0 1.0) from simple-icons 16.35.0 (`icons/digitalocean.svg`, path unchanged), which is the icon of DigitalOcean's own logo pack (the Brand Assets download on digitalocean.com/press). It is drawn in the text colour rather than the blue that release records, because the pack now publishes the logo only in black for a light ground and in white for a dark one, and DigitalOcean's logo guidelines ask for whichever contrasts most.

**`google-cloud` is Google Cloud's mark**, Simple Icons' rendering (CC0 1.0) from simple-icons 16.35.0 (`icons/googlecloud.svg`, path unchanged), in Google Blue, #4285F4, the hex that release records and sources to cloud.google.com. Google draws the same cloud in four colours; this is its silhouette in one. Google's brand terms allow a product icon only beside the product's name and never by itself, so draw it with "Google Cloud" beside it, as every mark here is drawn.

**The store, ads and analytics products draw their owners' own logos** (read on 2026-11-23). Each is the owner's current product icon from its own site, its shapes and colours unchanged, framed to its drawing. `apple` and `google` are the companies' own logos, for a surface that names the company rather than one of its products, such as an atlas's vendor:

| Vendor | Product | Source | As drawn |
| ------ | ------- | ------ | -------- |
| `google-analytics` | Google Analytics | `https://www.gstatic.com/analytics-suite/header/suite/v2/ic_analytics.svg`, the logo developers.google.com/analytics draws | No-op box removed |
| `google-search-console` | Search Console | `https://www.gstatic.com/images/branding/productlogos/search_console/v1/192px.svg`, linked from developers.google.com/webmaster-tools | No-op box and two unpainted guides removed |
| `google-ads` | Google Ads | `https://www.gstatic.com/images/branding/productlogos/ads/v5/192px.svg`, the logo ads.google.com draws (developers.google.com/google-ads/api serves the same drawing) | Its rotated rectangle written as the same four-corner path |
| `google-adsense` | AdSense | `https://www.gstatic.com/images/branding/productlogos/google_adsense/v5/192px.svg` | No-op box removed |
| `google-admob` | AdMob | `https://www.gstatic.com/images/branding/productlogos/admob/v5/192px.svg` | No-op box removed |
| `google-play` | Google Play | `https://www.gstatic.com/images/branding/productlogos/play_prism/v9/192px.svg`, the logo developer.android.com draws | No-op box removed |
| `app-store-connect` | App Store Connect | `https://developer.apple.com/assets/elements/icons/app-store-connect/app-store-connect-64x64_2x.png` and `app-store-connect-dark/app-store-connect-dark-64x64_2x.png`, the icons developer.apple.com/app-store-connect draws | Each PNG at 8 bits per channel with its colour profile, clipped to its tile |
| `apple` | Apple | The Apple logo in apple.com's global header | Text colour |
| `apple-ads` | Apple Ads | The `apple` drawing, which ads.apple.com draws before "Ads" | As `apple` |
| `google` | Google | `https://www.gstatic.com/images/branding/productlogos/googleg/v6/192px.svg`, the Google "G" | No-op box removed |
| `meta-ads` | Meta Ads Manager | The Meta Ads Manager app icon on its Google Play listing (`com.facebook.adsmanager`, `https://play-lh.googleusercontent.com/pQFqzurOVje53viJu8oC6EcObOn0Tap25j9s8yalmCElpo6CA3bk3DooV2TFiMsnUfTtE_MIz-0ADCYIdmKUMA=s192`) | The PNG embedded unchanged, clipped to its circle |

**App Store Connect and Meta Ads Manager are published only as PNG**, so their marks embed the owner's file as a `data:` image rather than tracing it: a page that draws them must allow `img-src data:` in its Content-Security-Policy. Apple publishes App Store Connect's icon for a light and a dark ground, and the mark shows the one for the document's theme. Meta's app icon is its circle on a white tile, so the mark draws it through a circular clip half a pixel inside the circle's edge. Apple serves App Store Connect's icons as 16-bit PNGs (SHA-256 `d670ff551a23ada8e5e9db2fbf337697ca28343bcb309c0006bcded12d80ce83` and `3b42a3f2b8510bcd5215bc47176d0587ce4e4109d4fd17e5c06a9c7334fec0ee`); each is embedded at 8 bits per channel, every value rounded to the nearest step, with its ICC profile and chromaticities kept byte for byte and its text metadata dropped, so it draws as Apple's does at a quarter of the weight. Every mark shares one module, so a mark's weight is paid by every screen that draws any of them. `test/vendors.test.mjs` holds each embedded file to its SHA-256:

| File | SHA-256 of the embedded PNG |
| ---- | --------------------------- |
| `svg/vendor/app-store-connect.svg` | `a9318edad15c7797dda912c3b015a355222b53ddab10e77f06afb3311bbea0d8` |
| `svg/vendor/dark/app-store-connect.svg` | `2aef6ad79239e4e2511be3d72bdbcdd0d022588274028f4e66efd7274c9c8325` |
| `svg/vendor/meta-ads.svg` | `f10dd0c7ae1dd1317e552d18cebd474785ddc2f25955f345ef0d301d50d9ce82` |
| `svg/vendor/google-sign-in.svg` | `a5bce49255c13aaf0e5000e194a78999458436c635da21f6c23e33f9bb99da24` |

**`google-sign-in` and `github-sign-in` are the marks a sign-in button draws** (read on 2026-12-10), each the one its owner's current guidance asks for, for `ProviderButton`'s branded treatment in `@crewlethq/ui`. `google` and `github` stay as they were drawn, for every other place they stand.

| Vendor | Source | What the owner asks | As drawn |
| ------ | ------ | ------------------- | -------- |
| `google-sign-in` | `https://www.gstatic.com/images/branding/productlogos/googleg_gradient/v1/48px.svg`, the standard colour gradient G that Google's [Sign in with Google Branding Guidelines](https://developers.google.com/identity/branding-guidelines) (last updated 2026-07-07) require in the button, the G of its download bundle and of the page's own G logo | The standard colour G, never monochrome, never resized or recoloured, never an outdated G; 20px in a 40px button | Google's 48 by 48 PNG embedded unchanged through Google's own G outline, framed to the G's height with the G at the frame's start, as Google's button sets it; the file's style sheet written as the attribute it set |
| `github-sign-in` | `GitHub_Invertocat_Black.svg` from `https://brand.github.com/GitHub_Logos.zip`, which [brand.github.com/foundations/logo](https://brand.github.com/foundations/logo) links | The Invertocat "should only appear in white, black, or in few cases grey or green", in "the highest contrast option"; not modified, "including changing the color"; clear space of a quarter of its size; the 2015 to 2025 drawing is retired | No-op full-frame clip removed, text colour |

Google publishes the gradient G only as a PNG clipped to the G, so `google-sign-in` needs `img-src data:` as App Store Connect's does. Its file's own G outline is the clip, so the edge is drawn as a vector at any size and only the colour inside it is raster: 48 pixels across the 44 units the G stands in, more than twice its 20px in the button. Google's HTML button and its Identity Services library still drew the earlier flat four-colour G on the date read; the guidelines' own text and download bundle ask for the gradient one, and that is what this mark draws.

**AWS draws no mark**, because its trademark guidelines allow a plain-text reference only. Its tile draws the Lucide `cloud` glyph, for cloud infrastructure, on a plate: a 24 unit square with 5 unit corners filling the mark's frame as every mark does, painted in the current text colour at a tenth (`fill-opacity="0.1"`), with the glyph centred in its middle two thirds and in the full text colour. The glyph's line is set to 2.5 (`.crewlet-vendor-mark__glyph` in `VendorMark.css`), so at two thirds it draws near the 1.75 weight of a glyph the plate's own size. The width is also set plainly, so it holds where a strict `style-src` drops the glyph's own style. `muted` drains the plate and glyph together, as it does a mark.

**The plate needs room, so it draws from 16px up.** Below 16px, and at a size that cannot be measured while rendering (the default `1em`, a `rem`: a mark in a line of text or in another tile's badge), the glyph is drawn alone at full size, as a glyph beside a word is, because on a plate there it would be too small to read. Pass a size in px or a step from `md` up where a catalogue draws the tile. Always draw it with "AWS" beside it.

**`crewlet` is Crewlet's own mark**, for the services built into it (Worklet, Doclet) where a catalogue lists them beside the third-party apps they stand in for. It is drawn from the brand mark the package already carries (`svg/crewlet-icon.svg`, `CrewletIcon`), not a second copy, and takes the same `size` and `muted` as any other vendor.

**`ssh` is Crewlet's own drawing**, for the SSH Connection integration built into it. SSH is a protocol rather than an application, so no vendor publishes a mark for it, and the brand mark there would read as one more built-in service. The mark is a key whose bow is a rounded square holding a shell prompt, drawn on the glyph grid at the glyphs' weight (a 1.75 stroke with round caps and joins) and outlined into one filled path, as every other mark here is a fill. It draws in the brand mark's violet, `var(--color-brand-mark, #7c56ff)`, the same colour in every palette; the tokens' palette suite holds it to 3:1 on every theme's grounds, so it needs no reversed drawing for a dark one. Draw it with "SSH" beside it.

A mark keeps its own viewBox, so one that is not square (Figma's is 2:3) is drawn to fit the square `size` and centred in it, at the aspect ratio the vendor draws. Every drawing fills its viewBox edge to edge, so the marks in a catalogue stand at one weight: GitLab's is cropped to its logo (its press-kit file framed the logo in twice its own width, and drew at half the size of every mark beside it), Crewlet's is the brand mark framed in the square its own extent fits rather than in the wide file's artwork margins, so it draws the slot's full width, and SSH's key is framed the same way.

The marks and the terms on which they may be used are in [`TRADEMARKS.md`](./TRADEMARKS.md), which ships in the package. The Datadog, Notion, Discord, ClickUp, Telegram, Microsoft Teams, Cloudflare, Google Cloud, Linear, PostgreSQL, Scaleway, Sentry and Stripe drawings are Simple Icons' renderings, whose path data is CC0 1.0. The Cloudflare, Google Cloud, Linear, PostgreSQL, Scaleway, Sentry and Stripe drawings are taken from simple-icons 16.35.0, each path unchanged and in the hex that release records for its brand (Scaleway's purple, #4F0599, sourced there to Scaleway's own design system, Ultraviolet).

`VENDORS` lists every vendor the package draws, the AWS tile and the SSH key among them.

## The Google Analytics logo

```tsx
import onLight from '@crewlethq/icons/attribution/google-analytics/lockup_ic_Analytics_horiz_272px_clr.png';
import onDark from '@crewlethq/icons/attribution/google-analytics/lockup_ic_Analytics_horiz_272px_wht.png';

<a href="https://analytics.google.com/" aria-label="Google Analytics">
  <img src={onLight} alt="" width={189} height={50} />
</a>
```

Google's [developer branding policy](https://developers.google.com/analytics/terms/branding-policy) asks an application that shows Google Analytics data to show the official Google Analytics logo beside it. These are the two files that page offers for the horizontal logo (1519 by 402), byte for byte as Google serves them, checksummed in `SHA256SUMS` and held to it by `test/attribution.test.mjs`. They are raw files rather than components, so a bundler serves them as assets. They are Google's, outside the package's licence, and only for an application that uses the Google Analytics API and shows its data.

Follow the policy where one is shown: the white-text file on a dark ground and the other on a light one; at least 154 by 50 px, which at this aspect is a 50 px height (189 px wide); on one solid ground; unaltered and uncovered; linked to Google Analytics, either its product page (`https://www.google.com/analytics`) or into the product (`https://analytics.google.com/`); never beside your own product's name or description; never the most prominent element on the page; never as the integration's icon, which is the `google-analytics` vendor mark. [`TRADEMARKS.md`](./TRADEMARKS.md) records where Crewlet shows it.

## Product marks

```tsx
import { ProductMark } from '@crewlethq/icons/product-mark';

<ProductMark product="worklet" size={24} />
<ProductMark product="chat" size="md" soon />
<ProductMark product="assistant" size="sm" title="Ask Crewlet" />
```

`@crewlethq/icons/product-mark` is the marks' own entry, with `ProductMark`, `PRODUCTS` and their types and nothing else: its import graph reaches the drawings, the glyph frame and `ProductMark.css`, never the root with its illustrations, vendor marks and their stylesheets, so a first paint that draws one mark (an Ask button) pays for that alone whatever its bundler does with the root's side effects. The root still exports the same functions; `test/bundle.test.mjs` holds the entry's graph and what a build of it carries (about 7 KB for all ten drawings).

| Prop | Type | Default | Purpose |
| ---- | ---- | ------- | ------- |
| `product` | `Product`: `'worklet' \| 'doclet' \| 'chat' \| 'gitlet' \| 'assistant' \| 'advisor'` | required | Which of Crewlet's own products. |
| `size` | as `Glyph` | `'1em'` | How big it draws. |
| `drawing` | `ProductMarkDrawing`: `'auto' \| 'small' \| 'master'` | `'auto'` | Which drawing to mount. `auto` mounts the 16 pixel grid drawing below 24 px and the master from 24 px up (see [Two drawings](#two-drawings)). |
| `title` | string | none | Names the mark. Without one it is `aria-hidden`. |
| `soon` | boolean | `false` | Draws a product that has not shipped hollow: a faint violet body under a violet keyline and figure. Never grey, which is how a vendor mark says "not connected". |

The six services built into Crewlet each have a mark of their own, drawn from the brand mark's construction. `PRODUCTS` lists them. Pair the Ask Crewlet mark with its name ("Ask Crewlet" on a button, in navigation and in catalogues), because a sparkle alone is also read as "new" or "favourite"; for the same reason, Crewlet's own "new" and "soon" cues never use a four point star.

| Product | Figure |
| ------- | ------ |
| `worklet` (projects and tasks) | A large tick for the finished task over one open row: a hollow chamfered box and its line for the task still to do. Done is solid and heavy, open is hollow and light. |
| `doclet` (spaces and pages) | A page whose corner is folded by the brand's own 45 degree chamfer, with a heading block and two lines of text. |
| `chat` (talking with agents) | A chamfered speech bubble whose one horizontal window is the crewmate's visor, cut through to the tile. The family's one crew reference, with no eyes and no face. |
| `gitlet` (the company's git repositories) | A branch leaving its trunk: three hollow chamfered commits, the two on the left joined by a straight trunk and the one on the upper right running down a 45 degree diagonal into the lower commit's chamfer, which meets it square. On the 16 pixel grid the commits are plain squares, as Worklet's open box is, so each keeps a one pixel wall and counter. |
| `assistant` (asking Crewlet itself, as the signed-in person) | A four point concave spark with a small companion spark on the 45 degree axis that points into the octagon's upper right chamfer. No face: Ask Crewlet has no identity of its own, so it is a capability of Crewlet rather than a crew member. |
| `advisor` (Crewlet checking the company's setup and work for what is worth changing) | A chamfered lens, the tile's own octagon drawn hollow, with its handle on the 45 degree axis toward the lower right chamfer and a tick inside: the company looked over and found sound, or a finding checked again before its fix. On the 16 pixel grid the lens keeps a one pixel wall and counter and drops the tick, which a four pixel counter cannot carry. |

### Construction

All six stand on one tile: the crewmate head's octagon on the 48 unit grid, inset 2 units, with 9 unit chamfers at 45 degrees, so its weight sits beside a vendor mark's. A lower facet gives it the brand mark's depth. One white figure tells them apart, every straight edge orthogonal or a true 45 degree diagonal and every curve a circular arc, so no size shows a staircase. Interior detail is always a knockout through to the tile, never a second tone. Each file is a handful of paths, each tagged with the part it plays:

| `data-part` | What it is | In |
| ----------- | ---------- | -- |
| `body` | The octagon tile. | every drawing |
| `shade` | The lower facet. | the master and the app tile |
| `keyline` | The soon ring, hidden (`fill="none"`) until the soon rule paints it. | the master and the 16 pixel grid drawing |
| `detail` | The white figure. | every drawing |
| `ground` | The full bleed square behind the tile. | the app tile |

### Colours

| Colour | Hex | Where |
| ------ | --- | ----- |
| Brand violet | `#7c56ff` | The tile (`body`), and the keyline and figure when soon. 4.23:1 on the light ground, 4.25:1 on the dark one. |
| Deep violet | `#6a3cff` | The lower facet (`shade`), and the app tile's ground. Decorative: 1.25:1 against the tile, so it never carries the silhouette. |
| Deepest violet | `#5c24ff` | The app tile's facet alone, one step deeper so it still reads against the tile's ground. |
| White | `#ffffff` | The figure. 4.53:1 on the tile. |

Nothing else: no gradient and no other hue, in any file. The marks keep these colours in both themes, as the brand mark does, because they are its identity. `test/products.test.mjs` holds every file to them.

### Two drawings

Each product has two drawings. The master, `svg/product/<product>.svg` on `0 0 48 48`, serves 24 px and up, where every orthogonal edge lands on a whole pixel. The 16 pixel grid drawing, `svg/product/small/<product>.svg` on `0 0 16 16`, serves 16 to 20 px: the tile goes full bleed with no facet (the master's 2 unit inset would be a blurred two thirds of a pixel), and each figure is redrawn on whole pixels with walls and counters of at least one pixel. It also serves 32 px at 2x. At 20 px it is drawn at 1.25x, slightly soft by design.

`drawing="auto"` reads `size`: a step from `xs` to `lg`, a number, or a length in `px` below 24 mounts the 16 pixel grid drawing, and anything from 24 up mounts the master. A size in another unit (the default `1em`, a `rem`) cannot be measured while rendering, so it takes the master; pass `drawing="small"` where such a mark sits in a line of body text, and `drawing="master"` to keep the master at any size.

### Soon

`soon` is derived from the drawing that is mounted, at either size, with no second file. `ProductMark.css` drops the body to an 8 percent tint, hides the facet, and paints the hidden keyline (3 units on the master, one whole pixel on the 16 grid) and the figure in the brand violet. The keyline's inner contour winds against its outer one, so it stays hollow under either fill rule. A part that would come within a pixel of the keyline on the 16 grid declares `data-soon="tuck"` and is drawn at 0.9 about its own centre (only the Ask Crewlet mark's main spark). The state is a class, `crewlet-product-mark--soon`, so a strict `style-src` never refuses it.

**Under forced colours** (Windows high contrast) a mark draws its one colour form in the reader's system colours: the tile and facet in `CanvasText` with the figure knocked out to `Canvas`, which keeps every figure readable on any palette. Soon keeps its hollow keyline and figure in `CanvasText`, at half strength.

### Motion

The marks never move by themselves. The Ask Crewlet mark's main spark carries `data-motion="turn"` and its companion `data-motion="twinkle"`, in both drawings, so a working state can move them; `ThinkingIndicator` in `@crewlethq/ui` owns that motion. Over one period of `--motion-duration-spark` (1.6s), the spark makes a quarter turn about its own centre, tucking to 0.8 through the middle of the turn so its tip passes the companion with clear violet between them, while the companion dips to 0.7 and half strength; both rest for the other half of the period. Under `prefers-reduced-motion: reduce` both animations stop and the mark holds a still working pose (the spark at 0.8, the companion at 0.7 and half strength). Any other host that moves these parts pivots them with `transform-box: fill-box; transform-origin: center`, keeps rotate and scale in one transform, and stops them under reduced motion.

### App tiles

A 180 px app tile ships for each product, as a raw file rather than a component, for an `apple-touch-icon`, a web manifest or a catalogue:

```ts
import workletTile from '@crewlethq/icons/svg/product/app-tile/worklet.svg';
```

```html
<link rel="apple-touch-icon" href="/worklet-180.png" />
```

All six share one frame on `0 0 180 180`: a full bleed `#6a3cff` ground, the octagon redrawn for 180 px in `#7c56ff` with its lower facet in `#5c24ff`, and the master's figure at 80 percent baked into absolute coordinates. Every figure sits inside the 72 px maskable safe zone, so a manifest may list a PNG exported from it as `any maskable`; a rounded or circle mask crops the octagon's corners, which is expected. Raster pipelines export the PNG from this file, and favicons from the 16 pixel grid drawing (16 px, and 32 px at 2x). A change to a figure is baked into its app tile too.

### Raw files

| File | Use |
| ---- | --- |
| `@crewlethq/icons/svg/product/<product>.svg` | The master, `0 0 48 48`. |
| `@crewlethq/icons/svg/product/small/<product>.svg` | The 16 pixel grid drawing, `0 0 16 16`. |
| `@crewlethq/icons/svg/product/app-tile/<product>.svg` | The app tile, `0 0 180 180`. |

The marks' sources are these files: `npm run build` compiles the master and the 16 pixel grid drawing of each product into `ProductMark`, and refuses a product that has one without the other.

## Signature illustrations

```tsx
import { AgentReading, CrewletIcon } from '@crewlethq/icons';

<AgentReading style={{ fontSize: 32 }} />
```

Each illustration is a named export, and a bundler keeps only the one that is imported. There is also a by-name component:

```tsx
import { Icon } from '@crewlethq/icons';

<Icon name="AgentReading" size="lg" title="Documentation" />
```

`size` accepts `'sm' | 'md' | 'lg' | 'xl'` (16, 20, 24 and 32 px), a number of px, or any CSS length. `title` exposes the icon to assistive technology with `role="img"`; without it the icon is `aria-hidden`. `name` is typed as `IconName`, so a name the package does not ship is a compile error; `ICON_NAMES` lists them in file-name order, and it is a set rather than a sequence, because adding or renaming an illustration shifts the order.

**`Icon` carries every illustration into the bundle**, which is most of half a megabyte, nearly all of it `crewlet-reading`. A lookup by name is a lookup over all of them, so use it where the name really is data and import the component everywhere else.

### Raw SVG files

The source SVGs ship in the package and are exported as `@crewlethq/icons/svg/*`, for an `<img>`, a favicon or any other surface that needs a file rather than a React component:

```ts
import markUrl from '@crewlethq/icons/svg/crewlet-icon.svg';
```

A bundler resolves the import to a URL. Outside a bundler, resolve the same specifier with `import.meta.resolve('@crewlethq/icons/svg/crewlet-icon.svg')` to get the file on disk. The vendored glyph drawings are exported the same way, as `@crewlethq/icons/glyphs/x.svg`, and so is the license that travels with them, as `@crewlethq/icons/glyphs/LICENSE`. A raw file is upstream's drawing at upstream's stroke of 2; the components are what draw it at the design's 1.75.

### Favicons

An icon slot is square and the mark is 3:2, so the mark sits in a band across the middle of a tab whichever file is linked: framing cannot make a wide drawing fill a square. What `favicon/` carries instead is a square SOURCE, which is what a raster pipeline and a search engine both ask for. Google considers a favicon candidate only if it is square and larger than 48px, and every generator that renders PNGs from the mark takes the padding from its viewBox rather than inventing it. The square frame is also the wide file's own side margins trimmed off, so the same paths draw about 8 percent larger in the same slot.

| File | For |
| ---- | --- |
| `favicon/crewlet.svg` | Any product's `<link rel="icon">`. The mark, framed square. |
| `favicon/crewlet-admin.svg` | An operator console, in a red that tells a superadmin tab from a tenant tab at a glance. |
| `favicon/crewlet.ico` | The raster fallback, at 16, 32 and 48 px, for a browser or a bookmark that asks for one. |

```html
<link rel="icon" type="image/svg+xml" href="/crewlet.svg" />
<link rel="icon" sizes="any" href="/favicon.ico" />
```

All three are one drawing: the square files are `svg/crewlet-icon.svg` path for path, and differ only in the viewBox that frames them and the fill. `test/brand.test.mjs` holds that, because four products each kept their own copy of the mark and copies of one drawing drift silently. It also measures the frame against the drawing inside it, so a square viewBox that crops the mark, parks it off centre or leaves it swimming in air fails rather than shipping: a favicon is the one asset nobody looks at closely enough to catch that by eye.

### The mark for mail

HTML mail draws no SVG in most clients, so a mail header needs the mark as a raster. `mail/` carries it as PNG on a transparent ground, for a header that draws it at 32 CSS pixels:

| File | Size | For |
| ---- | ---- | --- |
| `mail/crewlet-mark@2x.png` | 64 by 64 | The one to send: drawn at 32 by 32, sharp on a high-density screen. |
| `mail/crewlet-mark.png` | 32 by 32 | A client or a pipeline that wants the file at its drawn size. |

```ts
import markUrl from '@crewlethq/icons/mail/crewlet-mark@2x.png';
```

```html
<img src="https://example.com/crewlet-mark@2x.png" width="32" height="32" alt="Crewlet" style="display:block;border:0" />
```

Serve the file from the sending application's own host and give the `<img>` its `width` and `height`, which a client that blocks images uses to keep the header's room. One file serves a light and a dark message: the mark's violet (`#7c56ff`, the same in every palette) clears 3:1 on white and on near-black, and the transparent ground takes whatever colour the client paints behind it, including one a client darkens on its own.

Both files are rendered from `favicon/crewlet.svg` by `scripts/mail-mark.mjs` (`npm run mail-mark`, with `@resvg/resvg-js`, a renderer that needs no network and no browser) and committed. `test/mail.test.mjs` renders the master again and fails when the committed files differ from it by more than a step of antialiasing, so a change to the mark that is not regenerated cannot ship. It also checks each file's size, its transparent corners and that every solid pixel is the mark's fill.

### CrewletFigure

`CrewletFigure` renders the Crewlet character as five separately animated body parts:

```tsx
import { CrewletFigure } from '@crewlethq/icons';

<CrewletFigure motion="wave" style={{ fontSize: 96 }} />
```

| Prop | Type | Default | Purpose |
| ---- | ---- | ------- | ------- |
| `motion` | `CrewletMotion`: `'idle' \| 'dance' \| 'wave' \| 'jump' \| 'walk' \| 'spin'` | `'idle'` | The looping motion. |
| `delay` | number (seconds) | `0` | Phase offset, so several figures do not move in lockstep. |
| `color` | CSS colour | `--color-brand-mark`, falling back to the crewlet purple | Body fill. |
| `fillGaps` | boolean | `true` | Backs each joint with body, so a moving limb never uncovers a gap. `false` renders the plain trim, where the pieces meet with visible seams. |

The figure is sized in `em` like the icons (set `font-size` or pass `width` and `height`) and is `aria-hidden`; give the surrounding element an accessible name when the figure carries meaning. Every motion stops when the user prefers reduced motion. The geometry lives in `src/crewletParts.ts` and the motions in `src/CrewletFigure.css`, which the component imports.

### CrewletChristmas

`CrewletChristmas` is the Crewlet mark for the Christmas season. It takes the place of `CrewletIcon` in the same box, and it is that mark until it plays: a Santa hat drops onto it, and it builds a snowman and gives it the hat. The next time it skates, and then it builds again.

```tsx
import { CrewletChristmas } from '@crewlethq/icons/christmas';

<a href="/" aria-label="Crewlet home">
  <CrewletChristmas width={30} height={20} />
</a>
```

| Prop | Type | Default | Purpose |
| ---- | ---- | ------- | ------- |
| `entrance` | `'hat' \| 'rise'` | `'hat'` | `hat`: the mark is there from the start, and the hat drops onto it. `rise`: it comes up from behind the edge its feet stand on, which is 86 percent of the way down a box of the mark's own 3:2. Nothing is ever drawn below that edge, the outline under its feet included. |
| `opening` | boolean | `true` | Plays the entrance and the first scene. `false` starts with the snowman built, for a surface that mounts it again. |
| `delay` | number (seconds) | `1` | The wait before the entrance. |

All three are read when it mounts. What starts the next scene is the link or button it stands in, or the drawing itself outside one: resting a mouse on it, or a click or tap.

**Leave it room.** The scenes are drawn outside the box and never move the layout. They need two thirds of the box's width to the left of it for the snowman, and skate further and fly higher where the window leaves space for that. Nothing around it may clip its overflow.

**Load it on demand.** The entry carries the scenes and the mark and nothing else, so `import('@crewlethq/icons/christmas')` behind a check of the date costs nothing for the rest of the year.

It is `aria-hidden`; whatever surrounds it carries the name. The opening runs for about six seconds, and at rest the mark blinks now and then. A reader who prefers reduced motion gets each scene's finished picture and no blinks, and `--crewlet-christmas-motion: 0`, set on the mark or on anything around it, does the same for one surface. The colours are custom properties too (`--crewlet-christmas-snow`, `-shade`, `-ice`, `-felt`, `-fold`, `-carrot`, `-twig` and `-coal`). The poses live in `src/christmasScenes.ts`, and `src/christmasDrawing.ts` turns them into the drawing.

### CrewletCharacter

`CrewletCharacter` draws one of the thirty Crewlet characters an agent can be drawn as, in the current text colour:

```tsx
import { CrewletCharacter, CREWLET_CHARACTERS, isCrewletCharacter } from '@crewlethq/icons/characters';

<CrewletCharacter character="hexlet" style={{ fontSize: 64, color: 'var(--color-node-cyan)' }} />
```

| Prop | Type | Default | Purpose |
| ---- | ---- | ------- | ------- |
| `character` | `CrewletCharacterId`, one of `CREWLET_CHARACTERS` | required | Which character to draw. `crewlet`, the first, is the mark itself. |
| `detail` | `'full' \| 'compact'` | `'full'` | `full` draws the keyline floating off the body and the gap round the visor; `compact` leaves both out, with every other cut as fine as them (the page's fold), and opens the eyes, for a character too small for a hairline gap to read. |

Every character is cut from the mark's own rules: every corner chamfered at 45 degrees, a keyline at the mark's own proportions, a visor with two upright slits measured from the visor itself, a V notch on a flat crown and block legs under a flat base.

A character is framed square on its optical centre: the point halfway between the middle of its bounding box and the centre of area of its silhouette, in the smallest square round that point that holds everything it draws, the keyline's mitred corners included. A symmetric silhouette is centred geometrically; a heart over thin legs, a speech bubble over its tail or a triangle over its apex moves half the way toward its mass, so it sits in the middle of any box it is given.

Its face and holes are cut into its own paths, wound against the outline round them, and never painted or masked. A cut shows whatever the character stands on (a badge's plate, a chart's card, a hovered row) in every colour and theme, and nothing a host stylesheet does to the paths in its zone can fill one. It carries no mask and no id, so any number of copies, rendered together or apart, can share a page.

An id is what a configuration stores, so the set is a contract: `CREWLET_CHARACTERS` lists the ids in the order a picker offers them, `CREWLET_CHARACTER_GEOMETRY` gives each one's name and a few words on its shape, and `isCrewletCharacter` tells an id this build draws from anything else read off the wire. The geometry lives in `src/crewletCharacters.ts`, the union and the cuts in `src/region.ts` and the frame and the face in `src/characterDrawing.ts`; the original Crewlet is drawn from `svg/crewlet-icon.svg` itself, which `test/characters.test.mjs` holds. `@crewlethq/ui`'s `Avatar` draws a character on a plate in an agent's hue.

## Stylesheets

Four components carry rules (`CrewletFigure`, `CrewletChristmas`, `VendorMark` and `ProductMark`), and each imports its own stylesheet as a side effect, so a bundler emits the CSS beside the JavaScript and a consumer gets it without being told to. Nothing here depends on `@crewlethq/tokens`: a rule that wants a token reads it with the literal value as a fallback.

Loading the built entry in plain Node, with no bundler, therefore fails on the stylesheet import. That is the same contract `@crewlethq/ui` has.

## Add an illustration

1. Drop `<your-icon>.svg` into `svg/`. File names become PascalCase component names (for example, `agent-celebrating.svg` becomes `AgentCelebrating`).
2. Run `npm run build`.
3. The new illustration is exported from `@crewlethq/icons` and appears in `ICON_NAMES`.

A vendor mark goes into `svg/vendor/` instead, and is added to the `VENDORS` list and the `Vendor` union in `src/VendorMark.tsx`; a second drawing the vendor publishes for a dark ground goes into `svg/vendor/dark/` under the same name, and into the `DARK` map there. A glyph is vendored rather than drawn; see [`glyphs/README.md`](./glyphs/README.md).

## Conventions for source SVGs

Four families coexist in this package:

**Brand artwork**: `crewlet-icon` (the Crewlet mark) and `crewlet-reading` (a full-colour illustration of the Crewlet character reading a newspaper), together with `CrewletFigure` and `CrewletChristmas`. Filled artwork on its own viewBox; render it as supplied. `crewlet-reading` is a large, detailed illustration (about 670 KB of SVG), so reserve it for hero and empty-state surfaces rather than inline icon slots. The Crewlet name, mark and character are trademarks that the Apache License 2.0 does not cover; see [TRADEMARKS.md](./TRADEMARKS.md) before using them outside an official Crewlet product.

**Feature illustrations** (80x80): `hierarchy`, `company-as-code`, `turn-engine`, `code-sandbox`, `knowledge` and `human-in-loop`. One per capability the platform leads with, so a reader arriving from the README, the marketing site or the docs meets the same six marks. Self-contained artwork with its own gradients and background disc, so it does not inherit `currentColor`. The build prefixes every `id` in a file with that file's name, because inline SVGs share the page's id space; keep gradient and other `id` references inside the file that defines them.

A gradient in one of these **must** declare `gradientUnits="userSpaceOnUse"` and span the 80x80 canvas. Left to the SVG default, `objectBoundingBox`, a gradient is measured from the box of each shape that paints with it, and a horizontal or vertical stroke has a box with no area: the gradient degenerates and the shape does not paint at all. Several strokes in this set are exactly that, and the failure is silent, so `test/gradients.test.mjs` holds the rule over every file in `svg/`. It stops at `svg/vendor/`, where a gradient is the vendor's own and respanning it would repaint somebody else's logo; what the marks are held to instead is the failure, that no axis-aligned shape there paints from a box-measured gradient.

The gradient stops in these files carry their colour in a `style` attribute, as the drawings were authored. Rendered through the React component it is a `style` prop, which React writes through the CSSOM and `style-src` does not govern, and an SVG referenced as an image is its own document outside the page's policy either way. Inlining one of the raw files into a page served with a strict `style-src` is the case that loses the colours, so inline the component rather than the file.

**Signature illustrations** (32x32): the crewlet "agent" character in different contexts (`agent-idle`, `agent-working`, `agent-thinking`, `agent-reading`, `agent-greeting`, `agent-success`, `agent-error` and `agent-loading`). The set reads as one character through a shared line style and scale rather than an identical outline: the head and shoulders move, shrink or give way to a torso when the pose needs room for a prop (a book, a desk, a thought bubble). Name new variants `agent-<pose>.svg`.

Signature illustrations follow these rules so they recolor from CSS and sit on one visual weight:
- A `0 0 32 32` viewBox.
- `stroke="currentColor"` and `fill="none"`.
- A single 1.6 stroke weight.
- `stroke-linecap="round"` and `stroke-linejoin="round"`.
- No hard-coded width or height attributes (the build strips them).

**Vendor marks** (`svg/vendor/`): each application's own drawing in its own colours, on its own viewBox. The root element declares the fill it wants, because the build only supplies `currentColor` where a source declares none.

## Breaking changes in 0.5.0

**The glyphs are Lucide's stroke drawings, and the Material Symbols set is gone.** The approved design draws every glyph as a stroke on the 24 grid with round caps and joins, and a filled Material Symbol beside one reads as a mark from another set, so `@crewlethq/icons/glyphs` now carries Lucide drawings under Lucide's names. Every glyph changes drawing, and most change name. The `symbols/` tree, its `@crewlethq/icons/symbols/*` export and `scripts/vendor-symbols.mjs` are removed; the drawings are in `glyphs/`, exported as `@crewlethq/icons/glyphs/*`. The package's license is `MIT AND ISC` rather than `MIT AND Apache-2.0`, and the notice an application's third-party notices carry for the glyphs is `@crewlethq/icons/glyphs/LICENSE` rather than `@crewlethq/icons/symbols/LICENSE` and `NOTICE`.

The optical size axis goes with Material: a Lucide drawing is one drawing at every size, so `opsz` and the two functions that chose it are removed. A filled state is a prop rather than a second glyph, and only on a glyph that can carry one: Material's `check_circle-fill`, `error-fill`, `info-fill` and `warning-fill` were solid discs and triangles with the mark knocked out, which a stroke drawing cannot be, so they take the outline, and the tone around them carries the state as it already did.

**Two names survive with a different meaning, and neither is a compile error**, so look for them: `FullscreenGlyph` is Lucide's `fullscreen`, the corners with a screen inside that succeed Material's `fit_screen`, and Material's `fullscreen`, the bare corners, is now `MaximizeGlyph`. `TagGlyph` was dropped in 0.5.0, since Material's `tag` was a hash sign (`HashGlyph`); it has since returned as Lucide's own `tag`, a price label for a release tag, so code still importing it for a hash draws a different thing.

| Was | Is |
| --- | --- |
| a glyph imported by its Material name | its Lucide successor, from the table below |
| `opsz={20}` or `opsz={24}` on a glyph | nothing: remove the prop |
| `glyphOpticalSize()`, `glyphPixels()`, the `GlyphOpticalSize` and `GlyphDrawing` types | nothing; `cssLength()` still says what length a size means |
| `<StarFillGlyph />` | `<StarGlyph filled />` |
| `fill="currentColor"` or `fill` in a stylesheet to solidify a glyph | `filled` on a `FILLABLE` glyph; a stylesheet `fill` paints a stroke drawing's inside, so drop it from any rule that reaches a `.crewlet-glyph` |
| a stylesheet or `strokeWidth` changing a glyph's weight | `--crewlet-glyph-stroke` on an ancestor |
| `@crewlethq/icons/symbols/20/<name>.svg` or `/24/<name>.svg` | `@crewlethq/icons/glyphs/<lucide-name>.svg` |
| `@crewlethq/icons/symbols/LICENSE` and `NOTICE` in your third-party notices | `@crewlethq/icons/glyphs/LICENSE` |
| a license scan expecting `MIT AND Apache-2.0` | `MIT AND ISC` |
| `glyphByName('close')` and the other Material names in a `GlyphName` | the Lucide name, from the table below |

Every Material Symbols name the package shipped, and its successor. A row's Lucide name is also the `GlyphName` for `glyphByName`.

<!-- The migration table: every Material Symbols name 0.4 shipped, once. test/migration.test.mjs holds it to that. -->

| Material Symbols name | Was | Lucide name | Is |
| --------------------- | --- | ----------- | -- |
| `account_tree` | `AccountTreeGlyph` | `network` | `NetworkGlyph` |
| `add` | `AddGlyph` | `plus` | `PlusGlyph` |
| `apartment` | `ApartmentGlyph` | `building-complex` | `BuildingComplexGlyph` |
| `arrow_downward` | `ArrowDownwardGlyph` | `arrow-down` | `ArrowDownGlyph` |
| `arrow_forward` | `ArrowForwardGlyph` | `arrow-right` | `ArrowRightGlyph` |
| `arrow_outward` | `ArrowOutwardGlyph` | `arrow-up-right` | `ArrowUpRightGlyph` |
| `arrow_upward` | `ArrowUpwardGlyph` | `arrow-up` | `ArrowUpGlyph` |
| `autorenew` | `AutorenewGlyph` | `refresh-cw` | `RefreshCwGlyph` |
| `block` | `BlockGlyph` | `ban` | `BanGlyph` |
| `bolt` | `BoltGlyph` | `zap` | `ZapGlyph` |
| `book_2` | `Book2Glyph` | `book-open` | `BookOpenGlyph` |
| `bug_report` | `BugReportGlyph` | `bug` | `BugGlyph` |
| `build` | `BuildGlyph` | `wrench` | `WrenchGlyph` |
| `cable` | `CableGlyph` | `plug` | `PlugGlyph` |
| `cached` | `CachedGlyph` | `refresh-ccw` | `RefreshCcwGlyph` |
| `calendar_clock` | `CalendarClockGlyph` | `calendar-clock` | `CalendarClockGlyph` |
| `calendar_today` | `CalendarTodayGlyph` | `calendar` | `CalendarGlyph` |
| `chat` | `ChatGlyph` | `message-square` | `MessageSquareGlyph` |
| `check` | `CheckGlyph` | `check` | `CheckGlyph` |
| `check_circle` | `CheckCircleGlyph` | `circle-check` | `CircleCheckGlyph` |
| `check_circle-fill` | `CheckCircleFillGlyph` | `circle-check` | `CircleCheckGlyph` |
| `chevron_left` | `ChevronLeftGlyph` | `chevron-left` | `ChevronLeftGlyph` |
| `chevron_right` | `ChevronRightGlyph` | `chevron-right` | `ChevronRightGlyph` |
| `close` | `CloseGlyph` | `x` | `XGlyph` |
| `code` | `CodeGlyph` | `code` | `CodeGlyph` |
| `computer` | `ComputerGlyph` | `monitor` | `MonitorGlyph` |
| `content_copy` | `ContentCopyGlyph` | `copy` | `CopyGlyph` |
| `create_new_folder` | `CreateNewFolderGlyph` | `folder-plus` | `FolderPlusGlyph` |
| `crown` | `CrownGlyph` | `crown` | `CrownGlyph` |
| `cycle` | `CycleGlyph` | `repeat-2` | `Repeat2Glyph` |
| `dark_mode` | `DarkModeGlyph` | `moon` | `MoonGlyph` |
| `dashboard` | `DashboardGlyph` | `layout-dashboard` | `LayoutDashboardGlyph` |
| `database` | `DatabaseGlyph` | `database` | `DatabaseGlyph` |
| `delete` | `DeleteGlyph` | `trash` | `TrashGlyph` |
| `description` | `DescriptionGlyph` | `file-text` | `FileTextGlyph` |
| `difference` | `DifferenceGlyph` | `diff` | `DiffGlyph` |
| `dns` | `DnsGlyph` | `server` | `ServerGlyph` |
| `drag_indicator` | `DragIndicatorGlyph` | `grip-vertical` | `GripVerticalGlyph` |
| `edit` | `EditGlyph` | `pencil` | `PencilGlyph` |
| `error` | `ErrorGlyph` | `circle-alert` | `CircleAlertGlyph` |
| `error-fill` | `ErrorFillGlyph` | `circle-alert` | `CircleAlertGlyph` |
| `explore` | `ExploreGlyph` | `compass` | `CompassGlyph` |
| `fit_screen` | `FitScreenGlyph` | `fullscreen` | `FullscreenGlyph` |
| `flag` | `FlagGlyph` | `flag` | `FlagGlyph` |
| `folder` | `FolderGlyph` | `folder` | `FolderGlyph` |
| `fork_right` | `ForkRightGlyph` | `split` | `SplitGlyph` |
| `fullscreen` | `FullscreenGlyph` | `maximize` | `MaximizeGlyph` |
| `fullscreen_exit` | `FullscreenExitGlyph` | `minimize` | `MinimizeGlyph` |
| `group` | `GroupGlyph` | `users` | `UsersGlyph` |
| `help` | `HelpGlyph` | `circle-question-mark` | `CircleQuestionMarkGlyph` |
| `inbox` | `InboxGlyph` | `inbox` | `InboxGlyph` |
| `info` | `InfoGlyph` | `info` | `InfoGlyph` |
| `info-fill` | `InfoFillGlyph` | `info` | `InfoGlyph` |
| `key` | `KeyGlyph` | `key` | `KeyGlyph` |
| `keyboard_arrow_down` | `KeyboardArrowDownGlyph` | `chevron-down` | `ChevronDownGlyph` |
| `keyboard_arrow_up` | `KeyboardArrowUpGlyph` | `chevron-up` | `ChevronUpGlyph` |
| `keyboard_double_arrow_left` | `KeyboardDoubleArrowLeftGlyph` | `chevrons-left` | `ChevronsLeftGlyph` |
| `keyboard_double_arrow_right` | `KeyboardDoubleArrowRightGlyph` | `chevrons-right` | `ChevronsRightGlyph` |
| `layers` | `LayersGlyph` | `layers` | `LayersGlyph` |
| `light_mode` | `LightModeGlyph` | `sun` | `SunGlyph` |
| `link` | `LinkGlyph` | `link` | `LinkGlyph` |
| `list` | `ListGlyph` | `list` | `ListGlyph` |
| `manufacturing` | `ManufacturingGlyph` | `cog` | `CogGlyph` |
| `memory` | `MemoryGlyph` | `cpu` | `CpuGlyph` |
| `menu` | `MenuGlyph` | `menu` | `MenuGlyph` |
| `more_vert` | `MoreVertGlyph` | `ellipsis-vertical` | `EllipsisVerticalGlyph` |
| `move_item` | `MoveItemGlyph` | `folder-input` | `FolderInputGlyph` |
| `neurology` | `NeurologyGlyph` | `brain` | `BrainGlyph` |
| `notifications` | `NotificationsGlyph` | `bell` | `BellGlyph` |
| `open_in_new` | `OpenInNewGlyph` | `external-link` | `ExternalLinkGlyph` |
| `package_2` | `Package2Glyph` | `package` | `PackageGlyph` |
| `pause` | `PauseGlyph` | `pause` | `PauseGlyph` |
| `person` | `PersonGlyph` | `user` | `UserGlyph` |
| `person_add` | `PersonAddGlyph` | `user-plus` | `UserPlusGlyph` |
| `photo_camera` | `PhotoCameraGlyph` | `camera` | `CameraGlyph` |
| `power_settings_new` | `PowerSettingsNewGlyph` | `power` | `PowerGlyph` |
| `redo` | `RedoGlyph` | `redo` | `RedoGlyph` |
| `refresh` | `RefreshGlyph` | `rotate-cw` | `RotateCwGlyph` |
| `remove` | `RemoveGlyph` | `minus` | `MinusGlyph` |
| `save` | `SaveGlyph` | `save` | `SaveGlyph` |
| `schedule` | `ScheduleGlyph` | `clock` | `ClockGlyph` |
| `search` | `SearchGlyph` | `search` | `SearchGlyph` |
| `settings` | `SettingsGlyph` | `settings` | `SettingsGlyph` |
| `settings_backup_restore` | `SettingsBackupRestoreGlyph` | `rotate-ccw` | `RotateCcwGlyph` |
| `shield` | `ShieldGlyph` | `shield` | `ShieldGlyph` |
| `shield_person` | `ShieldPersonGlyph` | `shield-user` | `ShieldUserGlyph` |
| `smart_toy` | `SmartToyGlyph` | `bot` | `BotGlyph` |
| `star` | `StarGlyph` | `star` | `StarGlyph` |
| `star-fill` | `StarFillGlyph` | `star` | `<StarGlyph filled />` |
| `swap_vert` | `SwapVertGlyph` | `arrow-up-down` | `ArrowUpDownGlyph` |
| `tag` | `TagGlyph` | `hash` | `HashGlyph` |
| `target` | `TargetGlyph` | `target` | `TargetGlyph` |
| `terminal` | `TerminalGlyph` | `square-terminal` | `SquareTerminalGlyph` |
| `timeline` | `TimelineGlyph` | `chart-no-axes-gantt` | `ChartNoAxesGanttGlyph` |
| `token` | `TokenGlyph` | `coins` | `CoinsGlyph` |
| `tune` | `TuneGlyph` | `sliders-vertical` | `SlidersVerticalGlyph` |
| `undo` | `UndoGlyph` | `undo` | `UndoGlyph` |
| `unfold_more` | `UnfoldMoreGlyph` | `chevrons-up-down` | `ChevronsUpDownGlyph` |
| `view_column` | `ViewColumnGlyph` | `columns-3` | `Columns3Glyph` |
| `visibility` | `VisibilityGlyph` | `eye` | `EyeGlyph` |
| `visibility_off` | `VisibilityOffGlyph` | `eye-off` | `EyeOffGlyph` |
| `warning` | `WarningGlyph` | `triangle-alert` | `TriangleAlertGlyph` |
| `warning-fill` | `WarningFillGlyph` | `triangle-alert` | `TriangleAlertGlyph` |
| `zoom_in` | `ZoomInGlyph` | `zoom-in` | `ZoomInGlyph` |
| `zoom_out` | `ZoomOutGlyph` | `zoom-out` | `ZoomOutGlyph` |

## License

Apache-2.0 AND ISC AND MIT.

The package's own code and artwork are open source under the Apache License 2.0; the license text is in [`LICENSE`](./LICENSE), which ships in the package with the [`NOTICE`](./NOTICE) file. The vendored Lucide drawings in `glyphs/` are under the ISC License, and those Lucide derives from Feather are under Feather's MIT License as well; upstream's own [`glyphs/LICENSE`](./glyphs/LICENSE) carries both texts and ships beside them.

None of these licenses grants a right to use a trademark. The Crewlet name, logo and character are trademarks, and so are the third-party marks in `svg/vendor/`. The Google Analytics logo files in `attribution/` are Google's artwork and trademark, under none of these licenses. [`TRADEMARKS.md`](./TRADEMARKS.md), which also ships in the package, says how each may be used.
