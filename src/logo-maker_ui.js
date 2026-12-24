/*!
 * logo-maker_ui — the logo maker app: its template (logo-maker_tpl.html, in App-Kit's frame) bound to the logo
 * engine (logo-maker.js): adding text, shapes, icons and ready-made logos, the style of the selected object, the
 * background, the canvas size, layers, the preview and the export. Re-exports logo-maker.js.
 *
 *   init({ lang, mount }) -> Promise<App-Kit app>      mount: where the app goes when the page does not hold it yet
 *
 * What every app has (the frame, texts, intro, help, journal, project file, autosave, Ctrl+S / O / J, footer) comes
 * from App-Kit; the undo (the engine's) and the editor's own shortcuts stay here. Icons, styled icons, ready-made
 * logos, layers, preview variants and the gradient editor are copies of the template's pieces (icon, styled,
 * logo-card, layer, preview-card, paint), so this file has no HTML or CSS of its own. The engine never touches the
 * page: this file reads the inputs, calls the engine and shows what its events tell.
 *
 * License: MIT.
 */
import LM from "./logo-maker.js";
import { createApp } from "@openlibsdev/app-kit";
import { Modal } from "bootstrap";
import { autoEnhance } from "@openlibsdev/app-kit/shared/color-picker.js";
import { mountTextFont } from "@openlibsdev/app-kit/shared/text-font.js";
import { mountSaveBlock, mountBackground, openImageFile, saveFile } from "@openlibsdev/image-forge/ui";

/* the app's own stylesheet, next to this module (the page's <head> belongs to the site) */
function injectOwnCss() {
  if (document.querySelector('link[href$="logo-maker.css"]')) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = new URL("./logo-maker.css", import.meta.url).href;
  document.head.appendChild(link);
}

let started = null;
export function init(opts) {
  if (!started) { injectOwnCss(); started = start(opts || {}); }
  return started;
}

