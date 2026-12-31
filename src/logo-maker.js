/* ============================================================================
   Logo Maker — ENGINE (library)
   ----------------------------------------------------------------------------
   This module owns the Fabric.js canvas and all logo logic. It does NOT touch
   the page UI: it never looks up page widgets, never reads input values and
   never wires buttons. The page drives it through the public API (the
   default export, imported as LM) and reacts to its events
   (LM.on('selection', ...), etc.).

   What stays here: canvas, shapes, text, icons (Iconify fetch), templates,
   gradients, background composition, export, undo/redo, snapping, the i18n
   dictionary + tr() + locale loading. What the page does: read its own inputs,
   call these methods, render lists/panels and apply translations to the DOM.

   Live demo:     https://openlibs.dev/en/app/logo-maker/
   Documentation: https://openlibs.dev/en/lib/logo-maker/
   Source:        https://github.com/OpenLibsDev/logo-maker
   ========================================================================== */
import * as fabricNS from 'fabric';
/* Fonts are font-forge's job, project-wide (see font-forge.js) - this module
   just plugs into it: asks for a family+weight by name and gets back the
   real registered browser font name to use, the same way a consumer of a
   multi-weight Google Fonts <link> would via fontFamily+fontWeight. No font
   list or font-loading code of its own lives here anymore. */
import FontForge from '@openlibsdev/font-forge';
/* PDF export (jsPDF) is now image-forge's job, same as fonts are
   font-forge's - see toPDF() there; one consumer owns the dependency
   (and its version) instead of every page that wants a PDF wiring it up
   itself. */
import ImageForge from '@openlibsdev/image-forge';
const BackForge = ImageForge.Background;   // backgrounds are image-forge's job too
import JSZip from 'jszip';
import { addCollection } from 'iconify-icon';   // registers the <iconify-icon> web component; sets are added locally
// esm.sh exposes Fabric in different shapes — pick the working export form
const fabric = fabricNS.fabric || (fabricNS.default && fabricNS.default.fabric) || fabricNS.default || fabricNS;
// fabric 5 gives the canvas the text baseline 'alphabetical', a name canvases refuse (a console warning at every
// drawing of a text, the baseline staying 'alphabetic'): the same styles, with the valid name
if (fabric.Text && fabric.Text.prototype._setTextStyles) fabric.Text.prototype._setTextStyles = function (ctx, charStyle, forMeasuring) {
  ctx.textBaseline = this.path ? ({ center: 'middle', ascender: 'top', descender: 'bottom' }[this.pathAlign] || 'alphabetic') : 'alphabetic';
  ctx.font = this._getFontDeclaration(charStyle, forMeasuring);
};

/* ============ EVENT BUS ============ */
const _bus = Object.create(null);
function on(ev, cb){ (_bus[ev] || (_bus[ev] = [])).push(cb); return () => off(ev, cb); }
function off(ev, cb){ const a = _bus[ev]; if(a){ const i = a.indexOf(cb); if(i>=0) a.splice(i,1); } }
function emit(ev, data){ const a = _bus[ev]; if(a) a.slice().forEach(fn => { try { fn(data); } catch(e){} }); }

/* ============ I18N (dictionary keys only; values come from locale JSON) ============ */
const LM_LANGS = ["ar", "bo", "ca", "cs", "de", "en", "es", "eu", "fa", "fr", "he", "hi", "hr", "hu", "id", "is", "it", "ja", "ko", "pl", "pt", "pt-BR", "ro", "ru", "sq", "tr", "uk", "zh-Hans", "zh-Hant"];   // codes only; the names are in src/shared/locales/languages.json
const LM_RTL = ['ar','he','fa'];
let LM_LOCALE_BASE = 'locales/';
let LM_DICT = {};
let LM_CUR = '';
function tr(key, vars){
  let s = (LM_DICT && LM_DICT[key] != null) ? LM_DICT[key] : key;
  if(vars){ for(const k in vars){ s = s.split('{'+k+'}').join(vars[k]); } }
  return s;
}
// Load a locale JSON. No DOM here — the page listens for the 'locale' event and
// re-applies translations to its own markup.
function setLocale(code){
  return fetch(LM_LOCALE_BASE + code + '.json')
    .then(r => { if(!r.ok) throw 0; return r.json(); })
    .then(obj => { LM_DICT = obj || {}; LM_CUR = code; })
    .catch(() => { log('Locale not loaded: ' + code, 'err'); })
    .then(() => {
      emit('locale', { code: LM_CUR, rtl: LM_RTL.indexOf(code) >= 0 });
      // re-render icon grid labels etc. is the page's job; refresh dynamic canvas-independent bits
      try { if(Object.keys(iconNames).length) emit('icons'); } catch(e){}
    });
}

/* ============ LOG (journal) ============ */
const _logs = [];
function log(msg, type){
  const t = new Date().toLocaleTimeString();
  const line = `[${t}] ${type==='err'?'⛔ ':''}${msg}`;
  _logs.push(line); if(_logs.length > 500) _logs.shift();
  emit('log', { line, msg, type: type || '' });
}

/* ============ CANVAS STATE ============ */
let canvas, container;
let W = 500, H = 500, baseZoom = 1, _lastClientW = 0;
let _bgExportCanvas = null;          // background composite WITHOUT checker (true alpha) — for export
let artboardRect = null;
let appReady = false;
let _lmid = 0;                        // stable ids for layer rows

const IS_TOUCH = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window);

/* ===== viewing model: canvas = WINDOW, an artboard with a frame inside, pasteboard around ===== */
/* Light or dark canvas colours. The engine does not read the page theme;
   the host tells it through setDark() (see logo-maker_ui.js). */
let DARK = true;
function setDark(dark){
  DARK = !!dark;
  if (!canvas) return;
  try { canvas.backgroundColor = pasteboardColor(); recomposeBackground(); canvas.requestRenderAll(); } catch(e){}
}
function pasteboardColor(){ return DARK ? '#20242b' : '#e5e7eb'; }
function makeCheckerPattern(){
  const dark = DARK;
  const a = dark ? '#2a2f37' : '#ffffff';
  const b = dark ? '#363c46' : '#e6e9ef';
  const c = document.createElement('canvas'); c.width = c.height = 20; const x = c.getContext('2d');
  x.fillStyle = a; x.fillRect(0,0,20,20);
  x.fillStyle = b; x.fillRect(0,0,10,10); x.fillRect(10,10,10,10);
  return new fabric.Pattern({ source:c, repeat:'repeat' });
}
function keepArtboardBack(){ if(artboardRect && canvas.getObjects().indexOf(artboardRect)!==-1) canvas.sendToBack(artboardRect); }
function currentFitZoom(){ return Math.max(0.02, Math.min(canvas.getWidth()/W, canvas.getHeight()/H) * 0.9); }
function fitArtboard(){
  const z = currentFitZoom(); baseZoom = z;
  const cw = canvas.getWidth(), ch = canvas.getHeight();
  canvas.setViewportTransform([z,0,0,z, (cw-W*z)/2, (ch-H*z)/2]);
  announceView(); canvas.requestRenderAll();
  if(_isZoomedIn) updateTouchAction();
}
function announceView(){
  emit('view', { zoom: canvas.getZoom(), baseZoom, vpt: canvas.viewportTransform.slice(), W, H, percent: Math.round(canvas.getZoom() / (baseZoom||1) * 100) });
}

/* ============ UTILITIES ============ */
function center(){ return { left: W/2, top: H/2, originX:'center', originY:'center' }; }
function ensureCanvasVisible(){
  if(!appReady || IS_TOUCH) return;
  const el = canvas && canvas.wrapperEl; if(!el) return;
  const r = el.getBoundingClientRect(); const vh = window.innerHeight;
  if(r.top > vh-80 || r.bottom < 60){ el.scrollIntoView({ behavior:'auto', block:'nearest' }); }
}
function tagId(o){ if(o && !o.__lmid) o.__lmid = ++_lmid; return o; }
// after a project or a step of the history is loaded: the saved ids stay and the counter goes past them, so that a new
// object never takes one in use; an object without one, or with one another object has (a project saved before), takes a new one
function tagLoaded(){
  const objs = canvas.getObjects(), seen = new Set();
  objs.forEach(o => { if(o.__lmid > _lmid) _lmid = o.__lmid; });
  objs.forEach(o => { if(!o.__lmid || seen.has(o.__lmid)) o.__lmid = ++_lmid; seen.add(o.__lmid); o.setCoords(); });
}
function add(o){
  tagId(o);
  canvas.add(o); keepArtboardBack(); canvas.setActiveObject(o); canvas.requestRenderAll();
  announceLayers(); ensureCanvasVisible();
  log(tr('j_add_obj') + (o.text ? ('text «' + o.text.slice(0,20) + '»') : o.type));
  return o;
}
function getActive(){ return canvas.getActiveObject(); }
function eachActive(fn){ canvas.getActiveObjects().forEach(fn); canvas.requestRenderAll(); }

function setCanvasSize(w, h){
  const ow = W, oh = H;
  const objs = canvas.getObjects().filter(o => !o.isGuide && !o.isArtboard);
  if(ow && oh && (w !== ow || h !== oh) && objs.length){
    const rx = w / ow, ry = h / oh;
    objs.forEach(o => { o.set({ left:o.left*rx, top:o.top*ry, scaleX:(o.scaleX||1)*rx, scaleY:(o.scaleY||1)*ry }); o.setCoords(); });
  }
  W = w; H = h;
  recomposeBackground();
  sizeCanvas();
  if(w !== ow || h !== oh){ setTimeout(snapshot, 0); emit('size', { w:W, h:H }); }
}
function sizeCanvas(){
  const vw = Math.max(200, (window.visualViewport && window.visualViewport.width)  || document.documentElement.clientWidth  || window.innerWidth);
  const vh = Math.max(200, (window.visualViewport && window.visualViewport.height) || document.documentElement.clientHeight || window.innerHeight);
  let aw, ah;
  if(container){ const r = container.getBoundingClientRect(); aw = r.width; ah = r.height; }
  else { aw = vw; ah = vh*0.6; }
  const winW = Math.max(60, Math.round(Math.min(aw, vw)));
  const winH = Math.max(60, Math.round(Math.min(ah, vh)));
  _lastClientW = winW;
  canvas.setDimensions({ width: winW, height: winH });
  canvas.backgroundColor = pasteboardColor();
  if(artboardRect){ artboardRect.set({ width: W, height: H }); artboardRect.setCoords(); keepArtboardBack(); }
  fitArtboard();
  canvas.getObjects().forEach(o => o.setCoords());
}
function clampPan(){
  const vpt = canvas.viewportTransform, z = vpt[0];
  const cw = canvas.getWidth(), ch = canvas.getHeight();
  const contentW = W * z, contentH = H * z;
  vpt[4] = contentW <= cw ? (cw - contentW)/2 : Math.min(0, Math.max(cw - contentW, vpt[4]));
  vpt[5] = contentH <= ch ? (ch - contentH)/2 : Math.min(0, Math.max(ch - contentH, vpt[5]));
  canvas.setViewportTransform(vpt);
}
function setViewZoom(z){
  const minZ = baseZoom * 0.3, maxZ = baseZoom * 8;
  z = Math.max(minZ, Math.min(maxZ, z));
  canvas.zoomToPoint(new fabric.Point(canvas.getWidth()/2, canvas.getHeight()/2), z);
  clampPan(); announceView(); canvas.requestRenderAll();
  updateTouchAction();
}
function fitToScreen(){ sizeCanvas(); }
function fitFull(){ fitArtboard(); }
function _isZoomedIn(){ return canvas.getZoom() > baseZoom + 0.001; }
function updateTouchAction(){
  const ta = _isZoomedIn() ? 'none' : 'pan-y';
  [canvas.wrapperEl, canvas.upperCanvasEl, canvas.lowerCanvasEl].forEach(el => { if(el) el.style.setProperty('touch-action', ta, 'important'); });
}

/* ===== pan with finger/mouse over empty space ===== */
let _panning=false, _panMaybe=false, _px=0, _py=0, _sx=0, _sy=0;
function _pt(e){ const t=e.touches&&e.touches[0]; return { x: t?t.clientX:e.clientX, y: t?t.clientY:e.clientY }; }

/* ===== keep objects from running off the canvas ===== */
function keepInBounds(o){
  if(!o || o.isGuide || o.isArtboard) return;
  const keep = 30;
  const c  = o.getCenterPoint();
  const hw = (o.getScaledWidth  ? o.getScaledWidth()  : (o.width ||0)) / 2;
  const hh = (o.getScaledHeight ? o.getScaledHeight() : (o.height||0)) / 2;
  const nx = Math.max(keep - hw, Math.min(W - keep + hw, c.x));
  const ny = Math.max(keep - hh, Math.min(H - keep + hh, c.y));
  if(nx!==c.x || ny!==c.y){ o.setPositionByOrigin(new fabric.Point(nx,ny),'center','center'); o.setCoords(); }
}
function areaWidth(){ return container ? Math.round(container.getBoundingClientRect().width - 24) : (window.innerWidth - 24); }

