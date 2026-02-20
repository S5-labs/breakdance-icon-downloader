# Breakdance Icon Download Plugin Research (for standalone plugin)

## Goal
Create a standalone WordPress plugin that adds a download button to Breakdance frontend icons for logged-in admins, and exports SVGs with Breakdance-applied color styling baked into the downloaded file.

This document is based on static review of the local Breakdance codebase.

## What Breakdance actually renders

### 1) Primary icon atom wrapper and markup
Breakdance's core icon atom macro outputs icons inside a wrapper with class `breakdance-icon-atom` and injects the icon SVG from `icon.svgCode`.

Evidence:
- `breakdance/subplugins/breakdance-elements/macros/atom-v1-icon-html.twig:10`
- `breakdance/subplugins/breakdance-elements/macros/atom-v1-icon-html.twig:13`

Key shape:
- Wrapper can be a `<div>` or an `<a>` (when icon has a link).
- The first visible icon is the first SVG child.

Evidence for linked icons:
- `breakdance/subplugins/breakdance-elements/macros/atom-v1-icon-html.twig:7`
- `breakdance/subplugins/breakdance-elements/macros/link.twig:35`

### 2) Gradient defs are emitted as separate hidden SVG siblings
For gradient colors, Breakdance emits another hidden SVG (`.breakdance-icon-atom-svg-gradient`) containing `<defs>` and gradient IDs.

Evidence:
- `breakdance/subplugins/breakdance-elements/macros/atom-v1-icon-html.twig:20`
- `breakdance/subplugins/breakdance-elements/macros/atom-v1-icon-html.twig:28`
- `breakdance/subplugins/breakdance-elements/macros/color.twig:44`

Impact:
- If you export only the main icon SVG without copying gradient defs into it, any `fill: url(#...)` will break.

### 3) Base/default icon sizing and color model
Breakdance base CSS for icon atoms applies:
- `width/height: 1em`
- default fill/stroke from CSS variable (`--bde-brand-primary-color`)
- transform from CSS variable (`--eeiTransform`)

Evidence:
- `breakdance/plugin/elements/atom-default-css/atom-default-css.css.twig:75`
- `breakdance/plugin/elements/atom-default-css/atom-default-css.css.twig:80`

### 4) Icon color and wrapper style overrides are CSS-driven
Icon atom CSS macro controls:
- icon size (font-size)
- optional background/padding/border for solid/outline styles
- icon fill via `svg:first-child`
- hover color/background/border

Evidence:
- `breakdance/subplugins/breakdance-elements/macros/atom-v1-icon-css.twig:10`
- `breakdance/subplugins/breakdance-elements/macros/atom-v1-icon-css.twig:43`
- `breakdance/subplugins/breakdance-elements/macros/atom-v1-icon-css.twig:60`
- `breakdance/subplugins/breakdance-elements/macros/atom-v1-icon-css.twig:65`

### 5) Breakdance frontend has a root `.breakdance` wrapper
Rendered frontend content is wrapped with `.breakdance` (when theme is not disabled).

Evidence:
- `breakdance/plugin/render/renderer.php:132`

### 6) Node-specific class pattern exists and is stable
Each rendered element gets a class like:
`{baseClass}-{postId}-{nodeId}`
(with optional repeater suffix)

Evidence:
- `breakdance/plugin/elements/elements-helpers.php:102`

Impact:
- You can use this to generate deterministic filenames when available.

## Where icon atom is used
Core atom macro usage is confirmed in:
- `breakdance/subplugins/breakdance-elements/elements/Icon/html.twig:1`
- `breakdance/subplugins/breakdance-elements/elements/Icon_Box/html.twig:1`
- `breakdance/subplugins/breakdance-elements/elements/Stats_Grid/html.twig:94`
- `breakdance/subplugins/breakdance-elements/elements/Post_Meta/ssr.php:58`

## Important scope note
Breakdance also renders many icons as raw `svgCode` not wrapped in `breakdance-icon-atom` (e.g., social icons, icon list, accordion/tab controls, etc.).

Examples:
- `breakdance/subplugins/breakdance-elements/elements/Icon_List/html.twig`
- `breakdance/subplugins/breakdance-elements/elements/Social_Icons/html.twig`

If you want maximum reliability for v1, scope to `breakdance-icon-atom` first.

## Recommended v1 selector strategy

Primary targets:
- wrapper: `.breakdance .breakdance-icon-atom`
- icon SVG within wrapper: `:scope > svg:not(.breakdance-icon-atom-svg-gradient)` first match

Exclude:
- `.breakdance-icon-atom-svg-gradient`
- wrappers already processed (add your own marker class/data attr)

## Standalone plugin architecture (fresh project)

