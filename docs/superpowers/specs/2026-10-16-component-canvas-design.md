# Base component canvas design

Status: approved in CLB-796. Delivery phases are CLB-797 through CLB-800.
Phase 1 shipped in PR 20. Phase 2 onward was rewritten on 2026-12-11 for the
card grid and detail overlay; Caleb approved its proposals on 2026-12-12.

## Context

The lab is the canonical executable review surface for Base. CLB-703 turned it
into a documentation site: a sidebar, one hash route per component, and a
document per route composed of `DocumentHeader`, `Specimen`, `CodeSample`,
`PropsTable`, and `AccessibilityNotes`.

That structure reads like reference documentation, not like a review surface.
Comparing variants means scrolling between prose blocks, the theme control is
repeated per specimen, and nothing exposes the rendered geometry or the tokens
that produced it. Reviewing parity with Figma still requires browser devtools.

This change replaces the documentation site with a component canvas: a grid
of component cards on a switchable surface, each opening a detail overlay with
dense, visual bands of real components beside an inspector that carries the
component's documentation and, when enabled, live dimensions and token
annotations for any selected element.

This supersedes the CLB-703 information architecture (sidebar plus one document
per component). It keeps CLB-703's principles: executable examples rendered
through public package exports, linkable locations, static-host-safe URLs, and
keyboard accessibility. CLB-796 records the replacement as the approved Linear
decision required by `DESIGN.md` section 3.

It is lab-only. It does not change the published `@calebhill/base` API, CSS,
tokens, or package artifact, so it needs no changeset and has no Figma impact.

## Goals

- Replace the sidebar and per-component documents with a tabbed canvas.
- Show every supported variant, size, and prop-driven state of a component
  side by side in labeled bands.
- Provide one global surface control instead of a theme control per specimen.
- Move status, import, props, and accessibility notes into an inspector in
  each component's detail overlay.
- Add an opt-in Information mode in the detail overlay that selects individual
  rendered elements and shows their live box model, layout values, and the
  `--base-*` tokens behind them, with a measurement layer drawn on the
  specimens.
- Keep every link to a component resolvable.
- Keep the canvas keyboard operable, including element selection.

## Non-goals

- No new components, variants, sizes, tokens, or package exports. The canvas
  shows what Base exports today. Reference imagery that implies a small size,
  toggle groups, segmented controls, or cards is inspiration for layout only.
- No forced interaction states. Hover, active, and focus-visible are reached by
  interacting. States that are props (for example `disabled`) render
  statically.
- No interactive prop controls, generated prop extraction, MDX, Storybook,
  search, or router dependency.
- No hosting or canonical metadata work; CLB-726 still owns that.

## Layout

Each category opens on a grid of component cards. A card shows a live,
non-interactive preview of the component, its name, and a one-line anatomy
summary. Selecting a card expands it into a detail overlay above the grid.

```text
Grid (one per category tab)
┌────────────────────────────────────────────────────────────────────┐
│ [Grey|White|Black]   Foundations Actions Inputs …        View source│
├────────────────────────────────────────────────────────────────────┤
│ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐                  │
│ │   preview    │ │   preview    │ │   preview    │                  │
│ │ Button       │ │ Button Link  │ │ ActionMenu   │                  │
│ │ 6 variants…  │ │ 6 variants…  │ │ 3 tones…     │                  │
│ └──────────────┘ └──────────────┘ └──────────────┘                  │
└────────────────────────────────────────────────────────────────────┘

Detail overlay (expands from the selected card)
┌────────────────────────────────────────────────────────────────────┐
│ Button  Beta                                                  Close │
├──────────────────────────────────────────────┬─────────────────────┤
│ Band label                                   │ Inspector           │
│        specimens on the selected surface     │ summary, import,    │
├──────────────────────────────────────────────┤ example, props,     │
│ Band label                                   │ accessibility       │
└──────────────────────────────────────────────┴─────────────────────┘
```

- **Top bar:** surface control and brand (left), category tabs (center),
  source link (right). Below 1024px the tabs move to a second row.
- **Card grid:** responsive, auto-filling columns. Previews render real
  components but are `inert` and `aria-hidden`; the card's accessible control
  is the button in its heading.
- **Detail overlay:** a native modal `<dialog>` holding the component's bands
  and the inspector. It expands from the selected card's bounds using the
  shared `easingConfigs.general` curve over
  `--base-duration-interaction-standard`, which reduced motion sets to zero.
  Escape or Close returns to the grid with focus on the card that opened it.
  Below 900px the overlay fills the screen and the inspector stacks under the
  bands.

## Categories and components

Categories are top-bar tabs; each holds components, and each component holds
one or more bands. Built only from current exports:

| Tab | Components (bands) |
| --- | --- |
| Foundations | Color, Typography, Links, Focus and press, Consumer override, Icons |
| Actions | Button (default size, icon size, disabled), Button Link, ActionMenu |
| Inputs | Text Input |
| Feedback | Progress Bar, Toast |
| Overlays | Dialog |

Every band renders real components imported from `@calebhill/base`.

## URL model

Hash URLs stay static-host safe:

```text
#/actions                 Actions grid
#/actions/button          Actions grid with the Button overlay open
```

Opening a card pushes a history entry, so Back closes the overlay. Closing an
overlay opened in the lab returns along history; closing one reached by a
deep link replaces the entry with the grid. Keyboard tab moves replace the
entry; tab clicks push one and scroll to the top.

Existing CLB-703 URLs redirect: `#/components/button` resolves to
`#/actions/button`, `#/foundations` to `#/foundations`, and so on. Unknown
locations resolve to `#/foundations`.

## Registry

The typed registry stays narrow and replaces `labDocuments`:

```ts
interface LabBand {
  id: string;
  label: string;         // e.g. "Default size"
  Specimens: ComponentType;
}

interface LabComponent {
  id: string;            // URL segment, unique across categories
  caption: string;       // anatomy summary on the card
  docs: LabComponentDocs;
  Preview: ComponentType;
  bands: LabBand[];
}

interface LabCategory {
  id: string;            // URL segment, e.g. "actions"
  label: string;
  components: LabComponent[];
}
```

The existing `documents/*.tsx` content is split into a preview, specimens
(bands), and docs data. `PropsTable`, `CodeSample`, `AccessibilityNotes`, and
`StatusTag` are reused inside the inspector.

## Surface control

Grey, White, and Black are lab presentation choices, not public tokens:

| Surface | `data-base-theme` | Canvas background |
| --- | --- | --- |
| Grey | `light` | `--base-color-background-subtle` |
| White | `light` | `--base-color-background` |
| Black | `dark` | `--base-color-background` |

The control sets the attribute on the grid surface and the overlay's specimen
surface. The lab chrome (top bar, overlay header, inspector) stays in a fixed
theme so changing the surface does not move
the tool around the reviewer. The last choice persists in `localStorage`,
wrapped in try/catch.

## Inspector

The inspector is the right-hand column of the detail overlay (stacked under
the bands below 900px). It has two views, chosen by the Information toggle in
the overlay header.

### Docs view (Information off)

Specimens are fully interactive, and the inspector shows the component's
summary, status, import statement, example, props, and accessibility notes.
This is what phase 1 shipped.

### Information mode (Information on)

Information mode turns the overlay's specimen surface into an element picker,
like a devtools inspect mode.

```text
Detail overlay, Information on
┌────────────────────────────────────────────────────────────────────┐
│ Button  Beta                              [Information]      Close │
├──────────────────────────────────────────────┬─────────────────────┤
│ Default size                                 │ Element             │
│   button.base-button  120 × 40               │ button "Primary"    │
│   ┌▨▨[  Primary  ]▨▨┐  [Secondary]           │ .base-button …      │
│   └─────────────────┘                        │ Dimensions          │
├──────────────────────────────────────────────┤ Layout · Padding …  │
│ Icon size                                    │                     │
└──────────────────────────────────────────────┴─────────────────────┘
```

**Toggle.** An `aria-pressed` button labelled "Information" sits in the overlay
header before Close. It is off whenever the lab loads, as CLB-796 decided.
Once turned on, it stays on when the reviewer closes the overlay and opens
another card, until it is turned off or the page reloads. It is not part of
the URL. The grid has no toggle: card previews are `inert` thumbnails, not
inspection targets.

**Scope.** Only the overlay's specimen surface is inspectable. The overlay
header, the inspector, band labels, and the grid behind the modal are not.
Everything Information mode draws lives inside the `<dialog>`, because content
outside a modal dialog sits under its backdrop in the top layer.

**Capture layer.** While the mode is on, the band specimens are `inert` and a
transparent capture layer covers the specimen surface:

- Pointer: hover draws a light outline and a tag label
  (`button.base-button`); click selects. Clicking a Button selects it instead
  of activating it.
- Keyboard: the capture layer holds one focusable target per inspectable
  element, in DOM order, each positioned over its element and named "Inspect
  Primary button". Tab order inside the overlay is header (Information,
  Close), capture targets, then inspector. Enter or Space selects.
- Escape clears the selection. With nothing selected, Escape closes the
  overlay as it does today. The overlay handles the dialog's `cancel` event
  to tell the two apart.