/* ============ ADDING OBJECTS ============ */
function fitTextWidth(o){ const maxW = W * 0.80; if(o.width && o.width * (o.scaleX||1) > maxW){ o.scaleToWidth(maxW); } o.setCoords(); return o; }
function addHeading(){ return add(fitTextWidth(new fabric.IText(tr('def_logo'), { ...center(), fontFamily:FontForge.DEFAULT_FAMILY, fontWeight:700, fontSize:48, fill:'#3b82f6', textAlign:'center' }))); }
function addText(){ return add(fitTextWidth(new fabric.IText(tr('def_slogan'), { ...center(), fontFamily:FontForge.DEFAULT_FAMILY, fontSize:24, fill:'#94a3b8', textAlign:'center' }))); }

function makeStar(cx, cy, r, fill){
  const pts = []; const spikes = 5, inner = r*0.45;
  for (let i=0;i<spikes*2;i++){ const rad = i%2===0 ? r : inner; const a = (Math.PI/spikes)*i - Math.PI/2; pts.push({ x: Math.cos(a)*rad, y: Math.sin(a)*rad }); }
  return new fabric.Polygon(pts, { ...center(), fill });
}
function makePoly(sides, r, fill){ const pts=[]; for(let i=0;i<sides;i++){ const a=(Math.PI*2/sides)*i - Math.PI/2; pts.push({x:Math.cos(a)*r, y:Math.sin(a)*r}); } return new fabric.Polygon(pts, { ...center(), fill }); }
function makeArrow(angle, fill){ const p=[{x:-75,y:-18},{x:15,y:-18},{x:15,y:-45},{x:75,y:0},{x:15,y:45},{x:15,y:18},{x:-75,y:18}]; return new fabric.Polygon(p, { ...center(), fill, angle }); }
function makeDoubleArrow(fill){ const p=[{x:-80,y:0},{x:-35,y:-40},{x:-35,y:-18},{x:35,y:-18},{x:35,y:-40},{x:80,y:0},{x:35,y:40},{x:35,y:18},{x:-35,y:18},{x:-35,y:40}]; return new fabric.Polygon(p, { ...center(), fill }); }
function makeChevron(fill){ const p=[{x:-25,y:-42},{x:5,y:-42},{x:40,y:0},{x:5,y:42},{x:-25,y:42},{x:10,y:0}]; return new fabric.Polygon(p, { ...center(), fill }); }
function makeCurvedArrow(fill){ const d='M -60 -50 L -60 20 L 30 20 L 30 45 L 75 5 L 30 -35 L 30 -10 L -35 -10 L -35 -50 Z'; return new fabric.Path(d, { ...center(), fill }); }
function makeHeart(fill){ const d='M 0 28 C -46 -8 -78 -36 -40 -62 C -18 -76 0 -58 0 -40 C 0 -58 18 -76 40 -62 C 78 -36 46 -8 0 28 Z'; return new fabric.Path(d, { ...center(), fill }); }
function addShape(type){
  const f = '#3b82f6'; let o;
  switch(type){
    case 'rect':     o = new fabric.Rect({ ...center(), width:180, height:180, fill:f, rx:12, ry:12 }); break;
    case 'circle':   o = new fabric.Circle({ ...center(), radius:95, fill:f }); break;
    case 'ellipse':  o = new fabric.Ellipse({ ...center(), rx:110, ry:75, fill:f }); break;
    case 'triangle': o = new fabric.Triangle({ ...center(), width:190, height:170, fill:f }); break;
    case 'line':     o = new fabric.Line([W/2-100,H/2,W/2+100,H/2], { stroke:f, strokeWidth:8, strokeLineCap:'round' }); break;
    case 'star':     o = makeStar(0,0,100,f); break;
    case 'hexagon':  o = makePoly(6,100,f); break;
    case 'diamond':  o = makePoly(4,100,f); break;
    case 'arrow-right': o = makeArrow(0,f); break;
    case 'arrow-left':  o = makeArrow(180,f); break;
    case 'arrow-up':    o = makeArrow(270,f); break;
    case 'arrow-down':  o = makeArrow(90,f); break;
    case 'arrow-double':o = makeDoubleArrow(f); break;
    case 'chevron':     o = makeChevron(f); break;
    case 'arrow-curved':o = makeCurvedArrow(f); break;
    case 'heart':       o = makeHeart(f); break;
    case 'arrow-ur':    o = makeArrow(315,f); break;
    case 'arrow-dr':    o = makeArrow(45,f); break;
    case 'arrow-dl':    o = makeArrow(135,f); break;
    case 'arrow-ul':    o = makeArrow(225,f); break;
  }
  if(o) add(o);
}
function addImageFromDataURL(dataUrl){
  return new Promise(res => fabric.Image.fromURL(dataUrl, img => {
    img.scaleToWidth(Math.min(240, W*0.6)); img.set({ ...center() }); add(img); res(img);
  }));
}

/* ============ ICONS (Iconify icon sets) ============ */
/* Two ways to get the six icon sets, chosen by the page import map (or setUrls):
   - local: "@iconify-json/<prefix>/icons.json" maps to the set's JSON file
     (Iconify's npm package, kept next to the site). The SVG of an icon is built
     here from the set and the set is handed to the <iconify-icon> component
     with addCollection(), so nothing is requested from another host.
   - online: "iconify-api/" maps to the root of the Iconify API; the names come
     from its /collection endpoint, each SVG from <prefix>/<name>.svg, and the
     <iconify-icon> component fetches what it shows by itself.
   The local set wins when both are mapped. A set is loaded when first shown. */
