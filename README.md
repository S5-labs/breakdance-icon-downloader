# Breakdance Icon Downloader

Standalone WordPress plugin that adds frontend icon download tools to Breakdance icon atoms for logged-in admins.

## Features
- Admin bar toggle to enable or disable the icon tools.
- Downloadable icon outlines when tools are enabled.
- Hover actions on icons:
  - Download icon: instant SVG download with rendered styles baked in.
  - Pencil icon: opens an export modal.
- Export modal options:
  - Color picker (defaults to current Breakdance-rendered icon color)
  - File format: SVG or PNG
  - PNG sizes: rendered size, common presets, or custom resolution (`WIDTHxHEIGHT`)

## Files
- `breakdance-icon-downloader.php` plugin bootstrap
- `assets/js/icon-download.js` frontend exporter
- `assets/css/icon-download.css` button styles
- `breakdance-icon-download-plugin-research.md` implementation research notes

## Install
1. Copy this folder into `wp-content/plugins/`.
2. Activate **Breakdance Icon Downloader** in wp-admin.
3. Visit a Breakdance frontend page while logged in as an admin.