function start(opts) {
  const $ = id => document.getElementById(id);
  let app = null, ready = false;
  const T = (k, v) => app ? app.t(k, v) : LM.tr(k, v);
  const piece = name => app.piece(name);   // a copy of a piece of logo-maker_tpl.html, in the current language

  /* ---------- the file name (the save block's) and downloads ---------- */
  let saveBlock = null;
  const expName = () => (saveBlock && String(saveBlock.getState().name || "").trim()) || "logo";
  function download(data, name) { saveFile(data, name); LM.log(T("j_downloaded") + name); }

  /* ---------- a gradient for a color field: the "paint" piece under it ----------
     "Gradient" opens it; a ready-made gradient sets the two colors (its color fields are hidden), "Pick a color" shows
     them. Every change gives applyFn the paint: { mode:"gradient", type, angle, stops } or { mode:"color", color }. */
  function initPaintControl(host, colorInput, applyFn) {
    if (!host || !colorInput) return;
    const w = piece("paint");
    host.appendChild(w);
    const q = s => w.querySelector(s);
    const toggle = q(".grad-toggle"), body = q(".grad-body"), type = q(".grad-type"), preset = q(".grad-preset"), angle = q(".grad-angle");
    const c1 = q(".grad-c1"), c2 = q(".grad-c2"), c3 = q(".grad-c3");
    let on = false;
    const def = () => on ? { mode: "gradient", type: type.value, angle: +angle.value, stops: type.value === "mesh" ? [c1.value, c2.value, c3.value] : [c1.value, c2.value] }
                         : { mode: "color", color: colorInput.value };
    function show() {
      body.classList.toggle("d-none", !on);
      toggle.classList.toggle("active", on); toggle.setAttribute("aria-pressed", String(on));
      toggle.querySelectorAll("[data-state]").forEach(el => el.classList.toggle("d-none", el.dataset.state !== (on ? "on" : "off")));
      q(".grad-colors").classList.toggle("d-none", preset.value !== "__custom");
      q(".grad-c3-box").classList.toggle("d-none", type.value !== "mesh");
      q(".grad-angle-row").classList.toggle("d-none", !(type.value === "linear" || type.value === "conic"));
    }
    const fire = () => applyFn(def());
    toggle.onclick = () => { on = !on; show(); fire(); };
    type.onchange = () => { show(); fire(); };
    preset.onchange = () => {
      const o = preset.selectedOptions[0];
      if (preset.value !== "__custom" && o) { c1.value = o.dataset.c0; c2.value = o.dataset.c1; }
      show(); fire();
    };
    [angle, c1, c2, c3].forEach(el => { el.oninput = fire; });
    colorInput.addEventListener("input", () => { if (on) { on = false; show(); } });   // a plain color again
    show();
  }

  /* ---------- the icon library (Iconify), drawn when its section is first opened ---------- */
  const ICON_PAGE = 120;
  let iconLimit = ICON_PAGE;
  const iconLib = () => document.querySelector("input[name=iconLib]:checked").value;
  const iconQuery = () => ({ lib: iconLib(), faStyle: $("faStyle").value, category: $("iconCategory").value, filter: $("iconSearch").value });
  const curPrefix = () => LM.iconPrefix(iconLib(), $("faStyle").value);
  const iconOptions = () => ({ bgType: $("iconBg").value, bgColor: $("iconBgColor").value, strokeW: +$("iconBgStrokeW").value, strokeColor: $("iconBgStrokeColor").value });
  function renderIcons() {
    const grid = $("iconGrid"); if (!grid) return;
    const q = iconQuery(), list = LM.iconList(q), shown = list.slice(0, iconLimit), prefix = LM.iconPrefix(q.lib, q.faStyle);
    grid.replaceChildren(...shown.map(n => {
      const b = piece("icon");
      b.title = n; b.setAttribute("aria-label", n);
      b.querySelector("iconify-icon").setAttribute("icon", prefix + ":" + n);
      b.onclick = () => LM.addIcon(Object.assign({ lib: q.lib, name: n, color: $("iconColor").value, faStyle: q.faStyle }, iconOptions()))
        .catch(() => alert(T("a_icon_err")));
      return b;
    }));
    const more = $("iconMore"), rest = list.length - shown.length;
    more.classList.toggle("d-none", rest <= 0);
    if (rest > 0) more.textContent = T("st_show_more", { n: rest });
    $("iconStatus").textContent = !list.length ? T(LM.iconsLoaded(prefix) ? "st_none_found" : "st_loading") : T("st_shown", { n: shown.length, m: list.length });
  }
  function resetIcons() { iconLimit = ICON_PAGE; $("iconGrid").scrollTop = 0; renderIcons(); }

  /* ---------- styled icons and ready-made logos ---------- */
  function renderStyledIcons() {
    $("styledGrid").replaceChildren(...LM.styledIcons().map(p => {
      const b = piece("styled"), badge = b.querySelector(".styled-badge");
      b.title = p.name; b.setAttribute("aria-label", p.name);
      badge.style.setProperty("--lm-badge-bg", p.bgColor);
      badge.style.setProperty("--lm-badge-radius", p.bg === "rounded" ? "26%" : p.bg === "circle" ? "50%" : "4px");
      badge.style.setProperty("--lm-badge-border", p.stroke ? "2px solid " + p.stroke : "none");
      badge.style.setProperty("--lm-badge-color", p.ic);
      b.querySelector("i").classList.add("bi-" + p.name);
      b.onclick = () => LM.addStyledIcon(p);
      return b;
    }));
  }
  // the ready-made logos: their cards at once, their pictures when their section is first opened (nothing to fetch and
  // draw before that); each picture is drawn into the card's own canvas (twice the pixels on a sharp screen)
  function renderTemplates() {
    const px = Math.round(80 * Math.min(2, Math.max(1, window.devicePixelRatio || 1)));
    const cards = LM.templates().map(t => {
      const col = piece("logo-card"), name = col.querySelector(".tpl-name"), pic = col.querySelector(".tpl-img");
      name.dataset.i18n = t.key; name.textContent = T(t.key);
      pic.width = pic.height = px;
      col.querySelector(".tpl-card").onclick = () => LM.applyTemplate(t.id);
      return { col, pic, id: t.id };
    });
    $("tplGrid").replaceChildren(...cards.map(c => c.col));
    const sec = $("tplGrid").closest("details");
    let drawn = false;
    const draw = () => {
      if (drawn || (sec && !sec.open)) return;
      drawn = true;
      cards.forEach(c => LM.drawTemplateThumb(c.id, c.pic).catch(() => {}));
    };
    if (sec) sec.addEventListener("toggle", draw);
    draw();
  }

  /* ---------- text and font: the site's shared block (src/shared/text-font.js) ----------
     Fed with the engine's textFontData (from font-forge.js); every change goes to the selected text.
     Units are fabric.js's: letter spacing in 1/1000 em. */
  let textBlock = null;
  function mountTextBlock() {
    return mountTextFont($("lmTextFont"), {
      data: LM.textFontData, textRows: 3, extra: $("lmTextAlign"),
      size: { min: 8, max: 240, step: 1, unit: "px" },
      letterSpacing: { min: -100, max: 800, step: 10, unit: "‰" },
      lineHeight: { min: 0.7, max: 2.5, step: 0.02 },
      onInput: (st, key) => {
        const cur = LM.getSelection().font || {};
        if (key === "text") LM.setText(st.text);
        else if (key === "family") LM.setFont(st.family);
        else if (key === "size") LM.setFontSize(st.size);
        else if (key === "letterSpacing") LM.setCharSpacing(st.letterSpacing);
        else if (key === "lineHeight") LM.setLineHeight(st.lineHeight);
        else if (key === "bold" && !!cur.bold !== st.bold) LM.toggleBold();
        else if (key === "italic" && !!cur.italic !== st.italic) LM.toggleItalic();
        else if (key === "underline" && !!cur.underline !== st.underline) LM.toggleUnderline();
      }
    }).then(b => { textBlock = b; syncPanel(); return b; });
  }

  /* ---------- the background: the shared "Background" block with layers (image-forge_ui.js) ---------- */
  let bgBlock = null;
  function mountBg() {
    return mountBackground($("bgBlock"), { value: LM.getBackground(), layers: true, onInput: bg => LM.setBackground(bg), onChange: bg => LM.setBackground(bg) })
      .then(b => { bgBlock = b; });
  }

  /* ---------- the selected object ---------- */
  function setRange(id, val) { const el = $(id); el.value = val; const out = $(id + "Val"); if (out) out.textContent = Math.round(val); }
  function syncPanel(s) {
    s = s || LM.getSelection();
    $("styleControls").classList.toggle("d-none", !s.has);
    $("noSelectionHint").classList.toggle("d-none", !!s.has);
    if (!s.has) return;
    $("textGroup").classList.toggle("d-none", !(s.isText || s.isCurved));
    if (s.font && textBlock) {
      textBlock.setState({ text: s.text || "", family: s.font.family, size: s.font.size, bold: s.font.bold, italic: s.font.italic, underline: s.font.underline,
                           letterSpacing: s.font.charSpacing, lineHeight: s.font.lineHeight });
      // circular text has no letter spacing or line height of its own
      textBlock.setEnabled("letterSpacing", !s.isCurved); textBlock.setEnabled("lineHeight", !s.isCurved);
    }
    $("fillColor").value = s.fill;
    $("strokeColor").value = s.stroke;
    setRange("strokeWidth", s.strokeWidth);
    setRange("opacity", s.opacity);
    setRange("angle", s.angle);
    $("shadowToggle").checked = s.shadow.on;
    $("shadowControls").classList.toggle("d-none", !s.shadow.on);
    $("shadowColor").value = s.shadow.color;
    setRange("shadowBlur", s.shadow.blur); setRange("shadowX", s.shadow.x); setRange("shadowY", s.shadow.y);
    $("badgeGroup").classList.toggle("d-none", !s.badge.has);
    if (s.badge.has) { $("badgeIconColor").value = s.badge.iconColor; $("badgeBgColor").value = s.badge.bgColor; }
  }
  const gatherShadow = () => ({ on: $("shadowToggle").checked, color: $("shadowColor").value, blur: +$("shadowBlur").value, x: +$("shadowX").value, y: +$("shadowY").value });
  // a slider and its number; fn gets the value
  function bindRange(id, fn) { const el = $(id), out = $(id + "Val"); el.oninput = () => { if (out) out.textContent = el.value; if (fn) fn(el.value); }; }
  function wireStyle() {
    $("lmTextAlign").querySelectorAll("[data-align]").forEach(b => { b.onclick = () => LM.setTextAlign(b.dataset.align); });
    $("fillColor").oninput = e => LM.setFillColor(e.target.value);
    initPaintControl($("fillPaintHost"), $("fillColor"), def => LM.setFillPaint(def));
    $("strokeColor").oninput = e => LM.setStrokeColor(e.target.value);
    initPaintControl($("strokePaintHost"), $("strokeColor"), def => LM.setStrokePaint(def));
    bindRange("strokeWidth", v => LM.setStrokeWidth(v));
    bindRange("opacity", v => LM.setOpacity(v));
    bindRange("angle", v => LM.setAngle(v));
    $("flipH").onclick = () => LM.flipH(); $("flipV").onclick = () => LM.flipV();
    $("shadowToggle").onchange = e => { $("shadowControls").classList.toggle("d-none", !e.target.checked); LM.setShadow(gatherShadow()); };
    $("shadowColor").oninput = () => LM.setShadow(gatherShadow());
    ["shadowBlur", "shadowX", "shadowY"].forEach(id => bindRange(id, () => LM.setShadow(gatherShadow())));
    $("btnUp").onclick = () => LM.bringForward(); $("btnDown").onclick = () => LM.sendBackwards();
    $("btnCenterH").onclick = () => LM.centerH(); $("btnCenterV").onclick = () => LM.centerV();
    $("btnDuplicate").onclick = () => LM.duplicate(); $("btnDelete").onclick = () => LM.deleteActive();
    $("btnGroup").onclick = () => LM.group(); $("btnUngroup").onclick = () => LM.ungroup();
    document.querySelectorAll("[data-align-c]").forEach(b => { b.onclick = () => LM.alignCanvas(b.dataset.alignC); });
    $("btnMirror").onclick = () => LM.mirror();
    $("btnCopyStyle").onclick = () => { if (LM.copyStyle()) $("btnPasteStyle").disabled = false; };
    $("btnPasteStyle").onclick = () => LM.pasteStyle();
    // the backing of the Icon library section
    $("btnStylish").onclick = () => { if (!LM.makeStylish(iconOptions())) alert(T("a_select_one")); };
    $("badgeIconColor").oninput = e => LM.setBadgeIconColor(e.target.value);
    $("badgeBgColor").oninput = e => LM.setBadgeBgColor(e.target.value);
    initPaintControl($("badgeIconPaintHost"), $("badgeIconColor"), def => LM.setBadgeIconPaint(def));
    initPaintControl($("badgeBgPaintHost"), $("badgeBgColor"), def => LM.setBadgeBgPaint(def));
  }

  /* ---------- adding ---------- */
  function wireAdd() {
    $("addHeadingBtn").onclick = () => LM.addHeading();
    $("addTextBtn").onclick = () => LM.addText();
    $("addCurvedBtn").onclick = () => LM.addCurvedText();
    document.querySelectorAll(".shape-btn").forEach(b => { b.onclick = () => LM.addShape(b.dataset.shape); });
    // any image format, through ImageMagick (openImageFile); an SVG stays vector
    $("imageUpload").onchange = e => {
      const f = e.target.files[0]; e.target.value = ""; if (!f) return;
      openImageFile(f).then(url => LM.addImageFromDataURL(url)).catch(err => { LM.log(T("a_export_err", { fmt: f.name }) + " " + (err && err.message || err), "err"); alert(T("a_export_err", { fmt: f.name })); });
    };
    $("iconSearch").oninput = () => { LM.ensureIconData(curPrefix()); resetIcons(); };
    document.querySelectorAll("input[name=iconLib]").forEach(r => {
      r.onchange = () => { $("faStyle").classList.toggle("d-none", iconLib() !== "fa"); LM.ensureIconData(curPrefix()).then(resetIcons); resetIcons(); };
    });
    $("faStyle").onchange = () => { LM.ensureIconData(curPrefix()).then(resetIcons); resetIcons(); };
    $("iconCategory").onchange = resetIcons;
    $("iconMore").onclick = () => { iconLimit += ICON_PAGE * 2; renderIcons(); };
    bindRange("iconBgStrokeW");
    const sec = $("secIcons");
    sec.addEventListener("toggle", function first() {
      if (!sec.open) return;
      sec.removeEventListener("toggle", first);
      renderIcons(); LM.ensureIconData(curPrefix()).then(renderIcons);
    });
  }

  /* ---------- layers: one "layer" piece per object, the top one first ---------- */
  function renderLayers(list) {
    const box = $("layersList"); if (!box) return;
    if (!list.length) { box.replaceChildren(piece("layers-empty")); return; }
    box.replaceChildren(...list.map(it => {
      const el = piece("layer"), lock = el.querySelector('[data-a="lock"]');
      el.classList.toggle("active", !!it.active);
      el.querySelector(".lyr-ico").classList.add("bi-" + it.icon);
      el.querySelector(".lname").textContent = it.label;
      // the lock shows the layer's state (the button has both icons)
      lock.querySelector('[data-state="on"]').classList.toggle("d-none", !!it.locked);
      lock.querySelector('[data-state="off"]').classList.toggle("d-none", !it.locked);
      lock.setAttribute("aria-pressed", String(!!it.locked));
      el.onclick = () => LM.selectLayer(it.id);
      el.querySelectorAll(".acts button").forEach(b => {
        b.onclick = ev => {
          ev.stopPropagation();
          const a = b.dataset.a;
          if (a === "lock") LM.toggleLayerLock(it.id); else if (a === "up") LM.layerForward(it.id);
          else if (a === "down") LM.layerBackward(it.id); else if (a === "del") LM.deleteLayer(it.id);
        };
      });
      el.querySelector(".lname").ondblclick = ev => { ev.stopPropagation(); const nv = prompt(T("layer_prompt"), it.label); if (nv !== null) LM.renameLayer(it.id, nv); };
      return el;
    }));
  }

  /* ---------- zoom and the grid ---------- */
  let view = null;
  function positionGrid() {
    const ov = $("gridOverlay"); if (!ov || !view) return;
    const z = view.zoom, vpt = view.vpt;
    ov.style.setProperty("--lm-grid-left", Math.round(vpt[4]) + "px"); ov.style.setProperty("--lm-grid-top", Math.round(vpt[5]) + "px");
    ov.style.setProperty("--lm-grid-w", Math.round(view.W * z) + "px"); ov.style.setProperty("--lm-grid-h", Math.round(view.H * z) + "px");
  }
  function wireView() {
    $("zoomIn").onclick = () => LM.zoomIn(); $("zoomOut").onclick = () => LM.zoomOut(); $("zoomFit").onclick = () => LM.fit();
    $("gridChk").onchange = () => { $("gridOverlay").classList.toggle("on", $("gridChk").checked); positionGrid(); };
  }

  /* ---------- the canvas size, clearing ---------- */
  function showSize(sz) { $("setW").value = sz.w; $("setH").value = sz.h; }
  function wireCanvas() {
    showSize(LM.getSize());
    $("applySize").onclick = () => {
      const fit = (v, d) => Math.min(4000, Math.max(50, Math.round(+v) || d));
      const w = fit($("setW").value, 500), h = fit($("setH").value, 500);
      showSize({ w, h }); LM.setCanvasSize(w, h);
    };
    $("clearCanvas").onclick = () => {
      if (!confirm(T("c_clear_canvas"))) return;
      LM.clearCanvas();
      if (bgBlock) bgBlock.set(LM.getBackground());
    };
  }

  /* ---------- the Export window: the picture (the shared "Processing and saving" block), preview, bundle, print ---------- */
  // The logo is drawn at the size asked for (its longer side) on its own background, which is the block's Background
  // too; SVG (vector) and PDF are the engine's own.
  const logoSide = size => { const sz = LM.getSize(); return Math.max(8, Math.min(8000, size ? Math.max(size.width, size.height) : Math.max(sz.w, sz.h))); };
  function ensureSaveBlock() {
    if (saveBlock) { saveBlock.refresh(); return; }
    mountSaveBlock($("saveBlock"), {
      render: size => LM.exportPNG(logoSide(size), true),
      background: { layers: true, get: () => LM.getBackground(), set: bg => { LM.setBackground(bg); if (bgBlock) bgBlock.set(bg); } },
      naturalSize: () => { const sz = LM.getSize(); return { width: sz.w, height: sz.h }; },
      vector: { svg: () => { const sz = LM.getSize(); return LM.exportSVG(Math.max(sz.w, sz.h)); }, pdf: () => LM.exportPDFBlob() },
      name: "logo",
      log: (level, msg) => app.journal.add(level, msg)
    }).then(b => { saveBlock = b; });
  }
  // the logo on five backgrounds: one is chosen and downloaded
  let previewSelected = "current", previewURLs = {};
  function markPreview(grid) { grid.querySelectorAll(".pv-card").forEach(c => c.setAttribute("aria-pressed", String(c.dataset.k === previewSelected))); }
  function openPreview() {
    const grid = $("previewGrid"), kinds = LM.previewKinds();
    previewURLs = {};
    Promise.all(kinds.map(k => LM.composeVariant(k.kind).then(u => { previewURLs[k.kind] = u; }))).then(() => {
      grid.replaceChildren(...kinds.map(k => {
        const col = piece("preview-card"), card = col.querySelector(".pv-card"), img = col.querySelector(".pv-img"), label = col.querySelector(".pv-label");
        card.dataset.k = k.kind; col.querySelector(".pv-stage").dataset.k = k.kind;
        img.src = previewURLs[k.kind]; if (k.kind === "avatar") img.classList.add("lm-pv-img-round");
        label.dataset.i18n = k.key; label.textContent = T(k.key);
        card.onclick = () => { previewSelected = k.kind; markPreview(grid); };
        return col;
      }));
      markPreview(grid);
      const exp = $("exportModal"), show = () => Modal.getOrCreateInstance($("previewModal")).show();
      if (exp.classList.contains("show")) { exp.addEventListener("hidden.bs.modal", show, { once: true }); Modal.getOrCreateInstance(exp).hide(); }
      else show();
    });
  }
  function wireExport() {
    $("exportModal").addEventListener("show.bs.modal", ensureSaveBlock);
    $("printBtn").onclick = () => LM.printLogo({ title: expName() }).catch(err => LM.log(String(err && err.message || err), "err"));
    $("exportZip").onclick = () => { const name = expName(); LM.exportZipBlob().then(blob => download(blob, name + "-pack.zip")).catch(() => alert(T("a_zip_err"))); };
    $("previewBtn").onclick = openPreview;
    $("pvDownload").onclick = () => { if (previewURLs[previewSelected]) download(previewURLs[previewSelected], expName() + "-" + previewSelected + ".png"); };
  }

  /* ---------- the editor's own keys (Ctrl+S / O / J are App-Kit's) ---------- */
  function wireKeys() {
    document.addEventListener("keydown", e => {
      if (e.target.closest("input, textarea, select, [contenteditable]") || LM.isEditing() || document.querySelector(".modal.show")) return;
      const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); LM.deleteActive(); }
      else if (mod && k === "d") { e.preventDefault(); LM.duplicate(); }
      else if (mod && k === "z") { e.preventDefault(); if (e.shiftKey) LM.redo(); else LM.undo(); }
      else if (mod && k === "y") { e.preventDefault(); LM.redo(); }
    });
  }

  /* ---------- what the engine tells ---------- */
  // a line the engine wrote before its texts were loaded is a bare key (j_start): translated when shown
  const logText = msg => /^j_[a-z_]+$/.test(msg) ? () => LM.tr(msg) : msg;
  function listen() {
    LM.on("selection", syncPanel);
    LM.on("layers", renderLayers);
    LM.on("log", d => app.journal.add(d.type === "err" ? "error" : d.type, logText(d.msg)));
    LM.on("view", v => { view = v; $("zoomLabel").textContent = v.percent + "%"; positionGrid(); });
    LM.on("history", h => { $("undoBtn").disabled = !h.canUndo; $("redoBtn").disabled = !h.canRedo; if (ready) app.touch(); });
    LM.on("icons", renderIcons);
    LM.on("fonts", () => { if (textBlock) textBlock.refresh(); });
    LM.on("size", showSize);
    LM.on("background", bg => { if (bgBlock) bgBlock.set(bg); });
    // the engine's texts (layer names, the icon list's status) in the new language; the template's are App-Kit's
    LM.on("locale", () => { app.journal.refresh(); renderIcons(); renderLayers(LM.getLayers()); });
  }

  /* ---------- the project (App-Kit: "Save project" in Export, the project file in Import, the autosave) ----------
     fabric's JSON of the objects with the background's settings (lmBackground); older projects load too */
  const projectData = () => JSON.parse(LM.projectJSON());
  const openProject = d => LM.loadProject(d, { silent: true });   // App-Kit writes the journal line

  return createApp({
    slug: "logo-maker", name: LM.APP.name, version: LM.APP.version, base: new URL("./", import.meta.url), lang: opts.lang || "en",
    template: opts.template || new URL("./logo-maker_tpl.html", import.meta.url), mount: opts.mount,
    helpName: "Logo Maker",                    // the name the Instructions have always used
    features: { undo: "own" },                 // the engine keeps its own undo (fabric's JSON of every step)
    state: { get: projectData, set: openProject },
    project: { name: () => expName() + "-project.json", build: projectData, parse: d => d && Array.isArray(d.objects) ? d : null },
    work: { get: () => LM.projectJSON(), restore: json => openProject(json) },
    onText: () => { if (ready) LM.setLocale(app.lang()); }   // App-Kit has put the template's texts; the engine loads its own
  }).then(async a => {
    app = a;
    // the toolbar's Undo / Redo are the engine's (its history of every step)
    $("undoBtn").onclick = () => LM.undo(); $("redoBtn").onclick = () => LM.redo();
    $("undoBtn").disabled = true; $("redoBtn").disabled = true;
    listen();
    renderStyledIcons(); renderTemplates();
    mountTextBlock(); mountBg();
    wireAdd(); wireStyle(); wireView(); wireCanvas(); wireExport(); wireKeys();
    // every color field: Pickr + ImageMagick's named colors (data from image-forge via the engine)
    autoEnhance({ colors: LM.listNamedColors, texts: LM.namedColorTexts });
    // errors anywhere on the page show in the journal (no developer tools on a phone)
    window.addEventListener("error", e => LM.log(LM.tr("j_js_err") + e.message + " @ " + (e.filename || "").split("/").pop() + ":" + e.lineno, "err"));
    window.addEventListener("unhandledrejection", e => LM.log(LM.tr("j_promise_err") + (e.reason && e.reason.message ? e.reason.message : e.reason), "err"));
    // the canvas follows the site's theme (data-bs-theme, set by the site): the engine only needs light or dark
    const dark = () => document.documentElement.getAttribute("data-bs-theme") === "dark";
    LM.setDark(dark());
    new MutationObserver(() => LM.setDark(dark())).observe(document.documentElement, { attributes: true, attributeFilter: ["data-bs-theme"] });
    LM.init({ canvas: $("c"), container: $("lmStage"), localeBase: new URL("./locales/", import.meta.url).href });
    // the engine's texts first: the first heading is "YOUR LOGO" in the page's language
    await LM.setLocale(app.lang());
    LM.addHeading();
    LM.resetHistory();   // the start (with the first heading) is not an undo step
    ready = true;
    a.touch();           // the autosave's starting point: work saved earlier stays until something changes
    return a;
  });
}

/* this module: the library (its default export) and the app's interface: init() here is the interface's, which builds
   the page and then starts the library's own init (LM.init, the editor on its canvas) */
export default Object.assign({}, LM, { init: init });