**Targets.** An inspectable element is a Base component's root native element,
the one that receives the forwarded ref: `button.base-button`,
`a.base-button`, `input.base-text-input-field`, `.base-progress-bar`,
`.base-toast`, and the ActionMenu trigger. The lab keeps this selector list
next to the catalog, and a test fails if a `base-component:` stylesheet has no
entry. Children such as icons are not separate targets in this pass.
In Foundations, elements carrying `.base-type-*`, `.base-focus-ring`, or
`.base-press` are targets; lab-built color swatches are not.

**Inspector element view.** With nothing selected, the inspector says "Select
an element to see its values" and lists the number of targets in view. With
a selection, it shows:

| Section | Values |
| --- | --- |
| Element | tag, accessible name, Base classes (`.base-*` only) |
| Dimensions | width, height, min-height, box-sizing (rendered px) |
| Layout | display, align-items, justify-content, gap |
| Padding | top, right, bottom, left |
| Margin | top, right, bottom, left |
| Border | width, radius, color |
| Color | text, background |
| Type | font-size, line-height, weight, letter-spacing |

Below 900px, where the inspector otherwise stacks under the bands, the
element view becomes a sheet pinned to the bottom of the overlay while
Information mode is on: at most 45% of the overlay's height, scrolling inside,
so a selection's values stay next to the element. The docs view keeps the
stacked layout.

Values are read from `getComputedStyle` and recomputed when the surface
control changes, since Black switches the theme. Phase 3 adds the token
column to these rows; phase 2 shows the rendered value only.

**Turning it off** removes the capture layer and measurement layer, lifts
`inert`, clears the selection, and returns the docs view.

### Measurement layer

While an element is selected, a lab-owned layer draws on the specimen
surface:

- hatched padding regions and a tinted margin region;
- the gap between flex children;
- a compact label (`Padding 0 / 20 / 0 / 20 px`, `Margin 0 px`) above the
  element, flipped below it when it would leave the surface.

The layer is absolutely positioned inside the scrolling specimen surface, so
it scrolls with the specimens and needs no scroll listener. Geometry comes
from `getBoundingClientRect` relative to the surface, plus computed padding
and margin. It is redrawn by a `ResizeObserver` on the surface and the
selected element, on surface changes, and once the overlay's expand animation
finishes: the panel is scaled while it animates, so rectangles measured then
are wrong. It uses `pointer-events: none` and `aria-hidden`; the inspector is
the accessible representation of the same values. With reduced motion,
selection changes are not animated.

### Live toasts and portals

Toasts from the Toast band render in the overlay's toast host, above the
specimen surface. A small fix lands before phase 2: while toasts are
visible, the specimen surface gets bottom scroll padding equal to the toast
stack's height, so live toasts no longer cover the Toast band's lower buttons
or a selection. Turning Information mode on leaves visible toasts alone;
they are not targets (the static Toast in the band is). Trigger specimens
cannot open their portal surfaces while specimens are `inert`, so open Dialog
and ActionMenu surfaces are inspected through phase 4's static specimens.

### Token resolution (phase 3)

`getComputedStyle` returns resolved values (`20px`), not the `var()` that
produced them. Token annotations therefore come from the CSSOM:

1. Walk `document.styleSheets`, which are same-origin under Vite, and collect
   rules from Base's stylesheet whose selector matches the element
   (`element.matches(rule.selectorText)`).
2. Read the declared value of each inspected property. If it is a `var(--base-*)`
   reference, record the token name and follow `var()` chains to the semantic
   or reference token.
3. Resolve competing declarations by specificity and source order. Ignore
   pseudo-class rules (`:hover`, `:active`, `:focus-visible`) unless the
   element currently matches them.

Each row in the element view then shows the rendered value and, when one
exists, the token that produced it:

```text
Padding right   20px   --base-ref-space-5
Background      #111   --base-color-text-primary
```

This is a deliberate approximation of the cascade, not a reimplementation of
it. When the resolver cannot attribute a value, the inspector shows the
rendered value with no token rather than guessing. The resolver is a pure
function of (element, rule list), so it can be unit tested without a browser
layout engine. Surface attributes (`data-base-theme`) on the specimen surface
are part of what the element matches, so Black resolves to dark tokens.

A useful side effect: the annotations make raw `--base-ref-*` use and
unexplained literal values visible, which supports the `DESIGN.md` section 4
rule that components consume semantic tokens.

## Open surfaces in the detail overlay (phase 4)

Dialog, ActionMenu, and Toast appear twice in their overlays:

- **Trigger specimen:** a button that opens the real portal-rendered component
  exactly as consumers use it.
- **Static specimen:** the open surface rendered inside a band so it can be
  compared and inspected.

