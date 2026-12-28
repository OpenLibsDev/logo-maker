# Logo maker

[![npm](https://img.shields.io/npm/v/@openlibsdev/logo-maker?label=npm&color=0d6efd)](https://www.npmjs.com/package/@openlibsdev/logo-maker) [![CI](https://github.com/OpenLibsDev/logo-maker/actions/workflows/ci.yml/badge.svg)](https://github.com/OpenLibsDev/logo-maker/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-198754)](https://github.com/OpenLibsDev/logo-maker/blob/main/LICENSE) [![Texts in 29 languages](https://img.shields.io/badge/texts-29_languages-6f42c1)](https://openlibs.dev/en/lib/logo-maker/)

**Logo editor engine on Fabric.js: text, curved text, shapes, 200 000+ icons, templates, gradients and patterns, layers, undo, export to SVG, PNG, PDF and ZIP with all sizes.**

[Live app](https://openlibs.dev/en/app/logo-maker/) · [Documentation](https://openlibs.dev/en/lib/logo-maker/) · [Demo page](demo/index.html) · [npm](https://www.npmjs.com/package/@openlibsdev/logo-maker) · [All OpenLibs libraries](https://openlibs.dev/en/lib/)

<a href="https://openlibs.dev/en/app/logo-maker/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/OpenLibsDev/logo-maker/main/.github/screenshots/dark.png">
    <img src="https://raw.githubusercontent.com/OpenLibsDev/logo-maker/main/.github/screenshots/light.png" alt="Logo maker: the app" width="880">
  </picture>
</a>

`@openlibsdev/logo-maker` is the code of the free [Logo maker](https://openlibs.dev/en/app/logo-maker/) app on OpenLibs, in two parts:

- **the library** — `import LogoMaker from "@openlibsdev/logo-maker"`: an ES module with no interface and no texts, for your own UI;
- **the app** — `import { init } from "@openlibsdev/logo-maker/ui"`: the same app as on openlibs.dev, with its HTML template, styles, texts in 29 languages and a light and a dark theme, built on [App-Kit](https://github.com/OpenLibsDev/app-kit).

It runs in the browser: files are processed on the device and are not uploaded anywhere. Free, no sign-up.

**Documentation in 29 languages:** [العربية](https://openlibs.dev/ar/lib/logo-maker/) · [བོད་ཡིག](https://openlibs.dev/bo/lib/logo-maker/) · [Català](https://openlibs.dev/ca/lib/logo-maker/) · [Čeština](https://openlibs.dev/cs/lib/logo-maker/) · [Deutsch](https://openlibs.dev/de/lib/logo-maker/) · [English](https://openlibs.dev/en/lib/logo-maker/) · [Español](https://openlibs.dev/es/lib/logo-maker/) · [Euskara](https://openlibs.dev/eu/lib/logo-maker/) · [فارسی](https://openlibs.dev/fa/lib/logo-maker/) · [Français](https://openlibs.dev/fr/lib/logo-maker/) · [עברית](https://openlibs.dev/he/lib/logo-maker/) · [हिन्दी](https://openlibs.dev/hi/lib/logo-maker/) · [Hrvatski](https://openlibs.dev/hr/lib/logo-maker/) · [Magyar](https://openlibs.dev/hu/lib/logo-maker/) · [Bahasa Indonesia](https://openlibs.dev/id/lib/logo-maker/) · [Íslenska](https://openlibs.dev/is/lib/logo-maker/) · [Italiano](https://openlibs.dev/it/lib/logo-maker/) · [日本語](https://openlibs.dev/ja/lib/logo-maker/) · [한국어](https://openlibs.dev/ko/lib/logo-maker/) · [Polski](https://openlibs.dev/pl/lib/logo-maker/) · [Português](https://openlibs.dev/pt/lib/logo-maker/) · [Português (Brasil)](https://openlibs.dev/pt-BR/lib/logo-maker/) · [Română](https://openlibs.dev/ro/lib/logo-maker/) · [Русский](https://openlibs.dev/ru/lib/logo-maker/) · [Shqip](https://openlibs.dev/sq/lib/logo-maker/) · [Türkçe](https://openlibs.dev/tr/lib/logo-maker/) · [Українська](https://openlibs.dev/uk/lib/logo-maker/) · [简体中文](https://openlibs.dev/zh-Hans/lib/logo-maker/) · [繁體中文](https://openlibs.dev/zh-Hant/lib/logo-maker/)

## Install

```sh
npm install @openlibsdev/logo-maker
```

The app also needs `@openlibsdev/app-kit` and `bootstrap`:

```sh
npm install @openlibsdev/app-kit bootstrap
```

Or install nothing: the import maps below load everything from jsDelivr.

## The library

```js
import LogoMaker from "@openlibsdev/logo-maker";

const canvas = document.body.appendChild(document.createElement("canvas"));
LogoMaker.init({ canvas });
LogoMaker.setCanvasSize(512, 512);
LogoMaker.addHeading();
LogoMaker.setText("ACME");
const svg = LogoMaker.exportSVG(512);
```

Without a build step:

```html
<script type="module">
  import LogoMaker from "https://cdn.jsdelivr.net/npm/@openlibsdev/logo-maker@1.1.0/+esm";
</script>
```

### Files loaded at run time

Some files are loaded only when they are needed (`@imagemagick/magick-wasm`, `@imagemagick/magick-wasm/magick.wasm`, `dejavu-fonts/`, `google-fonts/`, `iconify-api/`, `imagetracerjs`, `jspdf`). The library finds them through the page's import map, so add these entries (or point them at your own copies):

```html
<script type="importmap">
{
  "imports": {
    "@imagemagick/magick-wasm": "https://cdn.jsdelivr.net/npm/@imagemagick/magick-wasm@0.0.35/dist/index.js",
    "@imagemagick/magick-wasm/magick.wasm": "https://cdn.jsdelivr.net/npm/@imagemagick/magick-wasm@0.0.35/dist/magick.wasm",
    "dejavu-fonts/": "https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf/",
    "google-fonts/": "https://fonts.googleapis.com/",
    "iconify-api/": "https://api.iconify.design/",
    "imagetracerjs": "https://cdn.jsdelivr.net/npm/imagetracerjs@1.2.6/+esm",
    "jspdf": "https://cdn.jsdelivr.net/npm/jspdf@4.2.1/+esm"
  }
}
</script>
```

### API

- `LogoMaker.APP` — Name and version of the library: {name, version}.
- `LogoMaker.addCurvedText()` — Adds text along an arc.
- `LogoMaker.addFont(file)` — Adds a font from a file (TTF, OTF, WOFF, WOFF2) and puts it on the selected text; resolves to the family name.
- `LogoMaker.addHeading()` — Adds a heading.
- `LogoMaker.addIcon(opts)` — Adds an icon.
- `LogoMaker.addImageFromDataURL(dataUrl)` — Adds a picture from a data URL in the middle of the logo; resolves to the new object.
- `LogoMaker.addShape(type)` — Adds a shape.
- `LogoMaker.addStyledIcon(o)` — Adds an icon on a background shape (circle, square, …) as one badge: {name, lib, ic, bg, bgColor, size, …}.
- `LogoMaker.addText()` — Adds text.
- `LogoMaker.alignCanvas(dir)` — Aligns the selected object to the logo: left, right, top, bottom, center horizontally or vertically.
- `LogoMaker.applyTemplate(id)` — Applies a template.
- `LogoMaker.bringForward()` — Moves the selected object one layer up.
- `LogoMaker.centerH()` — Centers the selected object horizontally on the logo.
- `LogoMaker.centerV()` — Centers the selected object vertically on the logo.
- `LogoMaker.clearCanvas()` — Removes everything from the logo and resets the background.
- `LogoMaker.composeVariant(kind)` — Preview picture of the logo as current, transparent, on white, on dark or as a round avatar; resolves to an image URL.
- `LogoMaker.copyStyle()` — Remembers the look of the selected object (fill, stroke, opacity, shadow, font); false when nothing is selected.
- `LogoMaker.deleteActive()` — Deletes the selected objects.
- `LogoMaker.deleteLayer(id)` — Deletes the layer with this id.
- `LogoMaker.drawTemplateThumb(id, canvasEl)` — Draws the small picture of a template into a <canvas> of the page (its width and height are the pixels); nothing is read back from the canvas. Resolves to the canvas.
- `LogoMaker.duplicate()` — Adds a copy of the selected object, slightly moved.
- `LogoMaker.ensureIconData(prefix)` — Loads the names and drawings of an icon set (or of every set without an argument); resolves when they are there.
- `LogoMaker.exportBlob(size, transparent, mime, quality)` — Logo as a file in any format.
- `LogoMaker.exportPDFBlob()` — The logo as a PDF of its own size; resolves to a Blob.
- `LogoMaker.exportPNG(size, transparent)` — Logo as a PNG data URL.
- `LogoMaker.exportSVG(size)` — The logo as a real vector SVG (a Promise of the markup): the background as SVG shapes, the text as outlines of the font's glyphs.
- `LogoMaker.exportZipBlob()` — ZIP with all sizes and formats.
- `LogoMaker.findNamedColor(text, lang)` — Finds a named color by its name in the given language ("dark blue" → #00008b).
- `LogoMaker.fit()` — Zooms so the whole logo fits in the editor.
- `LogoMaker.fitToScreen()` — Resizes the editor to its box and fits the logo again.
- `LogoMaker.flipH()` — Mirrors the selected objects left to right.
- `LogoMaker.flipV()` — Mirrors the selected objects top to bottom.
- `LogoMaker.fonts()` — Font families that can be used: the built-in ones and those added.
- `LogoMaker.getBackground()` — The current background, as setBackground took it (an ImageForge.Background description).
- `LogoMaker.getLayers()` — Lists the layers.
- `LogoMaker.getSelection()` — What is selected and how it looks (text, font, fill, stroke, shadow, badge colors, …), for filling in the panels; {has:false} when nothing is.
- `LogoMaker.getSize()` — Size of the logo in pixels: {w, h}.
- `LogoMaker.getView()` — Zoom and position of the view: {zoom, baseZoom, vpt, W, H, percent}.
- `LogoMaker.gradTypes()` — Gradient types: linear, radial, conic, mesh.
- `LogoMaker.group()` — Groups the selected objects into one.
- `LogoMaker.has(k)` — Whether the loaded interface language has a text for this key.
- `LogoMaker.iconCategories()` — Ids of the icon categories (for the category filter).
- `LogoMaker.iconList({ lib, faStyle, category, filter })` — Names of the icons of a set, filtered by category and search text: {lib, faStyle, category, filter}.
- `LogoMaker.iconPrefix(lib, style)` — Icon set prefix for a library and style (Font Awesome solid, regular, brands).
- `LogoMaker.iconSvg(prefix, name, color)` — An icon of a loaded set as SVG markup in a color; null when it is not there.
- `LogoMaker.iconsLoaded(prefix)` — Whether an icon set (or every set without an argument) is loaded.
- `LogoMaker.init(opts)` — Starts the editor on a <canvas>: {canvas, container, localeBase}.
- `LogoMaker.isEditing()` — Whether a text is being typed in right now.
- `LogoMaker.langs()` — Codes of the interface languages there are.
- `LogoMaker.layerBackward(id)` — Moves the layer with this id one step down.
- `LogoMaker.layerForward(id)` — Moves the layer with this id one step up.
- `LogoMaker.listExportFormats()` — Image formats the logo can be saved in.
- `LogoMaker.listNamedColors(lang)` — Lists the named colors with their names in the given language.
- `LogoMaker.loadProject(obj, opts)` — Opens a project made by projectJSON(); {silent: true} writes no Journal line. Resolves when it is on the canvas.
- `LogoMaker.locale()` — Code of the interface language loaded now.
- `LogoMaker.log(msg, type)` — Adds a line to the log (type "err" for an error) and sends it with the "log" event.
- `LogoMaker.logs()` — Lines of the log (the last 500).
- `LogoMaker.makeStylish(opts)` — Puts the selected object on a background shape as a badge ({bgType, bgColor, strokeW, strokeColor}); false when there is no single object.
- `LogoMaker.mimeFor(format)` — MIME type of an image format ("PNG" → "image/png").
- `LogoMaker.mirror()` — Adds a mirrored copy of the selected object to its right.
- `LogoMaker.namedColorTexts(lang)` — Labels of the color field in the given language (the texts of the color picker), English for a missing language.
- `LogoMaker.namedGrads()` — Ready gradients with their names.
- `LogoMaker.off(ev, cb)` — Stops calling a function for an event.
- `LogoMaker.on(ev, cb)` — Subscribes to an event (selection, change, …).
- `LogoMaker.pasteStyle()` — Gives the selected objects the look remembered with copyStyle.
- `LogoMaker.patterns()` — Ids of the background patterns.
- `LogoMaker.previewKinds()` — Preview variants for composeVariant, with the text key of each name.
- `LogoMaker.printLogo(opts)` — Opens the browser's print dialog with the logo, twice its size, on its background over white paper ("Save as PDF" is there too); {title} is the printed document's name. Resolves when the dialog closes.
- `LogoMaker.projectJSON()` — Project as JSON.
- `LogoMaker.redo()` — Redo.
- `LogoMaker.renameLayer(id, name)` — Renames the layer with this id.
- `LogoMaker.resetHistory()` — Makes the current logo the start of the history: nothing to undo yet (for a page that has just put in its first content).
- `LogoMaker.rtl()` — Interface languages written right to left.
- `LogoMaker.selectLayer(id)` — Selects the layer with this id.
- `LogoMaker.sendBackwards()` — Moves the selected object one layer down.
- `LogoMaker.setAngle(deg)` — Rotates the selected objects to an angle in degrees.
- `LogoMaker.setBackground(config)` — Background: color, gradient, pattern.
- `LogoMaker.setBadgeBgColor(color)` — Color of the background shape of the selected badge.
- `LogoMaker.setBadgeBgPaint(def)` — Gradient or pattern of the background shape of the selected badge.
- `LogoMaker.setBadgeIconColor(color)` — Color of the icon of the selected badge.
- `LogoMaker.setBadgeIconPaint(def)` — Gradient or pattern of the icon of the selected badge.
- `LogoMaker.setCanvasSize(w, h)` — Sets the logo size.
- `LogoMaker.setCharSpacing(v)` — Letter spacing of the selected texts (thousandths of the font size).
- `LogoMaker.setDark(dark)` — Dark or light editor background around the logo.
- `LogoMaker.setFillColor(color)` — Fill color of the selection.
- `LogoMaker.setFillPaint(def)` — Fills the selected objects with a gradient or pattern.
- `LogoMaker.setFont(fam)` — Font of the selected text.
- `LogoMaker.setFontSize(v)` — Font size of the selected texts.
- `LogoMaker.setLineHeight(v)` — Line height of the selected texts.
- `LogoMaker.setLocale(code)` — Loads an interface language; the page re-applies its texts on the "locale" event.
- `LogoMaker.setOpacity(pct)` — Opacity of the selected objects in percent.
- `LogoMaker.setShadow(s)` — Shadow of the selected objects ({on, color, blur, x, y}); without it the shadow is removed.
- `LogoMaker.setStrokeColor(color)` — Outline color of the selected objects.
- `LogoMaker.setStrokePaint(def)` — Outline of the selected objects with a gradient or pattern.
- `LogoMaker.setStrokeWidth(v)` — Outline width of the selected objects.
- `LogoMaker.setText(val)` — Changes the text of the selected object.
- `LogoMaker.setTextAlign(align)` — Text alignment of the selected texts: left, center, right, justify.
- `LogoMaker.setUrls(o)` — Sets where icon sets are loaded from: {iconSets, iconify}.
- `LogoMaker.styledIcons()` — Ready icon badges for addStyledIcon.
- `LogoMaker.templateThumb(id)` — Small picture of a template for the template menu; resolves to an image URL.
- `LogoMaker.templates()` — Lists the templates.
- `LogoMaker.textFontData` — Data for a text and font block: the font list, loading a font style, adding a font file, the block's labels in a language and the default values.
- `LogoMaker.toggleBold()` — Switches bold on or off for the selected texts.
- `LogoMaker.toggleItalic()` — Switches italic on or off for the selected texts.
- `LogoMaker.toggleLayerLock(id)` — Locks or unlocks the layer with this id (a locked one cannot be moved or selected on the logo).
- `LogoMaker.toggleUnderline()` — Switches underline on or off for the selected texts.
- `LogoMaker.tr(key, vars)` — Text of a key in the loaded interface language, with {name} placeholders filled in.
- `LogoMaker.undo()` — Undo.
- `LogoMaker.ungroup()` — Splits the selected group back into its objects.
- `LogoMaker.zoomIn()` — Zooms in by a quarter.
- `LogoMaker.zoomOut()` — Zooms out by a quarter.

The full reference, in 29 languages: https://openlibs.dev/en/lib/logo-maker/ · TypeScript types: `index.d.ts`.

## React, Vue and Svelte

Ready components, one file each: they draw when they mount, follow new props and clean up when they unmount.

- React 18 and 19: [`examples/react/LogoEditor.jsx`](https://github.com/OpenLibsDev/logo-maker/blob/main/examples/react/LogoEditor.jsx)
- Vue 3 (`<script setup>`): [`examples/vue/LogoEditor.vue`](https://github.com/OpenLibsDev/logo-maker/blob/main/examples/vue/LogoEditor.vue)
- Svelte 5 (runes): [`examples/svelte/LogoEditor.svelte`](https://github.com/OpenLibsDev/logo-maker/blob/main/examples/svelte/LogoEditor.svelte)

Install the library with npm, and give the page the import map of the files it loads at run time (above). With server rendering (Next.js, Nuxt, SvelteKit), show the component only in the browser. On the [documentation page](https://openlibs.dev/en/lib/logo-maker/#usage) each one opens as a ready Vite project on StackBlitz.

## The app

The whole app in a page of yours: Bootstrap 5.3 for the look, an import map for the modules, an element where the app goes.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Logo maker</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/css/bootstrap.min.css">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
  <script type="importmap">
  {
    "imports": {
      "@openlibsdev/logo-maker": "https://cdn.jsdelivr.net/npm/@openlibsdev/logo-maker@1.1.0/src/logo-maker.js",
      "@openlibsdev/logo-maker/ui": "https://cdn.jsdelivr.net/npm/@openlibsdev/logo-maker@1.1.0/src/logo-maker_ui.js",
      "@openlibsdev/logo-maker/": "https://cdn.jsdelivr.net/npm/@openlibsdev/logo-maker@1.1.0/",
      "@openlibsdev/font-forge": "https://cdn.jsdelivr.net/npm/@openlibsdev/font-forge@1.1.0/src/font-forge.js",
      "@openlibsdev/font-forge/ui": "https://cdn.jsdelivr.net/npm/@openlibsdev/font-forge@1.1.0/src/font-forge_ui.js",
      "@openlibsdev/font-forge/": "https://cdn.jsdelivr.net/npm/@openlibsdev/font-forge@1.1.0/",
      "@openlibsdev/image-forge": "https://cdn.jsdelivr.net/npm/@openlibsdev/image-forge@1.1.0/src/image-forge.js",
      "@openlibsdev/image-forge/ui": "https://cdn.jsdelivr.net/npm/@openlibsdev/image-forge@1.1.0/src/image-forge_ui.js",
      "@openlibsdev/image-forge/": "https://cdn.jsdelivr.net/npm/@openlibsdev/image-forge@1.1.0/",
      "@openlibsdev/app-kit": "https://cdn.jsdelivr.net/npm/@openlibsdev/app-kit@1.0.0/src/app-kit/app-kit.js",
      "@openlibsdev/app-kit/shared/": "https://cdn.jsdelivr.net/npm/@openlibsdev/app-kit@1.0.0/src/shared/",
      "@openlibsdev/text-to-speech": "https://cdn.jsdelivr.net/npm/@openlibsdev/text-to-speech@1.0.0/src/text-to-speech.js",
      "@openlibsdev/text-to-speech/ui": "https://cdn.jsdelivr.net/npm/@openlibsdev/text-to-speech@1.0.0/src/text-to-speech_ui.js",
      "@openlibsdev/text-to-speech/": "https://cdn.jsdelivr.net/npm/@openlibsdev/text-to-speech@1.0.0/",
      "@imagemagick/magick-wasm": "https://cdn.jsdelivr.net/npm/@imagemagick/magick-wasm@0.0.35/dist/index.js",
      "@imagemagick/magick-wasm/magick.wasm": "https://cdn.jsdelivr.net/npm/@imagemagick/magick-wasm@0.0.35/dist/magick.wasm",
      "@popperjs/core": "https://cdn.jsdelivr.net/npm/@popperjs/core@2.11.8/+esm",
      "@simonwep/pickr": "https://cdn.jsdelivr.net/npm/@simonwep/pickr@1.10.2/dist/pickr.min.mjs",
      "@simonwep/pickr/dist/themes/classic.min.css": "https://cdn.jsdelivr.net/npm/@simonwep/pickr@1.10.2/dist/themes/classic.min.css",
      "bootstrap": "https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/js/bootstrap.esm.min.js",
      "dejavu-fonts/": "https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf/",
      "fabric": "https://esm.sh/fabric@5.3.0",
      "google-fonts/": "https://fonts.googleapis.com/",
      "harfbuzzjs": "https://cdn.jsdelivr.net/npm/harfbuzzjs@1.6.4/dist/index.mjs",
      "iconify-api/": "https://api.iconify.design/",
      "iconify-icon": "https://esm.sh/iconify-icon@2.1.0",
      "imagetracerjs": "https://cdn.jsdelivr.net/npm/imagetracerjs@1.2.6/+esm",
      "jspdf": "https://cdn.jsdelivr.net/npm/jspdf@4.2.1/+esm",
      "jszip": "https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm"
    }
  }
  </script>
</head>
<body>
  <main class="container py-3">
    <div data-ol-mount></div>
  </main>
  <script type="module">
    import { init } from "@openlibsdev/logo-maker/ui";
    const app = await init({ lang: "en" });
  </script>
</body>
</html>
```

`init(options)` builds the app and resolves with it (`App` in `ui.d.ts`):

- `lang` — the language of its texts, one of the 29 below; `"en"` by default;
- `mount` — where it goes: an element or a CSS selector; by default the element with `data-ol-mount`, else the end of `<body>`;
- `template` — the address of your own template (see below).

The running app: `app.setLang("de")`, `app.log("ok", "Done")`, `app.project()` (the project as an object), `app.exportProject()`, `app.openProject(data)`, `app.t(key)` …

### Language and theme

The texts come in 29 languages: `ar`, `bo`, `ca`, `cs`, `de`, `en`, `es`, `eu`, `fa`, `fr`, `he`, `hi`, `hr`, `hu`, `id`, `is`, `it`, `ja`, `ko`, `pl`, `pt`, `pt-BR`, `ro`, `ru`, `sq`, `tr`, `uk`, `zh-Hans`, `zh-Hant`. Switch without a reload with `app.setLang(code)` or with the event the OpenLibs apps listen to:

```js
document.dispatchEvent(new CustomEvent("app:lang", { detail: { code: "de" } }));
```

The app sets `<html lang dir>`: Arabic, Hebrew and Persian go right to left.

The light or dark look is Bootstrap's `data-bs-theme` on `<html>`. After you switch it, tell the app, so that what it draws itself (canvases, previews) follows:

```js
document.documentElement.setAttribute("data-bs-theme", "dark");
document.dispatchEvent(new CustomEvent("app:theme", { detail: { mode: "dark", dark: true } }));
```

### The template

The app's markup is `src/logo-maker_tpl.html`: blocks (`<template data-block="name">`) that go into App-Kit's frame — the title bar, the toolbar, the "Settings" and "Result" cards, the windows. Its texts are keys (`data-i18n="key"`), filled from `src/locales/<lang>.json`.

- **One block of your own**: put `<template data-block="name">…</template>` into your page; the app takes it instead of its own.
- **A template of your own**: copy `src/logo-maker_tpl.html`, change it, and pass its address: `init({ template: "/my/logo-maker_tpl.html" })`.
- **Only some blocks**: a template that builds on this one gives only the blocks it changes: `<template data-extends="@openlibsdev/logo-maker/src/logo-maker_tpl.html"></template>` and then its blocks (the address is found through the import map).

Keep the `id` and `data-*` attributes the code uses; the classes and the layout are yours. The common styles are `src/shared/layout.css` of App-Kit (linked by the app when the page does not), its own are in `src/logo-maker.css`.

### Working offline

The toolbar gets an **Offline** button: it keeps the app and everything it needs on the device, so the app opens and works without the network. It needs one file on your site, App-Kit's service worker: copy `src/app-kit/offline-worker.js` of `@openlibsdev/app-kit` next to your page as `sw.js` and register it there:

```html
<script>
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js");
</script>
```

Without it there is no button, so a page never shows one that cannot work. The worker serves only the files the button kept (your site's files from the network first, so an update is never mixed with old code; the kept copy only without the network); every other request of your site goes to the network as before. The button's texts come in the 29 languages.

### Demo

`demo/index.html` is a page with the app, a light / dark switch and a language menu. Serve the package folder and open it:

```sh
npx serve .
# then http://localhost:3000/demo/
```

It loads the package's own files from `../src/` and the rest from jsDelivr. Its `sw.js` is App-Kit's worker: the Offline button works there too.

## Dependencies

| Package | Version | License |
|---|---|---|
| [@imagemagick/magick-wasm](https://github.com/dlemstra/magick-wasm) | 0.0.35 | Apache-2.0 |
| [@popperjs/core](https://github.com/floating-ui/floating-ui) | 2.11.8 | MIT |
| [@simonwep/pickr](https://github.com/simonwep/pickr#readme) | 1.10.2 | MIT |
| [bootstrap](https://getbootstrap.com/) | 5.3.9 | MIT |
| [bootstrap-icons](https://icons.getbootstrap.com/) | 1.11.3 | MIT |
| [dejavu-fonts-ttf](https://dejavu-fonts.github.io/) | 2.37.3 | Bitstream-Vera |
| [fabric](https://github.com/fabricjs/fabric.js) | 5.3.0 | MIT |
| [Google Fonts](https://fonts.google.com/) |  | OFL-1.1 (each font its own) |
| [harfbuzzjs](https://harfbuzz.github.io/harfbuzzjs) | 1.6.4 | MIT |
| [Iconify API](https://iconify.design/) |  | MIT (the API; each icon set its own) |
| [iconify-icon](https://iconify.design/) | 2.1.0 | MIT |
| [imagetracerjs](https://github.com/jankovicsandras/imagetracerjs#readme) | 1.2.6 | Unlicense |
| [jspdf](https://github.com/parallax/jsPDF) | 4.2.1 | MIT |
| [jszip](https://github.com/Stuk/jszip) | 3.10.1 | (MIT OR GPL-3.0-or-later) |

Each is loaded from its own address (jsDelivr, esm.sh, unpkg or the import map you give); this package holds none of their files.

## Contributing

Bug reports, ideas and better translations are welcome: see [CONTRIBUTING.md](https://github.com/OpenLibsDev/logo-maker/blob/main/CONTRIBUTING.md). A security problem: please report it privately, as [SECURITY.md](https://github.com/OpenLibsDev/logo-maker/blob/main/SECURITY.md) says.

## License

MIT © 2026 OpenLibs team · [openlibs.dev](https://openlibs.dev)