function libPrefix(lib, style){
  if(lib==='fa') return 'fa6-' + (style || 'solid');
  if(lib==='tabler') return 'tabler';
  if(lib==='phosphor') return 'ph';
  return 'bi';
}
const ICON_PREFIXES = ['bi','fa6-solid','fa6-regular','fa6-brands','tabler','ph'];
const iconSets = {};          // prefix -> the set's JSON (local way)
const iconNames = {};         // prefix -> sorted visible icon names
const iconLoading = {};       // prefix -> Promise
let ICON_SET_URLS = {}, ICONIFY_URL = null;
function iconSetUrl(prefix){
  if (ICON_SET_URLS[prefix]) return ICON_SET_URLS[prefix];
  try { return import.meta.resolve('@iconify-json/' + prefix + '/icons.json'); } catch(e){ return null; }
}
function iconifyBase(){
  if (ICONIFY_URL) return ICONIFY_URL;
  try { return import.meta.resolve('iconify-api/'); } catch(e){ return null; }
}
function setUrls(o){
  if (o && o.iconSets) ICON_SET_URLS = Object.assign({}, ICON_SET_URLS, o.iconSets);
  if (o && o.iconify) ICONIFY_URL = o.iconify.slice(-1) === '/' ? o.iconify : o.iconify + '/';
}
function loadCollection(prefix){
  if (iconLoading[prefix]) return iconLoading[prefix];
  const local = iconSetUrl(prefix), api = local ? null : iconifyBase();
  if (!local && !api){
    log('logo-maker: add "@iconify-json/' + prefix + '/icons.json" or "iconify-api/" to the page import map (or call setUrls({ iconSets }) / setUrls({ iconify }))', 'err');
    return Promise.resolve();
  }
  iconLoading[prefix] = fetch(local || `${api}collection?prefix=${prefix}`)
    .then(r => { if(!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(j => {
      let names;
      if (local){
        iconSets[prefix] = j;
        names = Object.keys(j.icons || {}).filter(n => !j.icons[n].hidden)
          .concat(Object.keys(j.aliases || {}).filter(n => !j.aliases[n].hidden));
        try { addCollection(j); } catch(e){}
      } else {
        names = (j.uncategorized || []).slice();
        if (j.categories) Object.values(j.categories).forEach(arr => names = names.concat(arr));
        if (j.hidden) names = names.filter(n => j.hidden.indexOf(n) < 0);
      }
      iconNames[prefix] = Array.from(new Set(names)).sort();
      emit('icons');
    }).catch(e => { delete iconLoading[prefix]; log('Icon set not loaded: ' + prefix + ' (' + (e && e.message || e) + ')', 'err'); });
  return iconLoading[prefix];
}
/* loads one set (prefix) or, without an argument, all of them */
function ensureIconData(prefix){
  return prefix ? loadCollection(prefix) : Promise.all(ICON_PREFIXES.map(loadCollection)).then(() => {});
}
function iconsLoaded(prefix){ return prefix ? !!iconNames[prefix] : ICON_PREFIXES.every(p => iconNames[p]); }
/* the icon's data with its aliases resolved (parent chain, flips and rotation added up) */
function resolveIcon(set, name){
  let props = {}, n = name, depth = 0;
  while (set.aliases && set.aliases[n] && depth++ < 8){
    const a = set.aliases[n];
    if (a.hFlip) props.hFlip = !props.hFlip;
    if (a.vFlip) props.vFlip = !props.vFlip;
    if (a.rotate) props.rotate = ((props.rotate || 0) + a.rotate) % 4;
    ['left','top','width','height'].forEach(k => { if (a[k] !== undefined && props[k] === undefined) props[k] = a[k]; });
    n = a.parent;
  }
  const icon = set.icons && set.icons[n];
  if (!icon) return null;
  const d = { left:0, top:0, width:set.width || 16, height:set.height || 16 };
  ['left','top','width','height'].forEach(k => { if (icon[k] !== undefined) d[k] = icon[k]; });
  ['left','top','width','height'].forEach(k => { if (props[k] !== undefined) d[k] = props[k]; });
  d.body = icon.body;
  d.hFlip = !!icon.hFlip !== !!props.hFlip; d.vFlip = !!icon.vFlip !== !!props.vFlip;
  d.rotate = ((icon.rotate || 0) + (props.rotate || 0)) % 4;
  return d;
}
function iconSvg(prefix, name, color){
  const set = iconSets[prefix]; if (!set) return null;
  const d = resolveIcon(set, name); if (!d) return null;
  const { left, top, width:w, height:h } = d, tr = [];
  if (d.hFlip) tr.push(`translate(${w + 2 * left} 0) scale(-1 1)`);
  if (d.vFlip) tr.push(`translate(0 ${h + 2 * top}) scale(1 -1)`);
  if (d.rotate) tr.push(`rotate(${d.rotate * 90} ${left + w / 2} ${top + h / 2})`);
  let body = d.body.replace(/currentColor/g, color || '#000000');
  if (tr.length) body = `<g transform="${tr.join(' ')}">${body}</g>`;
  const vw = d.rotate % 2 ? h : w, vh = d.rotate % 2 ? w : h;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${vw}" height="${vh}" viewBox="${left} ${top} ${vw} ${vh}">${body}</svg>`;
}
const ICON_CATEGORIES = [
  { id:'all',      keys:null },
  { id:'arrows',   keys:['arrow','chevron','caret','sort','return'] },
  { id:'social',   keys:['facebook','instagram','twitter','x-','youtube','whatsapp','telegram','linkedin','tiktok','discord','github','google','apple','microsoft','android','windows','amazon','paypal','spotify','twitch','reddit','pinterest','snapchat','slack','figma','react','node','python','java','html','css','docker','wordpress','steam','playstation','xbox','dribbble','behance','medium','chrome','firefox','safari','edge'] },
  { id:'emotions', keys:['heart','emoji','smile','face','hand-thumbs','star','happy','sad'] },
  { id:'nature',   keys:['sun','moon','cloud','snow','droplet','tree','flower','leaf','water','fire','lightning','rain','wind','thermometer','umbrella','bug','seedling','mountain','paw'] },
  { id:'food',     keys:['cup','coffee','egg','cake','pizza','utensils','mug','wine','beer','food','bag','basket','cart','bread','apple-','candy','ice'] },
  { id:'transport',keys:['car','bus','truck','bicycle','plane','airplane','train','rocket','anchor','compass','ship','taxi','motorcycle','scooter','fuel'] },
  { id:'tech',     keys:['cpu','gear','phone','laptop','mobile','camera','headphone','controller','robot','code','keyboard','wifi','bluetooth','battery','tv','display','printer','mouse','usb','hdd','server','terminal','plug'] },
  { id:'business', keys:['briefcase','graph','chart','bank','wallet','coin','cash','money','tag','bag','building','shop','store','calculator','clipboard','percent','credit'] },
  { id:'people',   keys:['person','people','user','hand','award','trophy','medal','shield','check','flag','bell','key','lock','crown','gem','gift','star','bookmark'] },
  { id:'shapes',   keys:['circle','square','triangle','hexagon','diamond','pentagon','octagon','badge','shapes','app','grid','bounding'] },
  { id:'media',    keys:['music','play','pause','stop','volume','mic','film','video','image','camera','speaker','record','note','headphone','broadcast'] },
  { id:'edit',     keys:['file','folder','pencil','pen','brush','palette','scissors','eraser','crop','type','text','paint','ruler','clipboard','trash','save','download','upload','copy'] },
];
// Full filtered icon list for the current selection (page handles pagination)
function iconList({ lib, faStyle, category, filter } = {}){
  const f = (filter||'').toLowerCase().trim();
  let all = (iconNames[libPrefix(lib, faStyle)] || []).slice();
  const cat = ICON_CATEGORIES.find(c => c.id === category);
  if(cat && cat.keys){ all = all.filter(n => cat.keys.some(k => n.includes(k))); }
  return f ? all.filter(n => n.includes(f)) : all;
}
function loadIconObject(lib, name, color, style){
  const prefix = libPrefix(lib, style);
  const toObject = svg => new Promise((res, rej) => {
    if (!svg || /^404/.test(svg)) { rej(new Error('logo-maker: no icon ' + prefix + ':' + name)); return; }
    fabric.loadSVGFromString(svg, (objects, options) => { res(fabric.util.groupSVGElements(objects, options)); });
  });
  if (iconSetUrl(prefix)) return loadCollection(prefix).then(() => toObject(iconSvg(prefix, name, color)));
  const api = iconifyBase();
  if (!api) return Promise.reject(new Error('logo-maker: no icon source in the page import map'));
  return fetch(`${api}${prefix}/${name}.svg?color=${encodeURIComponent(color||'#000000')}`)
    .then(r => { if(!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(toObject);
}
function makeBadgeBg(type, size, color, stroke, strokeW){
  const common = { fill:color, originX:'center', originY:'center', left:0, top:0 };
  if (stroke && strokeW>0) Object.assign(common, { stroke, strokeWidth:strokeW });
  if (type==='circle') return new fabric.Circle({ radius:size/2, ...common });
  const r = type==='rounded' ? size*0.2 : 0;
  return new fabric.Rect({ width:size, height:size, rx:r, ry:r, ...common });
}
// Add an icon using explicit options (page gathers them from its inputs)
function addIcon(opts){
  const p = { lib:'bi', name:'star', color:'#3b82f6', faStyle:'solid', bgType:'none', bgColor:'#e2e8f0', strokeW:0, strokeColor:'#0f172a', ...opts };
  return loadIconObject(p.lib, p.name, p.color, p.faStyle).then(icon => {
    if (p.bgType === 'none'){ icon.scaleToWidth(140); icon.set({ ...center() }); add(icon); return; }
    icon.scaleToWidth(90);
    icon.set({ originX:'center', originY:'center', left:0, top:0 });
    const s = Math.max(icon.getScaledWidth(), icon.getScaledHeight()) * 1.9;
    const bg = makeBadgeBg(p.bgType, s, p.bgColor, p.strokeColor, p.strokeW);
    add(new fabric.Group([bg, icon], { ...center() }));
  }).catch(() => { log(tr('j_icon_err') + p.name, 'err'); throw new Error('icon'); });
}
function recolor(obj, color){ if (obj._objects) obj._objects.forEach(ch => ch.set('fill', color)); else obj.set('fill', color); }
function firstFill(o){
  if(!o) return null;
  if(typeof o.fill==='string' && o.fill) return o.fill;
  const kids = o._objects || (o.getObjects && o.getObjects());
  if(kids && kids.length){ for(const k of kids){ const f=firstFill(k); if(f) return f; } }
  return null;
}
function firstStroke(o){
  if(!o) return null;
  if(typeof o.stroke==='string' && o.stroke) return { color:o.stroke, width:o.strokeWidth||0 };
  const kids = o._objects || (o.getObjects && o.getObjects());
  if(kids && kids.length){ for(const k of kids){ const s=firstStroke(k); if(s) return s; } }
  return null;
}

/* ================= GRADIENT ENGINE ================= */
function gradStops(def){
  let s = (def.stops||['#6366f1','#ec4899']).filter(Boolean);
  if(!s.length) s=['#6366f1','#ec4899'];
  if(s.length===1) s=[s[0],s[0]];
  return s.map((c,i)=>({ offset: i/(s.length-1), color:c }));
}
function angleCoords(angle, w, h){
  const a=(angle||0)*Math.PI/180, dx=Math.cos(a), dy=Math.sin(a), hw=w/2, hh=h/2;
  const t=Math.min(Math.abs(dx)>1e-6?hw/Math.abs(dx):1e9, Math.abs(dy)>1e-6?hh/Math.abs(dy):1e9);
  return { x1:hw-dx*t, y1:hh-dy*t, x2:hw+dx*t, y2:hh+dy*t };
}
function paintFor(def, w, h){
  if(!def || def.mode==='color' || !def.type) return (def&&def.color) || '#3b82f6';
  w=Math.max(2,Math.round(w||100)); h=Math.max(2,Math.round(h||100));
  const stops=gradStops(def);
  if(def.type==='linear'){ return new fabric.Gradient({ type:'linear', coords:angleCoords(def.angle,w,h), colorStops:stops }); }
  if(def.type==='radial'){ return new fabric.Gradient({ type:'radial', coords:{x1:w/2,y1:h/2,r1:0,x2:w/2,y2:h/2,r2:Math.max(w,h)/2}, colorStops:stops }); }
  const cv=document.createElement('canvas'); cv.width=w; cv.height=h; const x=cv.getContext('2d');
  if(def.type==='conic' && x.createConicGradient){
    const g=x.createConicGradient((def.angle||0)*Math.PI/180, w/2, h/2);
    const cols=stops.map(s=>s.color), n=cols.length;
    cols.forEach((c,i)=> g.addColorStop(i/n, c)); g.addColorStop(1, cols[0]);
    x.fillStyle=g; x.fillRect(0,0,w,h);
  } else if(def.type==='conic'){
    const g=x.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.max(w,h)/2);
    stops.forEach(s=>g.addColorStop(s.offset,s.color)); x.fillStyle=g; x.fillRect(0,0,w,h);
  } else {
    x.fillStyle=stops[0].color; x.fillRect(0,0,w,h);
    const pts=[[0,0],[w,0],[0,h],[w,h],[w/2,h/2]];
    stops.forEach((s,i)=>{ const p=pts[i%pts.length], r=Math.max(w,h)*0.75;
      const g=x.createRadialGradient(p[0],p[1],0,p[0],p[1],r);
      g.addColorStop(0,s.color); g.addColorStop(1,'rgba(0,0,0,0)'); x.fillStyle=g; x.fillRect(0,0,w,h); });
  }
  return new fabric.Pattern({ source:cv, repeat:'no-repeat' });
}
function paintObjectFill(o, def){
  if(o._objects){ o._objects.forEach(ch => ch.set('fill', paintFor(def, ch.width, ch.height))); }
  else { o.set('fill', paintFor(def, o.width, o.height)); }
  o.dirty=true;
}
const GRAD_TYPES = ['linear','radial','conic','mesh'];

/* ============ STYLED ICONS & BADGE ============ */
function buildBadge(o){
  const p = { lib:'bi', ic:'#ffffff', bg:'circle', bgColor:'#3b82f6', stroke:null, strokeW:0, size:180, style:'solid', ...o };
  return loadIconObject(p.lib, p.name, p.ic, p.style).then(icon => {
    icon.scaleToWidth(p.size*0.5);
    icon.set({ originX:'center', originY:'center', left:0, top:0 });
    if (p.bg === 'none'){ icon.scaleToWidth(p.size*0.8); icon.set({ ...center() }); return add(icon); }
    const bg = makeBadgeBg(p.bg, p.size, p.bgColor, p.stroke, p.strokeW);
    return add(new fabric.Group([bg, icon], { ...center() }));
  }).catch(()=>{});
}
const STYLED_ICONS = [
  { name:'instagram', bg:'rounded', bgColor:'#E4405F', ic:'#ffffff' },
  { name:'facebook', bg:'circle',  bgColor:'#1877F2', ic:'#ffffff' },
  { name:'twitter-x', bg:'circle',  bgColor:'#000000', ic:'#ffffff' },
  { name:'youtube', bg:'rounded', bgColor:'#FF0000', ic:'#ffffff' },
  { name:'whatsapp', bg:'circle',  bgColor:'#25D366', ic:'#ffffff' },
  { name:'telegram', bg:'circle',  bgColor:'#26A5E4', ic:'#ffffff' },
  { name:'linkedin', bg:'rounded', bgColor:'#0A66C2', ic:'#ffffff' },
  { name:'tiktok', bg:'rounded', bgColor:'#000000', ic:'#ffffff' },
  { name:'discord', bg:'rounded', bgColor:'#5865F2', ic:'#ffffff' },
  { name:'github', bg:'circle',  bgColor:'#181717', ic:'#ffffff' },
  { name:'messenger', bg:'rounded', bgColor:'#0084FF', ic:'#ffffff' },
  { name:'pinterest', bg:'circle',  bgColor:'#BD081C', ic:'#ffffff' },
  { name:'reddit', bg:'circle',  bgColor:'#FF4500', ic:'#ffffff' },
  { name:'twitch', bg:'rounded', bgColor:'#9146FF', ic:'#ffffff' },
  { name:'rocket-takeoff-fill', bg:'circle',  bgColor:'#3b82f6', ic:'#ffffff' },
  { name:'lightning-charge-fill', bg:'rounded', bgColor:'#f59e0b', ic:'#1f2937' },
  { name:'heart-fill', bg:'circle',  bgColor:'#ef4444', ic:'#ffffff' },
  { name:'leaf', bg:'circle',  bgColor:'#22c55e', ic:'#ffffff' },
  { name:'cpu-fill', bg:'rounded', bgColor:'#0f172a', ic:'#22d3ee' },
  { name:'star-fill', bg:'circle',  bgColor:'#8b5cf6', ic:'#ffffff' },
  { name:'cup-hot-fill', bg:'circle',  bgColor:'#78350f', ic:'#fde68a' },
  { name:'code-slash', bg:'rounded', bgColor:'#111827', ic:'#34d399' },
  { name:'gem', bg:'circle',  bgColor:'#06b6d4', ic:'#ffffff' },
  { name:'shield-fill', bg:'circle',  bgColor:'#ffffff', ic:'#2563eb', stroke:'#2563eb', strokeW:10 },
  { name:'camera-fill', bg:'rounded', bgColor:'#e11d48', ic:'#ffffff' },
  { name:'music-note-beamed', bg:'circle',  bgColor:'#7c3aed', ic:'#ffffff' },
];

/* ============ READY-MADE LOGOS ============ */
function _circle(cx,cy,r,o={}){ return new fabric.Circle({ left:cx, top:cy, originX:'center', originY:'center', radius:r, fill:'', ...o }); }
function _rect(cx,cy,w,h,o={}){ return new fabric.Rect({ left:cx, top:cy, originX:'center', originY:'center', width:w, height:h, ...o }); }
function _text(cx,cy,str,o={}){ return new fabric.IText(str, { left:cx, top:cy, originX:'center', originY:'center', textAlign:'center', ...o }); }
function _polyN(cx,cy,sides,r,o={}){ const p=[]; for(let i=0;i<sides;i++){ const a=(Math.PI*2/sides)*i-Math.PI/2; p.push({x:Math.cos(a)*r,y:Math.sin(a)*r}); } return new fabric.Polygon(p,{ left:cx, top:cy, originX:'center', originY:'center', ...o }); }
function _iconObj(name,color,w,cx,cy){ return loadIconObject('bi',name,color).then(g=>{ g.scaleToWidth(w); g.set({ left:cx, top:cy, originX:'center', originY:'center' }); return g; }); }
function _arcText(cx,cy,r,str,o={},arc='top'){
  const chars=[...str], n=chars.length;
  const span=(o.span||120)*Math.PI/180;
  const mid = arc==='top' ? -Math.PI/2 : Math.PI/2;
  const start = mid - (arc==='top'? span/2 : -span/2);
  const step = span/(n>1?n-1:1) * (arc==='top'?1:-1);
  const letters=chars.map((ch,i)=>{ const a=start+step*i;
    return new fabric.Text(ch,{ left:Math.cos(a)*r, top:Math.sin(a)*r, originX:'center', originY:'center',
      angle: a*180/Math.PI + (arc==='top'?90:-90),
      fontFamily:o.fontFamily||'Oswald', fontSize:o.fontSize||24, fill:o.fill||'#111827',
      fontWeight:o.fontWeight||'normal', fontStyle:o.fontStyle||'normal', underline:!!o.underline }); });
  const g=new fabric.Group(letters,{ originX:'center', originY:'center' }); g.set({ left:cx, top:cy }); return g;
}
const TEMPLATES = [
  { id:'vintage', key:'tpl_vintage',
    make(cx,cy,s){ const o=[ _circle(cx,cy,118*s,{stroke:'#b45309',strokeWidth:6*s}), _circle(cx,cy,100*s,{stroke:'#b45309',strokeWidth:2*s}),
      _arcText(cx,cy,92*s,'★ PREMIUM QUALITY ★',{fill:'#b45309',fontSize:22*s,span:210},'top'),
      _arcText(cx,cy,92*s,'EST · 2025',{fill:'#b45309',fontSize:18*s,span:80},'bottom') ];
      return _iconObj('gem','#b45309',70*s,cx,cy-4*s).then(g=>[...o,g]); } },
  { id:'corp', key:'tpl_corp',
    make(cx,cy,s){ return Promise.resolve([
      _rect(cx-118*s,cy,92*s,92*s,{rx:18*s,ry:18*s,fill:'#1d4ed8'}),
      _text(cx-118*s,cy,'N',{fontFamily:'Poppins',fontWeight:800,fontSize:56*s,fill:'#fff'}),
      new fabric.IText('NOVA',{left:cx-56*s,top:cy-16*s,originX:'left',originY:'center',fontFamily:'Poppins',fontWeight:800,fontSize:46*s,fill:'#0f172a'}),
      new fabric.IText('digital agency',{left:cx-54*s,top:cy+24*s,originX:'left',originY:'center',fontFamily:'Poppins',fontSize:18*s,fill:'#64748b',charSpacing:180}),
    ]); } },
  { id:'wordmark', key:'tpl_wordmark',
    make(cx,cy,s){ return Promise.resolve([
      _text(cx,cy-16*s,'ATELIER',{fontFamily:'Cormorant Garamond',fontWeight:700,fontSize:70*s,fill:'#0f172a',charSpacing:120}),
      _rect(cx,cy+28*s,210*s,2*s,{fill:'#0f172a'}),
      _text(cx,cy+48*s,'STUDIO · PARIS',{fontFamily:'Cormorant Garamond',fontSize:20*s,fill:'#475569',charSpacing:200}),
    ]); } },
  { id:'shield', key:'tpl_shield',
    make(cx,cy,s){ const d=`M ${cx} ${cy-110*s} L ${cx+90*s} ${cy-70*s} L ${cx+90*s} ${cy+10*s} Q ${cx+90*s} ${cy+90*s} ${cx} ${cy+120*s} Q ${cx-90*s} ${cy+90*s} ${cx-90*s} ${cy+10*s} L ${cx-90*s} ${cy-70*s} Z`;
      const o=[ new fabric.Path(d,{fill:'#dc2626',stroke:'#111827',strokeWidth:6*s}) ];
      return _iconObj('lightning-charge-fill','#fff',66*s,cx,cy-34*s).then(g=>[...o,g,
        _text(cx,cy+46*s,'THUNDER',{fontFamily:'Bebas Neue',fontSize:46*s,fill:'#fff',charSpacing:80}) ]); } },
  { id:'coffee', key:'tpl_coffee',
    make(cx,cy,s){ const o=[ _circle(cx,cy,120*s,{fill:'#78350f'}), _circle(cx,cy,104*s,{stroke:'#fde68a',strokeWidth:2*s}),
      _arcText(cx,cy,96*s,'· FRESH COFFEE ·',{fill:'#fde68a',fontFamily:'Playfair Display',fontSize:22*s,span:200},'top'),
      _arcText(cx,cy,96*s,'ROASTERY',{fill:'#fde68a',fontFamily:'Playfair Display',fontSize:20*s,span:70},'bottom') ];
      return _iconObj('cup-hot-fill','#fde68a',70*s,cx,cy-4*s).then(g=>[...o,g]); } },
  { id:'tech', key:'tpl_tech',
    make(cx,cy,s){ const o=[ _polyN(cx,cy-8*s,6,88*s,{fill:'#0f172a'}) ];
      return _iconObj('cpu-fill','#22d3ee',70*s,cx,cy-8*s).then(g=>[...o,g,
        _text(cx,cy+112*s,'QUANTUM',{fontFamily:'Orbitron',fontWeight:700,fontSize:38*s,fill:'#0f172a',charSpacing:60}),
        _text(cx,cy+144*s,'systems',{fontFamily:'Orbitron',fontSize:16*s,fill:'#06b6d4',charSpacing:280}) ]); } },
  { id:'luxury', key:'tpl_luxury',
    make(cx,cy,s){ return Promise.resolve([
      _rect(cx,cy,210*s,210*s,{stroke:'#a16207',strokeWidth:2*s}),
      _rect(cx,cy,190*s,190*s,{stroke:'#a16207',strokeWidth:1*s}),
      _text(cx,cy-14*s,'L & M',{fontFamily:'Cinzel',fontWeight:700,fontSize:56*s,fill:'#a16207'}),
      _rect(cx,cy+26*s,120*s,1*s,{fill:'#a16207'}),
      _text(cx,cy+44*s,'JEWELLERY',{fontFamily:'Cinzel',fontSize:16*s,fill:'#a16207',charSpacing:200}),
    ]); } },
  { id:'nature', key:'tpl_nature',
    make(cx,cy,s){ const o=[ _circle(cx,cy-34*s,78*s,{fill:'#dcfce7',stroke:'#16a34a',strokeWidth:4*s}) ];
      return _iconObj('tree-fill','#16a34a',66*s,cx,cy-34*s).then(g=>[...o,g,
        _text(cx,cy+66*s,'GREEN LIFE',{fontFamily:'Comfortaa',fontWeight:700,fontSize:34*s,fill:'#166534'}),
        _text(cx,cy+96*s,'natural · organic · pure',{fontFamily:'Comfortaa',fontSize:16*s,fill:'#16a34a',charSpacing:120}) ]); } },
  { id:'axis', key:'tpl_axis',
    make(cx,cy,s){ const grad=new fabric.Gradient({ type:'linear', gradientUnits:'percentage', coords:{x1:0,y1:0,x2:1,y2:1}, colorStops:[{offset:0,color:'#6366f1'},{offset:0.5,color:'#8b5cf6'},{offset:1,color:'#ec4899'}] });
      return Promise.resolve([
        _circle(cx,cy-34*s,82*s,{fill:grad}),
        _text(cx,cy-36*s,'A',{fontFamily:'Poppins',fontWeight:800,fontSize:92*s,fill:'#ffffff'}),
        _text(cx,cy+70*s,'AXIS',{fontFamily:'Poppins',fontWeight:800,fontSize:44*s,fill:'#0f172a',charSpacing:140}),
        _text(cx,cy+102*s,'creative studio',{fontFamily:'Poppins',fontSize:15*s,fill:'#64748b',charSpacing:320}),
      ]); } },
  { id:'alpine', key:'tpl_alpine',
    make(cx,cy,s){ return Promise.resolve([
      _rect(cx,cy,224*s,224*s,{rx:40*s,ry:40*s,fill:'#0f3d3e'}),
      _circle(cx+50*s,cy-56*s,20*s,{fill:'#fbbf24'}),
      new fabric.Triangle({left:cx-30*s,top:cy+2*s,originX:'center',originY:'center',width:160*s,height:120*s,fill:'#5eead4'}),
      new fabric.Triangle({left:cx+48*s,top:cy+14*s,originX:'center',originY:'center',width:116*s,height:90*s,fill:'#2dd4bf'}),
      _rect(cx,cy+54*s,186*s,2*s,{fill:'#5eead4'}),
      _text(cx,cy+78*s,'ALPINE',{fontFamily:'Oswald',fontWeight:700,fontSize:36*s,fill:'#f0fdfa',charSpacing:140}),
      _text(cx,cy+104*s,'EXPEDITION CO',{fontFamily:'Oswald',fontSize:13*s,fill:'#5eead4',charSpacing:280}),
    ]); } },
  { id:'barber', key:'tpl_barber',
    make(cx,cy,s){ const o=[ _circle(cx,cy,118*s,{fill:'#0f172a'}), _circle(cx,cy,100*s,{stroke:'#e2b04a',strokeWidth:2*s}),
      _arcText(cx,cy,92*s,'★ BARBER SHOP ★',{fill:'#e2b04a',fontFamily:'Oswald',fontSize:21*s,span:205},'top'),
      _arcText(cx,cy,92*s,'SINCE 1998',{fill:'#e2b04a',fontFamily:'Oswald',fontSize:17*s,span:70},'bottom') ];
      return _iconObj('scissors','#e2b04a',64*s,cx,cy-2*s).then(g=>[...o,g]); } },
  { id:'gym', key:'tpl_gym',
    make(cx,cy,s){ const o=[ _polyN(cx,cy-6*s,6,94*s,{fill:'#111827'}), _polyN(cx,cy-6*s,6,80*s,{stroke:'#f43f5e',strokeWidth:4*s}) ];
      return _iconObj('lightning-charge-fill','#f43f5e',58*s,cx,cy-6*s).then(g=>[...o,g,
        _text(cx,cy+118*s,'POWER GYM',{fontFamily:'Anton',fontSize:42*s,fill:'#111827',charSpacing:40}),
        _text(cx,cy+148*s,'TRAIN · HARD',{fontFamily:'Oswald',fontSize:15*s,fill:'#f43f5e',charSpacing:240}) ]); } },
  { id:'bakery', key:'tpl_bakery',
    make(cx,cy,s){ const o=[ _circle(cx,cy-34*s,78*s,{fill:'#fde4ef',stroke:'#db2777',strokeWidth:4*s}) ];
      return _iconObj('cake2','#db2777',62*s,cx,cy-34*s).then(g=>[...o,g,
        _text(cx,cy+56*s,'Sweet Bakery',{fontFamily:'Pacifico',fontSize:42*s,fill:'#be185d'}),
        _text(cx,cy+96*s,'HANDMADE WITH LOVE',{fontFamily:'Nunito',fontWeight:800,fontSize:13*s,fill:'#db2777',charSpacing:200}) ]); } },
  { id:'estate', key:'tpl_estate',
    make(cx,cy,s){ const o=[ _rect(cx,cy-30*s,152*s,152*s,{rx:20*s,ry:20*s,fill:'#1e3a8a'}) ];
      return _iconObj('house-door-fill','#ffffff',78*s,cx,cy-30*s).then(g=>[...o,g,
        _text(cx,cy+72*s,'SUMMIT HOMES',{fontFamily:'Montserrat',fontWeight:900,fontSize:30*s,fill:'#1e3a8a',charSpacing:40}),
        _text(cx,cy+100*s,'REAL ESTATE GROUP',{fontFamily:'Montserrat',fontSize:13*s,fill:'#64748b',charSpacing:200}) ]); } },
];
function applyTemplate(id){
  const t = TEMPLATES.find(x => x.id === id); if(!t) return;
  t.make(W/2, H/2, 1).then(objs => {
    objs = objs.filter(Boolean);
    canvas.discardActiveObject();
    objs.forEach(o => { tagId(o); canvas.add(o); });
    const sel = new fabric.ActiveSelection(objs, { canvas });
    canvas.setActiveObject(sel);
    canvas.requestRenderAll(); announceLayers(); snapshot();
    log(tr('j_logo_add') + tr(t.key) + ' (' + objs.length + ')');
  }).catch(e => log(tr('j_logo_err') + e, 'err'));
}
/* The small picture of a template, drawn into a <canvas> of the page (its width and height are the pixels): the page
   shows that canvas itself, so no picture is read back from a canvas (what browsers take for fingerprinting). The fonts of
   its texts are loaded first (at most 4 s). Resolves to the canvas. */
function drawTemplateThumb(id, canvasEl){
  const t = TEMPLATES.find(x => x.id === id);
  if(!t) return Promise.reject(new Error('logo-maker: no template ' + id));
  if(!canvasEl || !canvasEl.getContext) return Promise.reject(new Error('logo-maker: drawTemplateThumb needs a <canvas>'));
  const S = Math.min(canvasEl.width, canvasEl.height);
  return t.make(S/2, S/2, 0.34 * S / 120).then(objs => {
    objs = objs.filter(Boolean);
    const texts = objs.filter(o => typeof o.fontFamily === 'string' && o.initDimensions);
    const heavy = w => w === 'bold' || +w >= 600;
    const fonts = Promise.all(texts.map(o => FontForge.useFamily(o.fontFamily, { bold: heavy(o.fontWeight) }).catch(() => {})));
    return Promise.race([fonts, new Promise(r => setTimeout(r, 4000))]).then(() => {
      texts.forEach(o => { if(fabric.util.clearFabricFontCache) fabric.util.clearFabricFontCache(o.fontFamily); o.initDimensions(); o.setCoords(); });
      const work = document.createElement('canvas'); work.width = S; work.height = S;
      const sc = new fabric.StaticCanvas(work, { width:S, height:S, backgroundColor:'#f8fafc', enableRetinaScaling:false, renderOnAddRemove:false });
      objs.forEach(o => sc.add(o));
      sc.renderAll();
      const x = canvasEl.getContext('2d');
      x.clearRect(0, 0, canvasEl.width, canvasEl.height);
      x.drawImage(work, Math.round((canvasEl.width - S) / 2), Math.round((canvasEl.height - S) / 2));
      if(sc.dispose) sc.dispose();
      return canvasEl;
    });
  });
}
/* The same picture (120 pixels) as a PNG data URL, for a page that wants an image. */
function templateThumb(id){
  const el = document.createElement('canvas'); el.width = el.height = 120;
  return drawTemplateThumb(id, el).then(c => c.toDataURL('image/png'));
}

/* ============ BACKGROUND PATTERNS & COMPOSITION ============ */
const PATTERN_DEFS = [
  { id:'dots',      s:[24,24], make:(fg,bg)=>`<rect width="24" height="24" fill="${bg}"/><circle cx="12" cy="12" r="3" fill="${fg}"/>` },
  { id:'grid',      s:[26,26], make:(fg,bg)=>`<rect width="26" height="26" fill="${bg}"/><path d="M0 0 H26 M0 0 V26" stroke="${fg}" stroke-width="2" fill="none"/>` },
  { id:'diagonal',  s:[20,20], make:(fg,bg)=>`<rect width="20" height="20" fill="${bg}"/><path d="M-5 5 L5 -5 M0 20 L20 0 M15 25 L25 15" stroke="${fg}" stroke-width="3" fill="none"/>` },
  { id:'honeycomb', s:[30,17], make:(fg,bg)=>`<rect width="30" height="17" fill="${bg}"/><path d="M0 8.5 L7.5 0 L22.5 0 L30 8.5 L22.5 17 L7.5 17 Z" fill="none" stroke="${fg}" stroke-width="1.8"/>` },
  { id:'zigzag',    s:[24,14], make:(fg,bg)=>`<rect width="24" height="14" fill="${bg}"/><path d="M0 12 L6 3 L12 12 L18 3 L24 12" fill="none" stroke="${fg}" stroke-width="2.4"/>` },
  { id:'crosses',   s:[24,24], make:(fg,bg)=>`<rect width="24" height="24" fill="${bg}"/><path d="M12 5 V19 M5 12 H19" stroke="${fg}" stroke-width="2" fill="none"/>` },
  { id:'waves',     s:[40,20], make:(fg,bg)=>`<rect width="40" height="20" fill="${bg}"/><path d="M0 10 Q10 0 20 10 T40 10" stroke="${fg}" stroke-width="2" fill="none"/>` },
  { id:'circles',   s:[28,28], make:(fg,bg)=>`<rect width="28" height="28" fill="${bg}"/><circle cx="14" cy="14" r="9" fill="none" stroke="${fg}" stroke-width="2"/>` },
  { id:'triangles', s:[28,26], make:(fg,bg)=>`<rect width="28" height="26" fill="${bg}"/><path d="M14 4 L25 22 L3 22 Z" fill="none" stroke="${fg}" stroke-width="1.8"/>` },
  { id:'brick',     s:[32,20], make:(fg,bg)=>`<rect width="32" height="20" fill="${bg}"/><path d="M0 0 H32 M0 10 H32 M16 0 V10 M8 10 V20 M24 10 V20" stroke="${fg}" stroke-width="1.5" fill="none"/>` },
];
function drawCheckerOnCtx(x, w, h){
  const dark = DARK;
  const a = dark ? '#2a2f37' : '#ffffff', b = dark ? '#363c46' : '#e6e9ef', t=10;
  x.fillStyle=a; x.fillRect(0,0,w,h);
  x.fillStyle=b;
  for(let yy=0; yy<h; yy+=t) for(let xx=0; xx<w; xx+=t){ if(((xx/t|0)+(yy/t|0))%2===0) x.fillRect(xx,yy,t,t); }
}

/* The artboard background is an ImageForge.Background description (usually { type:"layers", layers:[…] }, the first on top).
   The older layer list of this module ([{ type:"color"|"gradient"|"pattern", on, opacity 0-100, … }], first on top) is
   still read. */
/* the old patterns of this module, as the ImageForge.Background patterns that draw them exactly: name, tile size, line width */
const OLD_PATTERNS = { dots:['dots',24,3], grid:['grid',26,1], diagonal:['diagonal-lines',20,3], honeycomb:['honeycomb',30,1.8], zigzag:['zigzag-line',24,2.4],
  crosses:['plus',24,2], waves:['waves',40,2], circles:['circles',28,2], triangles:['triangle-outline',28,1.8], brick:['brick',32,1.5] };
function backgroundOf(config){
  if(!Array.isArray(config)) return BackForge.normalize(config || { type:'transparent' });
  return BackForge.normalize({ type:'layers', layers: config.map(function(L){
    const base = { on: !!L.on, opacity: (L.opacity==null ? 100 : L.opacity) / 100 };
    if(L.type==='color') return Object.assign(base, { type:'color', color: L.color || '#000000' });
    if(L.type==='gradient'){
      const k = L.kind || 'linear', st = (L.stops || []).filter(Boolean);
      const stops = k==='conic' ? st.map(function(c,i){ return { color:c, at: st.length ? i/st.length : 0 }; }) : st;
      return Object.assign(base, { type:'gradient', gradient:{ kind:k, angle:(L.angle||0)+90, stops:stops } });
    }
    const m = OLD_PATTERNS[L.pattern] || OLD_PATTERNS.dots;
    return Object.assign(base, { type:'pattern', pattern:{ name:m[0], color: L.color || '#475569', background:'transparent', size:m[1], thickness:m[2] } });
  }) });
}
let _lastBg = BackForge.normalize({ type:'transparent' }), _bgSeq = 0;   // remembered so size changes can recompose
function recomposeBackground(config){
  if(config !== undefined) _lastBg = backgroundOf(config);
  if(!artboardRect) return;
  const w=W, h=H, my=++_bgSeq;
  BackForge.toCanvas(_lastBg, w, h).then(function(exp){
    if(my !== _bgSeq) return;
    _bgExportCanvas = exp;
    const scr=document.createElement('canvas'); scr.width=w; scr.height=h; const sx=scr.getContext('2d');
    drawCheckerOnCtx(sx,w,h); sx.drawImage(exp,0,0);
    artboardRect.set('fill', new fabric.Pattern({ source:scr, repeat:'no-repeat' }));
    keepArtboardBack(); canvas.requestRenderAll();
  }).catch(function(){});
}

/* ============ named colors: ImageMagick's, from image-forge (listNamedColors below) ============ */
/* ============ gradient presets (data only; page builds the pickers) ============ */
const NAMED_GRADS = [
  {k:'gr_ocean',c:['#0ea5e9','#8b5cf6']},{k:'gr_sunset',c:['#f97316','#ec4899']},{k:'gr_forest',c:['#16a34a','#065f46']},
  {k:'gr_berry',c:['#ec4899','#8b5cf6']},{k:'gr_sky',c:['#38bdf8','#6366f1']},{k:'gr_flame',c:['#f59e0b','#ef4444']},
  {k:'gr_mint',c:['#2dd4bf','#22c55e']},{k:'gr_night',c:['#1e293b','#6366f1']},
];

/* ============ PROPERTIES / SELECTION STATE ============ */
function badgeParts(o){
  if(o && o.type==='group' && o._objects && o._objects.length===2){
    const shapes=['circle','rect','ellipse','polygon','triangle'];
    const [a,b]=o._objects;
    if(shapes.includes(a.type)) return { bg:a, icon:b };
  }
  return null;
}
function partColor(part){ const t = (part._objects && part._objects[0]) ? part._objects[0] : part; return toHex(typeof t.fill==='string' ? t.fill : '#000000'); }
function recolorPart(part, color){ recolor(part, color); const o=getActive(); if(o) o.dirty=true; canvas.requestRenderAll(); snapshot(); }
function toHex(c){ if(!c||typeof c!=='string')return '#000000'; if(c[0]==='#')return c.slice(0,7); const m=c.match(/\d+/g); if(!m)return '#000000'; return '#'+m.slice(0,3).map(x=>(+x).toString(16).padStart(2,'0')).join(''); }

function getSelection(){
  const o = getActive();
  if(!o) return { has:false };
  const isText = o.type==='i-text' || o.type==='textbox' || o.type==='text';
  const isCurved = !!o.isCurved;
  const st = { has:true, isText, isCurved };
  if(isCurved){ const cu=o.curved||{}; st.text=cu.text||''; st.font={ family:cu.fontFamily||'Oswald', size:cu.fontSize||30, charSpacing:0, lineHeight:1.16, bold:(cu.fontWeight==='bold'||cu.fontWeight>=700), italic:cu.fontStyle==='italic', underline:!!cu.underline }; }
  else if(isText){ st.text=o.text||''; st.font={ family:o.fontFamily||'Montserrat', size:o.fontSize||40, charSpacing:o.charSpacing||0, lineHeight:o.lineHeight||1.16, bold:(o.fontWeight==='bold'||o.fontWeight===700||o.fontWeight===900), italic:o.fontStyle==='italic', underline:!!o.underline }; }
  st.fill = toHex(firstFill(o) || '#3b82f6');
  const str = firstStroke(o);
  st.stroke = toHex((str && str.color) || o.stroke || '#000000');
  st.strokeWidth = (str ? str.width : o.strokeWidth) || 0;
  st.opacity = Math.round((o.opacity==null?1:o.opacity)*100);
  st.angle = Math.round(o.angle||0);
  const sh = o.shadow;
  st.shadow = sh ? { on:true, color:toHex(sh.color||'#000'), blur:sh.blur||10, x:sh.offsetX||0, y:sh.offsetY||0 } : { on:false, color:'#000000', blur:10, x:6, y:6 };
  const parts = badgeParts(o);
  st.badge = parts ? { has:true, iconColor:partColor(parts.icon), bgColor:partColor(parts.bg) } : { has:false };
  return st;
}
function announceSelection(){ emit('selection', getSelection()); }

/* ===== text ===== */
let lastTextObj = null;
let _curvedT;
function setText(val){
  const act = getActive();
  if(act && act.isCurved){
    clearTimeout(_curvedT);
    _curvedT = setTimeout(() => { const g=getActive(); if(g&&g.isCurved){ lastTextObj = rebuildCurved(g, {text: val}); snapshot(); } }, 200);
    return;
  }
  let targets = canvas.getActiveObjects().filter(o => o.text!==undefined);
  if(!targets.length && lastTextObj && canvas.getObjects().indexOf(lastTextObj)!==-1 && lastTextObj.text!==undefined){ targets=[lastTextObj]; canvas.setActiveObject(lastTextObj); }
  targets.forEach(o => { o.set('text', val); o.dirty=true; if(o.initDimensions) o.initDimensions(); o.setCoords(); });
  if(targets[0]) lastTextObj = targets[0];
  canvas.requestRenderAll();
}
function setFont(fam){
  const act0=getActive(); if(act0 && act0.isCurved){ lastTextObj = rebuildCurved(act0, {fontFamily:fam}); snapshot(); return; }
  eachActive(o=>{ o.set('fontFamily', fam); o.dirty=true; if(o.initDimensions) o.initDimensions(); o.setCoords(); });
  const remeasure = () => { if(fabric.util && fabric.util.clearFabricFontCache) fabric.util.clearFabricFontCache(fam); eachActive(o=>{ o.dirty=true; if(o.initDimensions) o.initDimensions(); o.setCoords(); }); canvas.requestRenderAll(); };
  /* warmUpFonts() already resolves every catalog family on startup, but a
     just-uploaded or not-yet-warmed one still needs this on demand. */
  Promise.all([FontForge.useFamily(fam, {bold:false}), FontForge.useFamily(fam, {bold:true})]).then(remeasure).catch(remeasure);
  setTimeout(remeasure, 300);
}
function setFontSize(v){ const a=getActive(); if(a&&a.isCurved){ rebuildCurved(a,{fontSize:+v}); return; } eachActive(o=>o.set('fontSize', +v)); }
function setCharSpacing(v){ eachActive(o=>o.set('charSpacing', +v)); }
function setLineHeight(v){ eachActive(o=>o.set('lineHeight', +v)); }
function toggleBold(){ const a=getActive(); if(a&&a.isCurved){ const b=a.curved.fontWeight==='bold'||a.curved.fontWeight>=700; rebuildCurved(a,{fontWeight:b?'normal':'bold'}); announceSelection(); return; } eachActive(o=>{ const b=o.fontWeight==='bold'||o.fontWeight>=700; o.set('fontWeight', b?'normal':'bold'); }); announceSelection(); }
function toggleItalic(){ const a=getActive(); if(a&&a.isCurved){ rebuildCurved(a,{fontStyle:a.curved.fontStyle==='italic'?'normal':'italic'}); announceSelection(); return; } eachActive(o=>o.set('fontStyle', o.fontStyle==='italic'?'normal':'italic')); announceSelection(); }
function toggleUnderline(){ const a=getActive(); if(a&&a.isCurved){ rebuildCurved(a,{underline:!a.curved.underline}); announceSelection(); return; } eachActive(o=>o.set('underline', !o.underline)); announceSelection(); }
function setTextAlign(align){ eachActive(o=>o.set('textAlign', align)); }

/* ===== fill / stroke / shadow / transform ===== */
function setFillColor(color){ const a=getActive(); if(a&&a.isCurved&&a.curved){ a.curved.fill=color; } eachActive(o=>recolor(o, color)); }
function setFillPaint(def){ eachActive(o=>paintObjectFill(o, def)); snapshot(); }
function setStrokeColor(color){ eachActive(o=>o.set('stroke', color)); }
function setStrokePaint(def){ eachActive(o=>o.set('stroke', paintFor(def, o.width, o.height))); canvas.requestRenderAll(); snapshot(); }
function setStrokeWidth(v){ eachActive(o=>o.set('strokeWidth', +v)); }
function setOpacity(pct){ eachActive(o=>o.set('opacity', pct/100)); }
function setAngle(deg){ eachActive(o=>o.rotate(+deg)); }
function flipH(){ eachActive(o=>o.set('flipX', !o.flipX)); }
function flipV(){ eachActive(o=>o.set('flipY', !o.flipY)); }
function setShadow(s){ eachActive(o => o.set('shadow', s && s.on ? new fabric.Shadow({ color:s.color, blur:+s.blur, offsetX:+s.x, offsetY:+s.y }) : null)); }

/* ===== badge parts ===== */
function setBadgeIconColor(color){ const p=badgeParts(getActive()); if(p) recolorPart(p.icon, color); }
function setBadgeBgColor(color){ const p=badgeParts(getActive()); if(p) recolorPart(p.bg, color); }
function paintBadgePart(which, def){ const p=badgeParts(getActive()); if(!p) return; const part=p[which]; part.set('fill', paintFor(def, part.width, part.height)); const o=getActive(); if(o) o.dirty=true; canvas.requestRenderAll(); snapshot(); }

/* ===== order / position ===== */
function bringForward(){ const o=getActive(); if(o){o.bringForward(); announceLayers();} }
function sendBackwards(){ const o=getActive(); if(o){o.sendBackwards(); announceLayers();} }
function centerH(){ const o=getActive(); if(o){o.centerH(); o.setCoords(); canvas.requestRenderAll();} }
function centerV(){ const o=getActive(); if(o){o.centerV(); o.setCoords(); canvas.requestRenderAll();} }
function group(){ const o=getActive(); if(o && o.type==='activeSelection'){ o.toGroup(); canvas.requestRenderAll(); announceLayers(); announceSelection(); } }
function ungroup(){ const o=getActive(); if(o && o.type==='group'){ o.toActiveSelection(); canvas.requestRenderAll(); announceLayers(); announceSelection(); } }
// Returns false if there is no single object to wrap (page shows the message)
function makeStylish(opts){
  const o=getActive();
  if(!o || o.type==='activeSelection'){ return false; }
  const p = { bgType:'circle', bgColor:'#e2e8f0', strokeW:0, strokeColor:'#0f172a', ...opts };
  const type = (p.bgType==='none') ? 'circle' : p.bgType;
  const s = Math.max(o.getScaledWidth(), o.getScaledHeight()) * 1.7;
  const c = o.getCenterPoint();
  const bg = makeBadgeBg(type, s, p.bgColor, p.strokeColor, p.strokeW);
  canvas.remove(o);
  o.set({ originX:'center', originY:'center', left:0, top:0 });
  bg.set({ left:0, top:0 });
  add(new fabric.Group([bg, o], { left:c.x, top:c.y, originX:'center', originY:'center' }));
  return true;
}
function alignCanvas(dir){
  const o=getActive(); if(!o) return;
  const w=o.getScaledWidth(), h=o.getScaledHeight();
  switch(dir){
    case 'left':    o.setPositionByOrigin(new fabric.Point(w/2, o.getCenterPoint().y),'center','center'); break;
    case 'right':   o.setPositionByOrigin(new fabric.Point(W-w/2, o.getCenterPoint().y),'center','center'); break;
    case 'hcenter': o.setPositionByOrigin(new fabric.Point(W/2, o.getCenterPoint().y),'center','center'); break;
    case 'top':     o.setPositionByOrigin(new fabric.Point(o.getCenterPoint().x, h/2),'center','center'); break;
    case 'bottom':  o.setPositionByOrigin(new fabric.Point(o.getCenterPoint().x, H-h/2),'center','center'); break;
    case 'vcenter': o.setPositionByOrigin(new fabric.Point(o.getCenterPoint().x, H/2),'center','center'); break;
  }
  o.setCoords(); canvas.requestRenderAll(); snapshot();
}
function mirror(){ const o=getActive(); if(!o) return; o.clone(cl => { cl.set({ left:o.left + o.getScaledWidth() + 20, top:o.top, flipX:!o.flipX }); add(cl); }); }
let copiedStyle=null;
function copyStyle(){ const o=getActive(); if(!o) return false; copiedStyle = { fill:o.fill, stroke:o.stroke, strokeWidth:o.strokeWidth, opacity:o.opacity, shadow:o.shadow?o.shadow.toObject():null, fontFamily:o.fontFamily, fontWeight:o.fontWeight, fontStyle:o.fontStyle }; return true; }
function pasteStyle(){
  if(!copiedStyle) return;
  eachActive(o => {
    if(copiedStyle.fill!==undefined) recolor(o, typeof copiedStyle.fill==='string'?copiedStyle.fill:o.fill);
    o.set({ stroke:copiedStyle.stroke, strokeWidth:copiedStyle.strokeWidth, opacity:copiedStyle.opacity });
    o.set('shadow', copiedStyle.shadow ? new fabric.Shadow(copiedStyle.shadow) : null);
    if(o.fontFamily!==undefined && copiedStyle.fontFamily) o.set({ fontFamily:copiedStyle.fontFamily, fontWeight:copiedStyle.fontWeight, fontStyle:copiedStyle.fontStyle });
    o.dirty=true;
  });
  canvas.requestRenderAll(); snapshot();
}
function deleteActive(){ canvas.getActiveObjects().forEach(o=>canvas.remove(o)); canvas.discardActiveObject(); canvas.requestRenderAll(); announceLayers(); }
function duplicateActive(){ const o=getActive(); if(!o)return; o.clone(cl=>{ cl.set({left:o.left+20, top:o.top+20}); add(cl); }); }

/* ============ LAYERS ============ */
function layerObj(id){ return canvas.getObjects().find(o => o.__lmid === id && !o.isArtboard && !o.excludeFromExport); }   // a row never acts on the artboard or a guide
function getLayers(){
  const objs = canvas.getObjects().filter(o => !o.excludeFromExport && !o.isArtboard).slice().reverse();
  const active = getActive();
  return objs.map(o => {
    tagId(o);
    const base = o.text ? '«'+o.text.slice(0,14)+'»' : ({rect:tr('obj_rect'),circle:tr('obj_circle'),ellipse:tr('obj_ellipse'),triangle:tr('obj_triangle'),polygon:tr('obj_polygon'),line:tr('obj_line'),image:tr('obj_image'),group:tr('obj_group'),path:tr('obj_path'),'i-text':tr('obj_text'),text:tr('obj_text')}[o.type]||o.type);
    const icon = o.text ? 'fonts' : (o.type==='image' ? 'image' : (o.type==='group' ? 'star' : 'square'));
    return { id:o.__lmid, label:(o.layerName||base), icon, locked:!!o.lockMovementX, active: active===o };
  });
}
function announceLayers(){ emit('layers', getLayers()); }
function selectLayer(id){ const o=layerObj(id); if(o){ canvas.setActiveObject(o); canvas.requestRenderAll(); announceSelection(); announceLayers(); } }
function layerForward(id){ const o=layerObj(id); if(o){ o.bringForward(); canvas.requestRenderAll(); announceLayers(); snapshot(); } }
function layerBackward(id){ const o=layerObj(id); if(o){ o.sendBackwards(); canvas.requestRenderAll(); announceLayers(); snapshot(); } }
function deleteLayer(id){ const o=layerObj(id); if(o){ canvas.remove(o); announceLayers(); } }
function toggleLayerLock(id){
  const o=layerObj(id); if(!o) return;
  const lock = !o.lockMovementX;
  o.set({ lockMovementX:lock, lockMovementY:lock, lockRotation:lock, lockScalingX:lock, lockScalingY:lock, selectable:!lock, evented:!lock });
  if(lock && getActive()===o) canvas.discardActiveObject();
  canvas.requestRenderAll(); announceLayers();
}
function renameLayer(id, name){ const o=layerObj(id); if(o){ o.layerName = (name||'').trim() || o.layerName; announceLayers(); } }

/* ============ CANVAS SIZE / ZOOM ============ */
function getSize(){ return { w:W, h:H }; }
function zoomIn(){ setViewZoom(canvas.getZoom() * 1.25); }
function zoomOut(){ setViewZoom(canvas.getZoom() / 1.25); }
function getView(){ return { zoom:canvas.getZoom(), baseZoom, vpt:canvas.viewportTransform.slice(), W, H, percent:Math.round(canvas.getZoom()/(baseZoom||1)*100) }; }
function isEditing(){ const a=getActive(); return !!(a && a.isEditing); }

/* ============ EXPORT ============ */
function withArtboard(fn){
  const vpt = canvas.viewportTransform.slice();
  const ew = canvas.getWidth(), eh = canvas.getHeight();
  const pb = canvas.backgroundColor;
  const aStroke = artboardRect ? artboardRect.stroke : null;
  const aShadow = artboardRect ? artboardRect.shadow : null;
  canvas.backgroundColor = '';
  if(artboardRect) artboardRect.set({ stroke:null, shadow:null });
  canvas.setViewportTransform([1,0,0,1,0,0]);
  canvas.setDimensions({ width: W, height: H });
  canvas.renderAll();
  let r;
  try { r = fn(); }
  finally {
    if(artboardRect) artboardRect.set({ stroke:aStroke, shadow:aShadow });
    canvas.backgroundColor = pb;
    canvas.setDimensions({ width: ew, height: eh });
    canvas.setViewportTransform(vpt);
    canvas.renderAll();
  }
  return r;
}
// Fabric can only hand us pixels by rasterizing to *some* carrier format -
// canvas.toDataURL() here is that carrier, not the real export encode. The
// actual PNG bytes returned to the caller come from image-forge's
// magick-wasm encoder, same as every other format - no native encode leaks
// out of this function.
async function exportPNG(size, transparent){
  const rawUrl = withArtboard(() => {
    const mult = size / Math.max(W, H);
    const afill = artboardRect ? artboardRect.fill : null;
    if(artboardRect){
      if(_bgExportCanvas){
        if(transparent){ artboardRect.set('fill', new fabric.Pattern({ source:_bgExportCanvas, repeat:'no-repeat' })); }
        else { const wc=document.createElement('canvas'); wc.width=W; wc.height=H; const wx=wc.getContext('2d'); wx.fillStyle='#ffffff'; wx.fillRect(0,0,W,H); wx.drawImage(_bgExportCanvas,0,0); artboardRect.set('fill', new fabric.Pattern({ source:wc, repeat:'no-repeat' })); }
      } else { artboardRect.set('fill', transparent ? '' : '#ffffff'); }
    }
    canvas.renderAll();
    const url = canvas.toDataURL({ format:'png', multiplier: mult });
    if(artboardRect) artboardRect.set('fill', afill);
    return url;
  });
  const bytes = await ImageForge.encode(rawUrl, 'PNG');
  return new Blob([bytes], { type: ImageForge.mimeFor('PNG') });
}
/* Print: the logo (twice its size, on its background over white paper) in a hidden frame and the browser's print
   dialog, where "Save as PDF" is too. opts.title: the printed document's title (the name a PDF gets). */
async function printLogo(opts){
  opts = opts || {};
  const blob = await exportPNG(Math.max(W, H) * 2, false);
  const url = URL.createObjectURL(blob);
  const ifr = document.createElement('iframe');
  ifr.setAttribute('aria-hidden', 'true'); ifr.tabIndex = -1;
  ifr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(ifr);
  const d = ifr.contentWindow.document;
  d.open();
  d.write('<!doctype html><html><head><meta charset="utf-8"><title></title><style>@page{margin:10mm}html,body{margin:0}img{max-width:100%;height:auto;display:block;margin:0 auto}</style></head><body><img alt=""></body></html>');
  d.close();
  d.title = opts.title || 'logo';
  return new Promise(resolve => {
    let done = false;
    const go = () => { if(done) return; done = true; try { ifr.contentWindow.focus(); ifr.contentWindow.print(); } catch(e){} setTimeout(() => { ifr.remove(); URL.revokeObjectURL(url); }, 1500); log(tr('j_print')); resolve(); };
    const img = d.images[0]; img.onload = go; img.onerror = go; img.src = url;
  });
}
/* ============ SVG: a real vector file ============
   The artboard's background is written as SVG itself (a color, a gradient, a pattern; a picture stays a picture), not as
   the on-screen bitmap with its checkerboard, so "transparent" stays transparent. The text is written as outlines of the
   real font's glyphs, set by HarfBuzz as the browser sets them (font-forge's fabricSVG), so the logo looks the same on
   every computer, with or without the fonts installed: the way logos are handed over. */
async function exportSVG(size){
  await BackForge.ready(_lastBg).catch(() => {});
  const k = size / Math.max(W, H);
  const svg = await FontForge.fabricSVG(canvas, () => withArtboard(() => {
    const ex = artboardRect ? artboardRect.excludeFromExport : false;
    if(artboardRect) artboardRect.excludeFromExport = true;   // the artboard's on-screen fill is replaced by the vector background below
    try { return canvas.toSVG({ width: Math.round(W*k), height: Math.round(H*k), viewBox:{x:0,y:0,width:W,height:H} }); }
    finally { if(artboardRect) artboardRect.excludeFromExport = ex; }
  }), { skip: o => o.isArtboard, onError: e => log(tr('j_svg_text') + ' ' + (e && e.message || e), 'err') });
  return BackForge.underSVG(svg, _lastBg);
}
// Render the artboard to an offscreen raster canvas at the requested size.
async function rasterOf(size, transparent){
  const blob = await exportPNG(size, transparent);
  const url = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; cv.getContext('2d').drawImage(img, 0, 0); URL.revokeObjectURL(url); resolve(cv); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image-load')); };
    img.src = url;
  });
}
// Raster export to a Blob — all of it through image-forge's magick-wasm
// codec now (webp / jpeg / png / avif alike), not the browser's own canvas
// encoder: one place owns image-format encoding and its dependency/version,
// instead of every page wiring up its own (native canvas.toBlob included).
async function exportBlob(size, transparent, mime, quality){
  const cv = await rasterOf(size, transparent);
  // the format from the type: image/x-icon is ICO, image/svg+xml is SVG (not "X-ICON" / "SVG+XML")
  const sub = String(mime || 'image/png').split('/').pop().split(';')[0].trim().toLowerCase();
  const fmt = sub === 'x-icon' || sub === 'vnd.microsoft.icon' ? 'ICO' : sub === 'svg+xml' ? 'SVG' : sub.toUpperCase();
  const q = Math.round((quality == null ? 0.9 : quality) * 100);
  const bytes = await ImageForge.encode(cv.toDataURL('image/png'), fmt, { quality: q });
  // ImageForge.mimeFor(), not the caller's own "image/"+fmt guess: a few
  // formats' real MIME subtype doesn't match their extension (ICO being
  // the sharpest case - see image-forge.js's mimeFor() for why getting
  // this wrong turns a saved "logo.ico" into "logo.ico.cur" on some
  // mobile browsers/OSes).
  return new Blob([bytes], { type: ImageForge.mimeFor(fmt) });
}
async function exportPDFBlob(){
  const blob = await exportPNG(Math.max(W,H)*2, false);
  const bytes = await ImageForge.encode(blob, 'PDF', { width: W, height: H });
  log(tr('j_pdf_ok'));
  return new Blob([bytes], { type: ImageForge.mimeFor('PDF') });
}
async function exportZipBlob(){
  const zip = new JSZip();
  for (const s of [1024,512,256,128,64]) {
    const blob = await exportPNG(s, true);
    zip.file(`logo-${s}.png`, blob);
  }
  zip.file('logo.svg', await exportSVG(Math.max(W,H)));
  return zip.generateAsync({ type:'blob' });
}
// the project: fabric's JSON of the objects, and lmBackground — the background's settings (its layers), so a project,
// the autosave and every undo step keep the background as it can still be edited (the artboard alone holds only its picture)
/* The project (and every undo step) as JSON. The artboard's fill is the background drawn into a canvas over the
   checkerboard: it is kept as its settings (lmBackground) and drawn again on loading, so no PNG of it is made for every
   step, which would also read a picture back from a canvas each time (what browsers take for fingerprinting). */
function projectJSON(){
  const fill = artboardRect ? artboardRect.fill : null;
  if(artboardRect) artboardRect.fill = '';
  try {
    const o = canvas.toJSON(['isArtboard','isCurved','curved','__lmid','layerName']); o.lmBackground = _lastBg;
    return JSON.stringify(o);
  } finally { if(artboardRect) artboardRect.fill = fill; }
}
function savedBackground(json){ try { const o = typeof json === 'string' ? JSON.parse(json) : json; return o && o.lmBackground; } catch(e){ return null; } }
// after a project or an undo step is loaded: its background again (an older project without one keeps the current)
function restoreBackground(json){ const bg = savedBackground(json); if(bg){ recomposeBackground(bg); emit('background', JSON.parse(JSON.stringify(_lastBg))); } }
// the canvas size of a project or an undo step is its artboard's
function adoptArtboardSize(){
  if(!artboardRect) return;
  const w = Math.round((artboardRect.width||0) * (artboardRect.scaleX||1)), h = Math.round((artboardRect.height||0) * (artboardRect.scaleY||1));
  if(w >= 10 && h >= 10 && (w !== W || h !== H)){ W = w; H = h; emit('size', { w:W, h:H }); }
}
// opts.silent: no journal line (the page writes its own)
function loadProject(obj, opts){
  return new Promise(resolve => {
    canvas.loadFromJSON(obj, () => { reacquireArtboard(); adoptArtboardSize(); restoreBackground(obj); tagLoaded(); sizeCanvas(); canvas.requestRenderAll(); announceLayers(); announceSelection(); if(!(opts && opts.silent)) log(tr('j_project_loaded')); snapshot(); resolve(); });
  });
}
function clearCanvas(){
  canvas.getObjects().filter(o=>!o.isArtboard).forEach(o=>canvas.remove(o));
  recomposeBackground([]);
  canvas.backgroundColor=pasteboardColor(); keepArtboardBack();
  announceLayers(); announceSelection(); fitArtboard(); log(tr('j_canvas_cleared'));
}
const PREVIEW_KINDS = [['current','pv_current'],['transparent','pv_transparent'],['white','pv_white'],['dark','pv_dark'],['avatar','pv_avatar']];
async function composeVariant(kind){
  const size = 600, mult = size / Math.max(W, H);
  const logoBlob = await exportPNG(size, true);
  const logo = URL.createObjectURL(logoBlob);
  if(kind==='transparent') return logo;
  if(kind==='current'){ return withArtboard(()=>{ canvas.renderAll(); return canvas.toDataURL({format:'png', multiplier:mult}); }); }
  return new Promise(res => {
    const cv=document.createElement('canvas'); cv.width=Math.round(W*mult); cv.height=Math.round(H*mult);
    const ctx=cv.getContext('2d');
    const paint=()=>{ const img=new Image(); img.onload=()=>{ ctx.drawImage(img,0,0,cv.width,cv.height); res(cv.toDataURL('image/png')); }; img.src=logo; };
    if(kind==='white'){ ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,cv.width,cv.height); paint(); }
    else if(kind==='dark'){ ctx.fillStyle='#0f172a'; ctx.fillRect(0,0,cv.width,cv.height); paint(); }
    else if(kind==='avatar'){ ctx.fillStyle='#ffffff'; ctx.beginPath(); ctx.arc(cv.width/2,cv.height/2,Math.min(cv.width,cv.height)/2,0,7); ctx.fill(); ctx.save(); ctx.beginPath(); ctx.arc(cv.width/2,cv.height/2,Math.min(cv.width,cv.height)/2,0,7); ctx.clip(); paint(); }
    else res(logo);
  });
}

/* ============ FONTS ============ */
/* The catalog itself (built-in families + whatever's been uploaded) lives
   entirely in font-forge now; this just lists it and forwards an upload. */
function fontList(){ return FontForge.listFamilies(); }
function addFont(file){
  return FontForge.addFontFile(file).then(famName => {
    emit('fonts', fontList());
    const o=getActive(); if(o && o.text!==undefined){ o.set('fontFamily',famName); }
    remeasureAllText(); canvas.requestRenderAll();
    return famName;
  });
}
/* Eagerly resolves every catalog family's regular + bold variant right away,
   the same "everything loaded upfront" behavior the old hardcoded Google
   Fonts <link> gave for free - so templates/style panel, which pick fonts
   purely by name+weight, never have to wait on a fetch themselves. Harmless
   to call more than once (font-forge dedupes each family+weight). */
function warmUpFonts(){
  fontList().forEach(f => {
    FontForge.useFamily(f.name, {bold:false}).catch(()=>{});
    if(f.hasBold) FontForge.useFamily(f.name, {bold:true}).catch(()=>{});
  });
}

/* ============ UNDO / REDO ============ */
let history=[], hidx=-1, restoring=false, snapTimer=null, guideOp=false;
function snapshot(){
  if(restoring || guideOp) return;
  clearTimeout(snapTimer);
  snapTimer = setTimeout(() => {
    const json = projectJSON();
    if(history[hidx] === json) return;
    history = history.slice(0, hidx+1);
    history.push(json);
    if(history.length > 60){ history.shift(); }
    hidx = history.length - 1;
    emit('history', { canUndo: hidx>0, canRedo: hidx<history.length-1 });
  }, 250);
}
// keep: the fill to show until the background is drawn again (a project or a step saved without the artboard's picture)
function reacquireArtboard(keep){
  const found = canvas.getObjects().find(o => o.isArtboard);
  if(found){ artboardRect = found; }
  else if(artboardRect){ canvas.add(artboardRect); }
  if(artboardRect && !artboardRect.fill) artboardRect.set('fill', keep || makeCheckerPattern());
  if(artboardRect){
    artboardRect.set({ selectable:false, evented:false, hoverCursor:'default' });
    if(!artboardRect.stroke) artboardRect.set('stroke','rgba(130,140,160,.7)');
    if(!artboardRect.shadow) artboardRect.set('shadow', new fabric.Shadow({ color:'rgba(0,0,0,.4)', blur:16, offsetX:0, offsetY:6 }));
    keepArtboardBack();
  }
}
function restoreState(json){
  restoring = true;
  const keep = artboardRect ? artboardRect.fill : null;   // the same background, mostly: no blink while it is drawn again
  canvas.loadFromJSON(json, () => { reacquireArtboard(keep); const ow=W, oh=H; adoptArtboardSize(); restoreBackground(json); tagLoaded(); if(W!==ow || H!==oh) sizeCanvas(); canvas.requestRenderAll(); announceLayers(); announceSelection(); restoring=false; emit('history', { canUndo: hidx>0, canRedo: hidx<history.length-1 }); fitArtboard(); });
}
// the current state becomes the start of the history (nothing to undo yet): for a page once its first content is in
function resetHistory(){ clearTimeout(snapTimer); history = [projectJSON()]; hidx = 0; emit('history', { canUndo:false, canRedo:false }); }
function undo(){ if(hidx>0){ hidx--; restoreState(history[hidx]); } }
function redo(){ if(hidx<history.length-1){ hidx++; restoreState(history[hidx]); } }

/* ============ SNAP AND GUIDES ============ */
const SNAP = 8;
function clearGuides(){ const gs = canvas.getObjects().filter(o => o.isGuide); if(!gs.length) return; guideOp = true; gs.forEach(g => canvas.remove(g)); guideOp = false; }
function guideLine(x1,y1,x2,y2){ return new fabric.Line([x1,y1,x2,y2], { stroke:'#ec4899', strokeWidth:1, selectable:false, evented:false, strokeDashArray:[4,4], excludeFromExport:true, isGuide:true, hoverCursor:'default' }); }

/* ============ CIRCULAR TEXT ============ */
function makeCurved(opts){
  const d = Object.assign({ text:tr('def_curved'), r:110, fontFamily:'Oswald', fontSize:30, fill:'#111827', fontWeight:'normal', fontStyle:'normal', underline:false, span:300 }, opts);
  const g = _arcText(0,0,d.r,d.text||' ',{ fontFamily:d.fontFamily, fontSize:d.fontSize, fill:d.fill, fontWeight:d.fontWeight, fontStyle:d.fontStyle, underline:d.underline, span:d.span },'top');
  g.isCurved=true; g.curved=d;
  g.set('padding', Math.round(d.fontSize*0.7));
  return g;
}
function addCurvedText(){ const g=makeCurved({}); g.set({ ...center() }); g.setCoords(); add(g); }
function rebuildCurved(g, overrides){
  const d=Object.assign({}, g.curved, overrides);
  const ng=makeCurved(d);
  ng.set({ left:g.left, top:g.top, scaleX:g.scaleX, scaleY:g.scaleY, angle:g.angle, flipX:g.flipX, flipY:g.flipY, originX:g.originX||'center', originY:g.originY||'center' });
  ng.__lmid = g.__lmid; tagId(ng);
  ng.setCoords();
  const i=canvas.getObjects().indexOf(g);
  canvas.remove(g); canvas.add(ng); if(i>=0) ng.moveTo(i);
  keepArtboardBack();
  canvas.setActiveObject(ng); canvas.requestRenderAll(); announceLayers();
  return ng;
}

/* ============ TEXT REMEASURE (font loading) ============ */
function fitTextWidthObj(o){
  o.dirty = true; if(o.initDimensions) o.initDimensions(); o.setCoords();
  /* a text in a group or in the selection (a ready-made logo is added selected): its left and top are the group's, not
     the artboard's, so the centering below would send it off to the right; it is only measured again */
  if(o.group) return;
  fitTextWidth(o);
  const b = o.getBoundingRect(true, true);
  if(b.left < -1 || b.left + b.width > W + 1){ o.set({ originX:'center', left: W/2 }); o.setCoords(); }
}
function refitAllText(){
  if(fabric.util && fabric.util.clearFabricFontCache) fabric.util.clearFabricFontCache();
  canvas.getObjects().forEach(o => { if(o.type==='i-text' || o.type==='text' || o.type==='textbox') fitTextWidthObj(o); });
  canvas.requestRenderAll();
}
function remeasureAllText(){
  if(fabric.util && fabric.util.clearFabricFontCache) fabric.util.clearFabricFontCache();
  canvas.getObjects().forEach(o => { if(o.type==='i-text' || o.type==='text' || o.type==='textbox'){ o.dirty=true; if(o.initDimensions) o.initDimensions(); o.setCoords(); } });
  canvas.requestRenderAll();
}

/* ============ INIT ============ */
let _inited = false;
function init(opts){
  opts = opts || {};
  if(_inited) return api;
  _inited = true;
  if(opts.localeBase) LM_LOCALE_BASE = opts.localeBase;

  canvas = new fabric.Canvas(opts.canvas || 'c', { backgroundColor:'', preserveObjectStacking:true, allowTouchScrolling:true });
  container = opts.container || null;

  fabric.Object.prototype.objectCaching = false;
  fabric.Object.prototype.noScaleCache = true;
  fabric.Object.prototype.cornerSize = 12;
  fabric.Object.prototype.touchCornerSize = 28;
  fabric.Object.prototype.cornerStyle = 'circle';
  fabric.Object.prototype.transparentCorners = false;
  fabric.Object.prototype.cornerColor = '#3b82f6';
  fabric.Object.prototype.borderColor = '#3b82f6';
  if(fabric.Text) fabric.Text.prototype.padding = 10;
  if(IS_TOUCH && fabric.IText){ fabric.IText.prototype.editable = false; }

  artboardRect = new fabric.Rect({ left:0, top:0, width:W, height:H, fill: makeCheckerPattern(),
    stroke:'rgba(130,140,160,.7)', strokeWidth:1, selectable:false, evented:false, hoverCursor:'default', isArtboard:true,
    shadow: new fabric.Shadow({ color:'rgba(0,0,0,.4)', blur:16, offsetX:0, offsetY:6 }) });
  canvas.add(artboardRect);
  canvas.backgroundColor = pasteboardColor();

  /* pan handlers */
  canvas.on('mouse:down', o => { if(o.target) return; const p=_pt(o.e); _px=p.x; _py=p.y; _sx=p.x; _sy=p.y; _panMaybe = canvas.getZoom() > baseZoom + 0.001; });
  canvas.on('mouse:move', o => {
    if(!_panMaybe && !_panning) return;
    const p=_pt(o.e);
    if(!_panning){ if(Math.abs(p.x-_sx)+Math.abs(p.y-_sy) < 6) return; _panning = true; canvas.selection = false; canvas.setCursor('grabbing'); }
    const vpt=canvas.viewportTransform; vpt[4]+=p.x-_px; vpt[5]+=p.y-_py; _px=p.x; _py=p.y; clampPan(); canvas.requestRenderAll();
  });
  canvas.on('mouse:up', () => { _panMaybe=false; if(_panning){ _panning=false; canvas.selection=true; } });

  /* touch → page scroll over empty space */
  const _upperEl = canvas.upperCanvasEl;
  let _emptyTap = null;
  function _touchHitsObject(e){ try{ const t = canvas.findTarget(e, false); return !!(t && t.evented && !t.isArtboard); } catch(_){ return false; } }
  if(_upperEl){
    _upperEl.addEventListener('touchstart', (e)=>{
      if(e.touches.length !== 1) return;
      if(_isZoomedIn()) return;
      if(_touchHitsObject(e)) return;
      e.stopImmediatePropagation();
      const tt = e.touches[0]; _emptyTap = { x: tt.clientX, y: tt.clientY, t: Date.now() };
    }, { capture:true, passive:true });
    _upperEl.addEventListener('touchend', (e)=>{
      if(!_emptyTap) return;
      const ch = e.changedTouches && e.changedTouches[0];
      if(ch && Math.abs(ch.clientX-_emptyTap.x)+Math.abs(ch.clientY-_emptyTap.y) < 8 && Date.now()-_emptyTap.t < 300){
        canvas.discardActiveObject(); canvas.requestRenderAll(); announceSelection(); announceLayers();
      }
      _emptyTap = null;
    }, { capture:true, passive:true });
  }

  /* bounds + guides */
  canvas.on('object:moving', e=>keepInBounds(e.target));
  canvas.on('object:modified', e=>keepInBounds(e.target));
  canvas.on('object:moving', e => {
    const o = e.target; clearGuides();
    const c = o.getCenterPoint(); const vs = [W/2], hs = [H/2];
    canvas.getObjects().forEach(ot => { if(ot!==o && !ot.isGuide){ const p=ot.getCenterPoint(); vs.push(p.x); hs.push(p.y); } });
    guideOp = true;
    const vt = vs.find(v => Math.abs(c.x - v) < SNAP);
    if(vt !== undefined){ o.setPositionByOrigin(new fabric.Point(vt, c.y), 'center', 'center'); canvas.add(guideLine(vt,0,vt,H)); }
    const c2 = o.getCenterPoint();
    const ht = hs.find(v => Math.abs(c2.y - v) < SNAP);
    if(ht !== undefined){ o.setPositionByOrigin(new fabric.Point(c2.x, ht), 'center', 'center'); canvas.add(guideLine(0,ht,W,ht)); }
    guideOp = false;
  });
  canvas.on('object:modified', clearGuides);
  canvas.on('mouse:up', clearGuides);
  canvas.on('selection:cleared', clearGuides);

  /* selection + layer announcements */
  canvas.on('selection:created', ()=>{ announceSelection(); announceLayers(); });
  canvas.on('selection:updated', ()=>{ announceSelection(); announceLayers(); });
  canvas.on('selection:cleared', ()=>{ announceSelection(); announceLayers(); });
  canvas.on('object:modified', ()=>{ announceSelection(); });
  canvas.on('object:added', () => { if(!guideOp) announceLayers(); });
  canvas.on('object:removed', () => { if(!guideOp) announceLayers(); });

  /* history */
  canvas.on('object:added', snapshot);
  canvas.on('object:modified', snapshot);
  canvas.on('object:removed', snapshot);

  /* view updates (page positions its grid overlay + zoom label) */
  canvas.on('after:render', announceView);

  /* resize */
  // Watches the container passed to init() (no page-wide listeners); the page
  // can also call fitToScreen() itself.
  if(window.ResizeObserver){ let _roT; const ro = new ResizeObserver(() => { clearTimeout(_roT); _roT = setTimeout(() => { if(Math.abs(areaWidth() - _lastClientW) >= 3) fitToScreen(); }, 120); }); ro.observe(container || document.documentElement); }

  /* font remeasure once web fonts are ready */
  if(document.fonts){
    if(document.fonts.ready) document.fonts.ready.then(refitAllText).catch(()=>{});
    if(document.fonts.addEventListener){ document.fonts.addEventListener('loadingdone', remeasureAllText); }
  }
  /* font-forge resolves/registers every catalog family's regular+bold up
     front (see warmUpFonts above) - the 'loadingdone' listener just above
     repaints as each one lands, same as the old hardcoded warm-up pair did. */
  warmUpFonts();

  /* start */
  setCanvasSize(500, 500);
  recomposeBackground([]);
  fitToScreen();
  snapshot();
  setTimeout(() => { appReady = true; }, 500);
  requestAnimationFrame(() => fitToScreen());
  setTimeout(() => fitToScreen(), 300);
  setTimeout(() => fitToScreen(), 1000);
  setTimeout(refitAllText, 600);
  setTimeout(refitAllText, 1800);
  setTimeout(refitAllText, 3500);

  emit('ready', api);
  return api;
}

/* ============ PUBLIC API ============ */
const APP = { name: "Logo-Maker", version: "1.1.1" };
const api = {
  APP, init, on, off, setUrls, setDark, fitToScreen,
  // i18n
  tr, has:(k)=>(LM_DICT && LM_DICT[k] != null), setLocale, langs:()=>LM_LANGS.slice(), rtl:()=>LM_RTL.slice(), locale:()=>LM_CUR,
  // logging (page journal can push its own lines too)
  log, logs:()=>_logs.slice(),
  // add
  addHeading, addText, addCurvedText, addShape, addImageFromDataURL,
  // icons
  ensureIconData, iconsLoaded, iconList, iconSvg, iconPrefix:libPrefix,
  iconCategories:()=>ICON_CATEGORIES.map(c=>({id:c.id})), addIcon,
  styledIcons:()=>STYLED_ICONS.slice(), addStyledIcon:buildBadge,
  // templates
  templates:()=>TEMPLATES.map(t=>({id:t.id, key:t.key})), templateThumb, drawTemplateThumb, applyTemplate,
  // fonts
  fonts:fontList, addFont,
  // selection + style
  getSelection,
  setText, setFont, setFontSize, setCharSpacing, setLineHeight, toggleBold, toggleItalic, toggleUnderline, setTextAlign,
  setFillColor, setFillPaint, setStrokeColor, setStrokePaint, setStrokeWidth, setShadow, setOpacity, setAngle, flipH, flipV,
  bringForward, sendBackwards, centerH, centerV, duplicate:duplicateActive, deleteActive, group, ungroup,
  alignCanvas, mirror, copyStyle, pasteStyle, makeStylish,
  setBadgeIconColor, setBadgeBgColor, setBadgeIconPaint:(def)=>paintBadgePart('icon',def), setBadgeBgPaint:(def)=>paintBadgePart('bg',def),
  // paint presets (page builds the pickers)
  textFontData:FontForge.textFontData, listNamedColors:ImageForge.listNamedColors, namedColorTexts:ImageForge.namedColorTexts, findNamedColor:ImageForge.findNamedColor, namedGrads:()=>NAMED_GRADS.slice(), gradTypes:()=>GRAD_TYPES.slice(),
  // background
  patterns:()=>PATTERN_DEFS.map(p=>({id:p.id})), setBackground:(config)=>{ recomposeBackground(config); snapshot(); }, getBackground:()=>JSON.parse(JSON.stringify(_lastBg)),
  // canvas size / zoom / view
  setCanvasSize, getSize, zoomIn, zoomOut, fit:fitFull, getView, isEditing,
  // layers
  getLayers, selectLayer, layerForward, layerBackward, deleteLayer, toggleLayerLock, renameLayer,
  // export / project
  previewKinds:()=>PREVIEW_KINDS.map(p=>({kind:p[0], key:p[1]})),
  listExportFormats: ImageForge.listExportFormats,
  mimeFor: ImageForge.mimeFor,
  exportPNG, exportSVG, exportBlob, exportPDFBlob, exportZipBlob, printLogo, projectJSON, loadProject, clearCanvas, composeVariant,
  // undo
  undo, redo, resetHistory,
};
export default api;
