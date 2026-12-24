// Type definitions for @openlibsdev/logo-maker 1.1.0: the library (src/logo-maker.js).
// Made from the library's own exports. Documentation: https://openlibs.dev/en/lib/logo-maker/

/** Logo editor engine on Fabric.js: text, curved text, shapes, 200 000+ icons, templates, gradients and patterns, layers, undo, export to SVG, PNG, PDF and ZIP with all sizes. */
declare const LogoMaker: {
  /** Name and version of the library: {name, version}. */
  readonly APP: { readonly name: string; readonly version: string; readonly created?: string; readonly [key: string]: any };
  /** Adds text along an arc. */
  readonly addCurvedText: () => any;
  /** Adds a font from a file (TTF, OTF, WOFF, WOFF2) and puts it on the selected text; resolves to the family name. */
  readonly addFont: (file?: any) => any;
  /** Adds a heading. */
  readonly addHeading: () => any;
  /** Adds an icon. */
  readonly addIcon: (opts?: any) => any;
  /** Adds a picture from a data URL in the middle of the logo; resolves to the new object. */
  readonly addImageFromDataURL: (dataUrl?: any) => any;
  /** Adds a shape. */
  readonly addShape: (type?: any) => any;
  /** Adds an icon on a background shape (circle, square, …) as one badge: {name, lib, ic, bg, bgColor, size, …}. */
  readonly addStyledIcon: (o?: any) => any;
  /** Adds text. */
  readonly addText: () => any;
  /** Aligns the selected object to the logo: left, right, top, bottom, center horizontally or vertically. */
  readonly alignCanvas: (dir?: any) => any;
  /** Applies a template. */
  readonly applyTemplate: (id?: any) => any;
  /** Moves the selected object one layer up. */
  readonly bringForward: () => any;
  /** Centers the selected object horizontally on the logo. */
  readonly centerH: () => any;
  /** Centers the selected object vertically on the logo. */
  readonly centerV: () => any;
  /** Removes everything from the logo and resets the background. */
  readonly clearCanvas: () => any;
  /** Preview picture of the logo as current, transparent, on white, on dark or as a round avatar; resolves to an image URL. */
  readonly composeVariant: (kind?: any) => Promise<any>;
  /** Remembers the look of the selected object (fill, stroke, opacity, shadow, font); false when nothing is selected. */
  readonly copyStyle: () => any;
  /** Deletes the selected objects. */
  readonly deleteActive: () => any;
  /** Deletes the layer with this id. */
  readonly deleteLayer: (id?: any) => any;
  /** Draws the small picture of a template into a <canvas> of the page (its width and height are the pixels); nothing is read back from the canvas. Resolves to the canvas. */
  readonly drawTemplateThumb: (id?: any, canvasEl?: any) => any;
  /** Adds a copy of the selected object, slightly moved. */
  readonly duplicate: () => any;
  /** Loads the names and drawings of an icon set (or of every set without an argument); resolves when they are there. */
  readonly ensureIconData: (prefix?: any) => any;
  /** Logo as a file in any format. */
  readonly exportBlob: (size?: any, transparent?: any, mime?: any, quality?: any) => Promise<any>;
  /** The logo as a PDF of its own size; resolves to a Blob. */
  readonly exportPDFBlob: () => Promise<any>;
  /** Logo as a PNG data URL. */
  readonly exportPNG: (size?: any, transparent?: any) => Promise<any>;
  /** The logo as a real vector SVG (a Promise of the markup): the background as SVG shapes, the text as outlines of the font's glyphs. */
  readonly exportSVG: (size?: any) => Promise<any>;
  /** ZIP with all sizes and formats. */
  readonly exportZipBlob: () => Promise<any>;
  /** Finds a named color by its name in the given language ("dark blue" → #00008b). */
  readonly findNamedColor: (text?: any, lang?: any) => Promise<any>;
  /** Zooms so the whole logo fits in the editor. */
  readonly fit: () => any;
  /** Resizes the editor to its box and fits the logo again. */
  readonly fitToScreen: () => any;
  /** Mirrors the selected objects left to right. */
  readonly flipH: () => any;
  /** Mirrors the selected objects top to bottom. */
  readonly flipV: () => any;
  /** Font families that can be used: the built-in ones and those added. */
  readonly fonts: () => any;
  /** The current background, as setBackground took it (an ImageForge.Background description). */
  readonly getBackground: () => any;
  /** Lists the layers. */
  readonly getLayers: () => any;
  /** What is selected and how it looks (text, font, fill, stroke, shadow, badge colors, …), for filling in the panels; {has:false} when nothing is. */
  readonly getSelection: () => any;
  /** Size of the logo in pixels: {w, h}. */
  readonly getSize: () => any;
  /** Zoom and position of the view: {zoom, baseZoom, vpt, W, H, percent}. */
  readonly getView: () => any;
  /** Gradient types: linear, radial, conic, mesh. */
  readonly gradTypes: () => any;
  /** Groups the selected objects into one. */
  readonly group: () => any;
  /** Whether the loaded interface language has a text for this key. */
  readonly has: (k?: any) => any;
  /** Ids of the icon categories (for the category filter). */
  readonly iconCategories: () => any;
  /** Names of the icons of a set, filtered by category and search text: {lib, faStyle, category, filter}. */
  readonly iconList: (options?: { lib?: any; faStyle?: any; category?: any; filter?: any; }) => any;
  /** Icon set prefix for a library and style (Font Awesome solid, regular, brands). */
  readonly iconPrefix: (lib?: any, style?: any) => any;
  /** An icon of a loaded set as SVG markup in a color; null when it is not there. */
  readonly iconSvg: (prefix?: any, name?: any, color?: any) => any;
  /** Whether an icon set (or every set without an argument) is loaded. */
  readonly iconsLoaded: (prefix?: any) => any;
  /** Starts the editor on a <canvas>: {canvas, container, localeBase}. */
  readonly init: (opts?: any) => any;
  /** Whether a text is being typed in right now. */
  readonly isEditing: () => any;
  /** Codes of the interface languages there are. */
  readonly langs: () => any;
  /** Moves the layer with this id one step down. */
  readonly layerBackward: (id?: any) => any;
  /** Moves the layer with this id one step up. */
  readonly layerForward: (id?: any) => any;
  /** Image formats the logo can be saved in. */
  readonly listExportFormats: () => Promise<any>;
  /** Lists the named colors with their names in the given language. */
  readonly listNamedColors: (lang?: any) => Promise<any>;
  /** Opens a project made by projectJSON(); {silent: true} writes no Journal line. Resolves when it is on the canvas. */
  readonly loadProject: (obj?: any, opts?: any) => any;
  /** Code of the interface language loaded now. */
  readonly locale: () => any;
  /** Adds a line to the log (type "err" for an error) and sends it with the "log" event. */
  readonly log: (msg?: any, type?: any) => any;
  /** Lines of the log (the last 500). */
  readonly logs: () => any;
  /** Puts the selected object on a background shape as a badge ({bgType, bgColor, strokeW, strokeColor}); false when there is no single object. */
  readonly makeStylish: (opts?: any) => any;
  /** MIME type of an image format ("PNG" → "image/png"). */
  readonly mimeFor: (format?: any) => any;
  /** Adds a mirrored copy of the selected object to its right. */
  readonly mirror: () => any;
  /** Labels of the color field in the given language (the texts of the color picker), English for a missing language. */
  readonly namedColorTexts: (lang?: any) => Promise<any>;
  /** Ready gradients with their names. */
  readonly namedGrads: () => any;
  /** Stops calling a function for an event. */
  readonly off: (ev?: any, cb?: any) => any;
  /** Subscribes to an event (selection, change, …). */
  readonly on: (ev?: any, cb?: any) => any;
  /** Gives the selected objects the look remembered with copyStyle. */
  readonly pasteStyle: () => any;
  /** Ids of the background patterns. */
  readonly patterns: () => any;
  /** Preview variants for composeVariant, with the text key of each name. */
  readonly previewKinds: () => any;
  /** Opens the browser's print dialog with the logo, twice its size, on its background over white paper ("Save as PDF" is there too); {title} is the printed document's name. Resolves when the dialog closes. */
  readonly printLogo: (opts?: any) => Promise<any>;
  /** Project as JSON. */
  readonly projectJSON: () => any;
  /** Redo. */
  readonly redo: () => any;
  /** Renames the layer with this id. */
  readonly renameLayer: (id?: any, name?: any) => any;
  /** Makes the current logo the start of the history: nothing to undo yet (for a page that has just put in its first content). */
  readonly resetHistory: () => any;
  /** Interface languages written right to left. */
  readonly rtl: () => any;
  /** Selects the layer with this id. */
  readonly selectLayer: (id?: any) => any;
  /** Moves the selected object one layer down. */
  readonly sendBackwards: () => any;
  /** Rotates the selected objects to an angle in degrees. */
  readonly setAngle: (deg?: any) => any;
  /** Background: color, gradient, pattern. */
  readonly setBackground: (config?: any) => any;
  /** Color of the background shape of the selected badge. */
  readonly setBadgeBgColor: (color?: any) => any;
  /** Gradient or pattern of the background shape of the selected badge. */
  readonly setBadgeBgPaint: (def?: any) => any;
  /** Color of the icon of the selected badge. */
  readonly setBadgeIconColor: (color?: any) => any;
  /** Gradient or pattern of the icon of the selected badge. */
  readonly setBadgeIconPaint: (def?: any) => any;
  /** Sets the logo size. */
  readonly setCanvasSize: (w?: any, h?: any) => any;
  /** Letter spacing of the selected texts (thousandths of the font size). */
  readonly setCharSpacing: (v?: any) => any;
  /** Dark or light editor background around the logo. */
  readonly setDark: (dark?: any) => any;
  /** Fill color of the selection. */
  readonly setFillColor: (color?: any) => any;
  /** Fills the selected objects with a gradient or pattern. */
  readonly setFillPaint: (def?: any) => any;
  /** Font of the selected text. */
  readonly setFont: (fam?: any) => any;
  /** Font size of the selected texts. */
  readonly setFontSize: (v?: any) => any;
  /** Line height of the selected texts. */
  readonly setLineHeight: (v?: any) => any;
  /** Loads an interface language; the page re-applies its texts on the "locale" event. */
  readonly setLocale: (code?: any) => any;
  /** Opacity of the selected objects in percent. */
  readonly setOpacity: (pct?: any) => any;
  /** Shadow of the selected objects ({on, color, blur, x, y}); without it the shadow is removed. */
  readonly setShadow: (s?: any) => any;
  /** Outline color of the selected objects. */
  readonly setStrokeColor: (color?: any) => any;
  /** Outline of the selected objects with a gradient or pattern. */
  readonly setStrokePaint: (def?: any) => any;
  /** Outline width of the selected objects. */
  readonly setStrokeWidth: (v?: any) => any;
  /** Changes the text of the selected object. */
  readonly setText: (val?: any) => any;
  /** Text alignment of the selected texts: left, center, right, justify. */
  readonly setTextAlign: (align?: any) => any;
  /** Sets where icon sets are loaded from: {iconSets, iconify}. */
  readonly setUrls: (o?: any) => any;
  /** Ready icon badges for addStyledIcon. */
  readonly styledIcons: () => any;
  /** Small picture of a template for the template menu; resolves to an image URL. */
  readonly templateThumb: (id?: any) => any;
  /** Lists the templates. */
  readonly templates: () => any;
  /** Data for a text and font block: the font list, loading a font style, adding a font file, the block's labels in a language and the default values. */
  readonly textFontData: Record<string, any>;
  /** Switches bold on or off for the selected texts. */
  readonly toggleBold: () => any;
  /** Switches italic on or off for the selected texts. */
  readonly toggleItalic: () => any;
  /** Locks or unlocks the layer with this id (a locked one cannot be moved or selected on the logo). */
  readonly toggleLayerLock: (id?: any) => any;
  /** Switches underline on or off for the selected texts. */
  readonly toggleUnderline: () => any;
  /** Text of a key in the loaded interface language, with {name} placeholders filled in. */
  readonly tr: (key?: any, vars?: any) => any;
  /** Undo. */
  readonly undo: () => any;
  /** Splits the selected group back into its objects. */
  readonly ungroup: () => any;
  /** Zooms in by a quarter. */
  readonly zoomIn: () => any;
  /** Zooms out by a quarter. */
  readonly zoomOut: () => any;
};
export default LogoMaker;