## PHP (WordPress)
Single plugin bootstrap file should:
1. `add_action('wp_enqueue_scripts', ...)`
2. Gate to frontend admins only:
   - `!is_admin()`
   - `is_user_logged_in()`
   - `current_user_can('manage_options')` (or chosen capability)
3. Enqueue:
   - `assets/icon-download.js`
   - `assets/icon-download.css`
4. Pass config via `wp_localize_script`:
   - selector(s)
   - button label
   - filename prefix

No Breakdance PHP hooks are required for v1.

## JS runtime responsibilities

### A) Discover icons
- Query `.breakdance .breakdance-icon-atom`.
- For each wrapper, get first non-gradient direct SVG.

### B) Inject UI button
- Add a small download button per wrapper.
- Use absolute-positioned button inside wrapper or nearby sibling.
- Avoid blocking icon clicks:
  - keep wrapper pointer behavior intact
  - stop propagation only on button click

### C) Observe dynamic DOM changes
Use `MutationObserver` on `document.body` to handle:
- popup content inserted later
- loop/accordion/tab content rendered after load

### D) Export algorithm (style baking)
On click:
1. Clone source SVG deeply.
2. Remove any script/event-handler attrs from clone.
3. Resolve computed style and bake:
   - At minimum for SVG root + shape nodes (`path`, `circle`, `rect`, `polygon`, `line`, `polyline`, `ellipse`, `g`).
   - Write explicit `fill`, `stroke`, `stroke-width`, `opacity` where effective.
4. Gradient handling:
   - If computed/inline style uses `url(#...)`, copy matching gradient defs from sibling `.breakdance-icon-atom-svg-gradient defs` into cloned SVG's `<defs>`.
5. Preserve geometry metadata:
   - keep `viewBox`
   - set `xmlns` if absent
   - optional: set `width`/`height` from rendered box
6. Serialize XML and download via `Blob` + temporary `<a download>`.

### E) Filename strategy
Use first available source:
1. closest class matching node class pattern `*-<postId>-<nodeId>`
2. fallback `breakdance-icon-<index>.svg`

## Hover-state behavior decision
Breakdance hover colors exist (`color_hover`, etc.). Export should capture current visible state at click time.

Consequence:
- If user clicks while hover style is active, exported color may be hover color.

If undesired, normalize by temporarily clearing `:hover` effects before style capture.

## Solid/outline style decision
Icon atom can include wrapper background/border/padding (solid/outline) as CSS on wrapper, not inside SVG.

Evidence:
- `breakdance/subplugins/breakdance-elements/macros/atom-v1-icon-css.twig:12`
- `breakdance/subplugins/breakdance-elements/macros/atom-v1-icon-css.twig:43`

Decide one of two modes:
1. `icon-only` (v1 recommended): export only vector icon color style.
2. `icon-with-container`: synthesize a background/border shape in exported SVG to mimic wrapper style.

## Extended coverage (optional after v1)
To support non-atom icon outputs, add additional selectors per element family, e.g.:
- `.bde-icon-list__icon > svg` (uses `currentColor` model)
  - see `breakdance/subplugins/breakdance-elements/elements/Icon_List/default.css:35`
- `.bde-social-icons__icon-wrapper svg` (direct fill css)
  - see `breakdance/subplugins/breakdance-elements/elements/Social_Icons/css.twig:38`

This should be phase 2 due selector sprawl and varied wrapper behavior.

## Security and safety requirements
- Never execute SVG script payloads.
- Strip `<script>` nodes and any `on*` attributes before serialization.
- Keep all logic client-side; no upload endpoint needed.

## Performance requirements
- Debounce observer processing.
- Mark processed wrappers with `data-bd-icon-download-ready="1"`.
- Avoid full-page rescans on every mutation; process added nodes only.

## Verification checklist

### Functional
1. Button appears only for admin users on frontend.
2. Button does not appear for logged-out users.
3. Button does not appear in wp-admin screens.
4. Downloaded file opens as valid SVG.

### Styling accuracy
1. Solid color icon exports with exact rendered color.
2. Gradient icon exports keep gradient appearance.
3. Icon with rotation/nudge remains visually correct.
4. Hover-state behavior matches intended policy.

### Coverage
1. Works on Icon element (`bde-icon`).
2. Works on Icon Box.
3. Works on Stats Grid icon atom.
4. Works on Post Meta icon atom.

## Implementation order for fresh repo
1. Scaffold plugin bootstrap + enqueue gating.
2. Implement icon atom discovery + button injection.
3. Implement SVG clone + color bake for solid colors.
4. Add gradient-def import.
5. Add mutation observer + de-dupe markers.
6. Add filename strategy + final QA matrix.

## Non-requirements for v1
- No Breakdance builder integration needed.
- No Breakdance database/API access needed.
- No server-side SVG processing required.

