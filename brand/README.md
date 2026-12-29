# Rent Alert brand kit

The mark is a home with a kente-gold notification badge cut into its roof corner, and a warm, lit doorway: a home is calling you. Every file here comes from one set of vector shapes, so all sizes match exactly.

## Which file to use

| Need | File |
|---|---|
| Logo on a light background (website, documents, print) | `svg/rent-alert-logo-horizontal.svg` or `png/logo/rent-alert-logo-horizontal-*w.png` |
| Logo on a dark or photo background | `svg/rent-alert-logo-horizontal-on-dark.svg` |
| Square spaces (posters, store listing graphics) | `svg/rent-alert-logo-stacked.svg` |
| Mark only | `svg/rent-alert-mark.svg`, `-on-dark`, `-black`, `-white` (PNG versions in `png/mark/`) |
| App icon master | `svg/rent-alert-app-icon.svg`, `png/app-icon/ios/app-icon-1024.png` |
| Google Play store icon (512 × 512) | `png/app-icon/play-store-512.png` |
| Social profile picture | `social/rent-alert-avatar-800.png` |
| Link preview (Open Graph / WhatsApp) | `social/rent-alert-og-1200x630.png` |
| Website favicons | everything in `favicon/` |

The mobile app's own icons (`apps/mobile/assets/`) are generated from the same shapes: `icon.png`, the Android adaptive icon layers, the themed (monochrome) icon, light and dark splash icons, and the Android notification icon.

## Website favicons

Copy `favicon/` to the site root and add:

```html
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#B84F2A">
```

## Colours

| Name | Hex | Used for |
|---|---|---|
| Laterite | `#B84F2A` | House, app icon background |
| Kente Gold | `#F2B33D` | Badge on dark and laterite backgrounds |
| Kente Gold, deep | `#E0981C` | Badge on light backgrounds |
| Shea | `#F7F2EA` | House on dark backgrounds, light page background |
| Charcoal | `#1C1915` | Wordmark on light backgrounds |
| Indigo Night | `#161C2E` | Dark backgrounds |

Wordmark: Bricolage Grotesque ExtraBold, tracking −2%, outlined in the SVGs so no font is needed.

## Rules

- Clear space: at least one badge-width on every side.
- Smallest sizes: 16 px for the favicon (it drops the door), 24 px everywhere else.
- Keep the badge gold and the house laterite or shea. Don't stretch, rotate, outline or add glows.
- The gap around the badge is part of the mark. On photos, place the logo on a solid panel.

## Regenerating

The kit is produced by a script that renders the vector shapes to every size (`@resvg/resvg-js` for PNG, `opentype.js` to outline the wordmark). If the mark changes, regenerate all files together so they stay identical.