Toast already has a static specimen: the Toast band renders the exported
`Toast` in its anatomy stage. Dialog and ActionMenu are modal Radix surfaces
(ActionMenu uses Radix's default modal dropdown and does not expose
`modal`). A permanently open instance inside the detail overlay would trap
focus and fight the overlay's own modal dialog.

Approach: render each static modal specimen in a same-origin `<iframe>`
inside its band, loading a lab-only frame route (`#/frame/dialog`,
`#/frame/action-menu`) with the same stylesheet and the current surface
attribute. Modal behavior stays contained in the frame. Information mode
reaches into the frame document: its targets join the capture layer in DOM
order, and the measurement layer offsets the frame element's rectangles by
the iframe's position on the surface. Phase 3's resolver reads the frame
document's style sheets. A visual replica of the open surface stays
rejected, because it would stop rendering the production component.

The Dialog and ActionMenu cards on the grid currently preview only their
triggers (a button and a small "···" icon). Phase 4 replaces those previews
with the same static frame specimen, scaled to fit the card and `inert`.

## Accessibility

- The skip link is retained and targets the canvas.
- Category tabs use the ARIA tabs pattern (`tablist`, `tab`, `tabpanel`,
  arrow-key movement, roving tabindex).
- The surface control is an `aria-pressed` button group; the Information
  toggle is a single `aria-pressed` button in the overlay header.
- Band labels are headings, so screen-reader heading navigation lists bands.
- Inspector updates are not announced on hover. A selection change updates a
  polite live region inside the overlay with the element name.
- Escape clears a selection before it closes the overlay, and focus stays on
  the capture target that was selected.
- Focus visibility is verified on all three surfaces, including capture
  targets. Lab chrome must not override package focus styles on specimens.
- The measurement layer respects reduced motion (no animated transitions
  between selections).

## Testing

Behavior changes start with failing tests in the existing lab test files:

- `lab-routing.test.tsx`: unchanged by phase 2; Information mode is not in
  the URL.
- `lab-canvas.test.tsx`: the toggle appears only in the overlay header and
  starts off; it stays on across overlays and resets on remount.
- New `lab-information.test.tsx`: the mode makes the specimens `inert` and
  adds one capture target per inspectable element; Tab reaches targets in DOM
  order; Enter selects and fills the element view; Escape clears, then a
  second Escape closes the overlay; turning the mode off restores interaction
  and the docs view; surface changes recompute values.
- A catalog test: every `base-component:` stylesheet has a target selector.
- Phase 3: unit tests for the token resolver against fixture rule lists,
  including `var()` chains, specificity ties, and unmatched pseudo-classes.
- `vitest-axe` on an open overlay with Information mode both off and on.

jsdom has no layout, so measurement-layer geometry is checked in Chromium
during `pnpm lab:dev` review at 1280px and 390px, on all three surfaces.
`pnpm verify` and `pnpm tsc --noEmit` gate each phase.

## Delivery phases

Each phase is a separate PR that leaves the lab shippable.

1. **Canvas shell (CLB-797, done).** Top bar, tabs, surface control, card
   grid, detail overlay with bands and the docs inspector, URL redirects.
2. **Information mode (CLB-798).** Overlay-header toggle, capture layer and
   keyboard targets, element view with computed values, measurement layer.
3. **Token annotations (CLB-799).** CSSOM resolver and the token column in
   the element view.
4. **Static overlays (CLB-800).** Frame route and iframe static specimens for
   Dialog and ActionMenu inside their detail overlays, with Information mode
   reaching into the frame, and the same frames as those cards' previews.

A small lab fix for live toasts covering the Toast band ships before phase 2.

## Resolved decisions

Recorded in CLB-796 and CLB-797:

- Black always means the dark theme.
- Information mode ships in the production `lab:build`, off by default.
- The tab grouping above is accepted as proposed.
- The lab chrome (top bar, overlay header, inspector) stays in a fixed theme
  regardless of the selected surface.
- Components are picked from a card grid and reviewed in a modal detail
  overlay (approved 2026-10-17, shipped in PR 20).

Approved by Caleb on 2026-12-12 for phase 2 onward:

- Below 900px, Information mode pins the element view as a bottom sheet.
- Foundations elements with `.base-type-*`, `.base-focus-ring`, or
  `.base-press` are inspectable; lab swatches are not.
- Live toasts covering the Toast band are fixed in a small PR before phase 2.
- Phase 4's static frames also serve as the Dialog and ActionMenu card
  previews.
- Agentation stays outside the overlay. It sits under the modal's backdrop,
  so it cannot annotate overlay content and cannot conflict with the capture
  layer.

## Open questions

None.
