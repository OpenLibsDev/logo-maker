# Changelog

## 1.1.1

- `logo-maker.css`: `.tpl-name` gets `hyphens: auto`, so a long name under a ready-made logo is hyphenated on a narrow screen by the rules of the page’s language (its `lang` attribute), not cut anywhere in the middle of a word.
- Takes `@openlibsdev/app-kit` 1.2.0 or later (before: 1.0.0 or later).
- Release notes: https://openlibs.dev/en/blog/library-updates-os-1-1-0/#logo-maker

## 1.1.0

- New: `getBackground()`, `printLogo()` and `resetHistory()`; `loadProject(obj, { silent: true })` writes no journal line. SVG text is saved as outlines (font-forge 1.1.0). Fixed: after `loadProject()` a new object could get the `id` of a loaded one, so `deleteLayer()`, `selectLayer()` and the other layer calls acted on another object; the ids from `getLayers()` are now unique. Also new: `drawTemplateThumb(id, canvasEl)` draws the picture of a template into a canvas of the page, so a page that shows templates reads no pixels back from a canvas. A project and each undo step keep the background as its settings (`lmBackground`), with no picture of the artboard.
- The app in the package: its interface (`src/logo-maker_ui.js`, `import { init } from "@openlibsdev/logo-maker/ui"`), its HTML template (`src/logo-maker_tpl.html`), styles and texts in 29 languages, a demo page (`demo/index.html`) and types (`ui.d.ts`). `init({ template })` takes a template of your own. The app is built on [`@openlibsdev/app-kit`](https://github.com/OpenLibsDev/app-kit).
- Release notes: https://openlibs.dev/en/blog/library-updates-1-1-0/#logo-maker

## 1.0.1

- New text (the heading and the slogan) now uses font-forge's default family for the page's language (Zakon Text or DejaVu Sans) instead of a fixed font; requires @openlibsdev/font-forge 1.0.1.

## 1.0.0

First release as a separate package (ES module) on npm and GitHub.

Documentation: https://openlibs.dev/en/lib/logo-maker/
