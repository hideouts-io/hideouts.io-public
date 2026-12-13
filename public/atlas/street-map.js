/** Same-origin street mapping adapter. Geography and evidence remain separate. */

/** @typedef {import('./preview/preview-types.js').JsonValue} JsonValue */
/** @typedef {import('./preview/preview-types.js').JsonObject} JsonObject */
/** @typedef {import('./map-context.js').MapContext} MapContext */
/** @typedef {import('./street-map-types.js').StreetRecord} StreetRecord */
/** @typedef {import('./street-map-types.js').StreetMapController} StreetMapController */
/** @typedef {import('./street-map-types.js').CoverageBounds} CoverageBounds */
/** @typedef {import('./street-map-types.js').Extent} Extent */
/** @typedef {import('./street-map-types.js').OpenLayers} OpenLayers */
/** @typedef {import('./street-map-types.js').RenderFeature} RenderFeature */
/** @typedef {import('./street-map-types.js').Feature} Feature */
/** @typedef {import('./street-map-types.js').Style} Style */
/** @typedef {import('./street-map-types.js').StyleFunction} StyleFunction */
/** @typedef {import('./street-map-types.js').BasemapManifest} BasemapManifest */

/** @param {string} path @param {string} reason @returns {never} */
function invalid(path,reason) { throw new Error(`Invalid local street-map data at ${path}: ${reason}. Restore the reviewed basemap or record export.`); }
/** @param {JsonValue|undefined} value @param {string} path @returns {JsonObject} */
function object(value,path) { if (value === null || typeof value !== 'object' || Array.isArray(value)) invalid(path,'expected an object'); return value; }
/** @param {JsonValue|undefined} value @param {string} path @param {number} maximum @returns {string} */
function text(value,path,maximum) { if (typeof value !== 'string' || !value.trim() || value.length > maximum) invalid(path,`expected nonempty text up to ${maximum} characters`); return value; }
/** @param {JsonValue|undefined} value @param {string} path @param {number} low @param {number} high @returns {number} */
function number(value,path,low,high) { if (typeof value !== 'number' || !Number.isFinite(value) || value < low || value > high) invalid(path,`expected a finite number from ${low} to ${high}`); return value; }
/** @param {JsonValue} value @returns {BasemapManifest} */
export function validateBasemapManifest(value) {
  const root = object(value,'manifest');
  if (root.version !== 1 || root.format !== 'mvt-directory') invalid('manifest','expected version1 local MVT directory');
  const tileURL = text(root.tileURL,'tileURL',100);
  if (tileURL !== './la/{z}/{x}/{y}.mvt') invalid('tileURL','expected the fixed local LA tile path');
  const raw = object(root.bounds,'bounds');
  const bounds = {south:number(raw.south,'bounds.south',-85,85),north:number(raw.north,'bounds.north',-85,85),west:number(raw.west,'bounds.west',-180,180),east:number(raw.east,'bounds.east',-180,180)};
  if (bounds.south >= bounds.north || bounds.west >= bounds.east) invalid('bounds','bounds must be ordered');
  const minZoom = number(root.minZoom,'minZoom',0,20); const maxZoom = number(root.maxZoom,'maxZoom',minZoom,20);
  if (!Number.isInteger(minZoom) || !Number.isInteger(maxZoom)) invalid('zoom','zoom levels must be integers');
  const sourceDate = text(root.sourceDate,'sourceDate',100); if (!Number.isFinite(Date.parse(sourceDate))) invalid('sourceDate','expected a parseable source metadata date');
  return {version:1,format:'mvt-directory',tileURL,bounds,minZoom,maxZoom,sourceDate,attribution:text(root.attribution,'attribution',300)};
}
/** Validate every record before changing render state. Original coordinate fields are copied without rounding. @param {StreetRecord[]} rows @returns {StreetRecord[]} */
export function validateStreetRecords(rows) {
  if (!Array.isArray(rows) || rows.length > 200000) invalid('records','expected at most200000 source records');
  const layers = new Set(['lte','nr','coverage','outliers','flyover','flyoverCatalog','wifi','smallCells','registeredSites','independentLte','independentNr','documentedPlans']);
  /** @type {Set<string>} */ const keys = new Set();
  return rows.map(row => {
    if (!row || typeof row !== 'object' || typeof row.key !== 'string' || !row.key || row.key.length > 300 || keys.has(row.key) || !layers.has(row.layer)) invalid('record','invalid or duplicate source key/layer');
    keys.add(row.key);
    if ((row.lat === null) !== (row.lon === null)) invalid(row.key,'latitude and longitude must both be null or numeric');
    if (row.lat !== null) { number(row.lat,`${row.key}.lat`,-90,90); number(row.lon,`${row.key}.lon`,-180,180); }
    if (!Array.isArray(row.carrierCodes) || row.carrierCodes.length > 500 || row.carrierCodes.some(code => typeof code !== 'string' || !/^\d{1,3}\/\d{1,3}$/.test(code))) invalid(row.key,'invalid retained carrier codes');
    const title = text(row.title,`${row.key}.title`,5000);
    const sourceLabel = text(row.sourceLabel,`${row.key}.sourceLabel`,1000);
    const coordinateRole = text(row.coordinateRole,`${row.key}.coordinateRole`,5000);
    if (!Array.isArray(row.networkLabels) || row.networkLabels.length > 500) invalid(row.key,'expected at most500 carrier/network labels');
    const networkLabels = row.networkLabels.map((label,index) => text(label,`${row.key}.networkLabels[${index}]`,1000));
    /** @type {CoverageBounds|null} */ let bounds = null;
    if (row.bounds !== null) {
      const source = row.bounds;
      if (!source || typeof source !== 'object' || Array.isArray(source)) invalid(row.key,'retained bounds must be an object or null');
      bounds = {south:number(source.south,row.key,-90,90),north:number(source.north,row.key,-90,90),west:number(source.west,row.key,-180,180),east:number(source.east,row.key,-180,180)};
      if (bounds.south >= bounds.north || bounds.west >= bounds.east || row.lat === null || row.lon === null || row.lat < bounds.south || row.lat > bounds.north || row.lon < bounds.west || row.lon > bounds.east) invalid(row.key,'source center must lie inside ordered retained bounds');
    }
    return {key:row.key,layer:row.layer,lat:row.lat,lon:row.lon,carrierCodes:[...row.carrierCodes],bounds,title,sourceLabel,coordinateRole,networkLabels};
  });
}
/** Keep the downtown home view at readable street scale on narrow screens. @param {number} width @returns {CoverageBounds} */
export function downtownBounds(width) {
  if (!Number.isFinite(width) || width <= 0) throw new Error('The Downtown Los Angeles view requires a positive, finite map viewport width.');
  const scale = Math.min(1,width / 800);
  return {south:34.0525 - .0175 * scale,north:34.0525 + .0175 * scale,west:-118.25 - .025 * scale,east:-118.25 + .025 * scale};
}
/** @param {URL} url @param {number} limit @param {AbortSignal} signal @returns {Promise<ArrayBuffer>} */
async function localBytes(url,limit,signal) {
  if (url.origin !== window.location.origin) throw new Error('Street-map assets must use this origin.');
  const response = await fetch(url,{credentials:'omit',redirect:'error',signal});
  if (!response.ok) throw new Error(`Local map asset ${url.pathname} returned HTTP ${response.status}. Restore this file from the prepared basemap.`);
  const length = Number(response.headers.get('content-length')); if (Number.isFinite(length) && length > limit) throw new Error(`Local map asset ${url.pathname} exceeds ${limit} bytes.`);
  const body = await response.arrayBuffer(); if (body.byteLength > limit) throw new Error(`Local map asset ${url.pathname} exceeds ${limit} bytes.`); return body;
}
/** @returns {Promise<OpenLayers>} */
async function loadOpenLayers() {
  const cssURL = new URL('./vendor/openlayers/ol.css',import.meta.url);
  if (!document.querySelector(`link[href="${cssURL.pathname}"]`) && ![...document.querySelectorAll('link[rel="stylesheet"]')].some(link => link instanceof HTMLLinkElement && link.href === cssURL.href)) {
    const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = cssURL.href;
    await new Promise((resolve,reject) => { const timer = setTimeout(() => reject(new Error('Local OpenLayers CSS did not load within15seconds.')),15000); link.onload = () => { clearTimeout(timer); resolve(true); }; link.onerror = () => { clearTimeout(timer); reject(new Error('Local OpenLayers CSS could not be loaded.')); }; document.head.append(link); });
  }
  if (!window.ol) {
    const script = document.createElement('script'); script.src = new URL('./vendor/openlayers/ol.js',import.meta.url).href;
    await new Promise((resolve,reject) => { const timer = setTimeout(() => reject(new Error('Local OpenLayers script did not load within15seconds.')),15000); script.onload = () => { clearTimeout(timer); resolve(true); }; script.onerror = () => { clearTimeout(timer); reject(new Error('Local OpenLayers script could not be loaded.')); }; document.head.append(script); });
  }
  const ol = window.ol;
  if (!ol || ol.VERSION !== '10.11.0' || typeof ol.Map !== 'function' || typeof ol.Overlay !== 'function' || typeof ol.View !== 'function' || typeof ol.Feature !== 'function' || typeof ol.source?.VectorTile !== 'function' || typeof ol.source?.Cluster !== 'function' || typeof ol.layer?.VectorTile !== 'function' || typeof ol.format?.MVT !== 'function') throw new Error('The verified local OpenLayers10.11.0 build is missing or incompatible.');
  return ol;
}
/** @param {string} name @returns {string} */
function cssColor(name) { const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); if (!value || !CSS.supports('color',value)) throw new Error(`Street-map color ${name} is missing or invalid.`); return value; }
/** @param {string} color @param {number} alpha @returns {string} */
function rgba(color,alpha) { if (!/^#[a-f0-9]{6}$/i.test(color)) throw new Error('Street-map source colors must use six-digit hexadecimal values.'); return `rgba(${parseInt(color.slice(1,3),16)},${parseInt(color.slice(3,5),16)},${parseInt(color.slice(5,7),16)},${alpha})`; }
/** @param {RenderFeature} feature @param {string} key @returns {string} */
function featureText(feature,key) { const value = feature.get(key); return typeof value === 'string' && value.length <= 300 ? value : ''; }
/** @param {Extent} first @param {Extent} second @returns {boolean} */
function intersects(first,second) { return first[0] <= second[2] && first[2] >= second[0] && first[1] <= second[3] && first[3] >= second[1]; }

/** Build a local Canvas/MVT street map and a separate real-coordinate West Coast reference map. @param {HTMLElement} target @param {HTMLElement} contextTarget @param {MapContext} context @param {(key:string)=>void} onSelect @returns {Promise<StreetMapController>} */
export async function createStreetMap(target,contextTarget,context,onSelect) {
  const manifestURL = new URL('./data/basemap/index.json',import.meta.url);
  const [ol,manifestBytes] = await Promise.all([loadOpenLayers(),localBytes(manifestURL,200000,AbortSignal.timeout(15000))]);
  /** @type {JsonValue} */ let manifestValue;
  try { manifestValue = JSON.parse(new TextDecoder().decode(manifestBytes)); } catch { throw new Error('The local basemap manifest is not valid JSON.'); }
  const manifest = validateBasemapManifest(manifestValue);
  const tileBase = new URL('./la/',manifestURL);
  const coverageExtent = ol.proj.transformExtent([manifest.bounds.west,manifest.bounds.south,manifest.bounds.east,manifest.bounds.north],'EPSG:4326','EPSG:3857');
  const status = document.createElement('p'); status.className = 'street-map-status'; status.setAttribute('role','status');
  const errorStatus = document.createElement('p'); errorStatus.className = 'street-map-status street-map-error'; errorStatus.setAttribute('role','alert'); errorStatus.hidden = true;
  let disposed = false; let locationLabel = 'Los Angeles';
  /** @type {string|null} */ let selectedKey = null;
  /** @type {Map<string,StreetRecord>} */ let records = new Map();
  /** @type {WeakMap<RenderFeature,StreetRecord>} */ let featureRecords = new WeakMap();
  /** @type {WeakMap<RenderFeature,Feature[]>} */ let clusterMembers = new WeakMap();
  /** @type {Set<AbortController>} */ const requests = new Set();
  /** @type {Map<string,Style[]>} */ const styles = new Map();
  /** @type {Array<()=>void>} */ const cleanups = [() => status.remove(),() => errorStatus.remove()];
  /** Release all owned map resources, preserving any cleanup failures. @returns {void} */
  function releaseResources() {
    /** @type {Error[]} */ const failures = [];
    for (const cleanup of cleanups.splice(0).reverse()) {
      try { cleanup(); } catch (error) { failures.push(error instanceof Error ? error : new Error('An owned street-map resource could not be released.')); }
    }
    if (failures.length) throw new AggregateError(failures,'Street-map resource cleanup failed.');
  }
  /** @returns {void} */
  function clearStyles() { styles.clear(); }
  /** @param {string} message @returns {void} */
  function showError(message) { if (disposed) return; errorStatus.textContent = message; errorStatus.hidden = false; target.dataset.basemapStatus = 'error'; }
  /** @param {StreetRecord} row @returns {string} */
  function recordColor(row) { return cssColor(row.layer === 'lte' || row.layer === 'independentLte' ? '--lte' : row.layer === 'nr' || row.layer === 'independentNr' ? '--nr' : row.layer === 'coverage' || row.layer === 'flyover' || row.layer === 'flyoverCatalog' ? '--coverage' : row.layer === 'smallCells' ? '--pole' : row.layer === 'registeredSites' ? '--permit' : '--other'); }
  const format = new ol.format.MVT({layerName:'__atlasSourceLayer'});
  const tileSource = new ol.source.VectorTile({format,maxZoom:manifest.maxZoom,minZoom:manifest.minZoom,tileSize:256,wrapX:false,
    tileUrlFunction:coordinate => {
      if (coordinate.length !== 3 || coordinate.some(value => !Number.isInteger(value))) throw new Error('OpenLayers requested invalid local tile coordinates.');
      const [z,x,y] = coordinate; const count = 2 ** z;
      if (z < manifest.minZoom || z > manifest.maxZoom || x < 0 || y < 0 || x >= count || y >= count) return undefined;
      const west = x / count * 360 - 180; const east = (x + 1) / count * 360 - 180;
      const north = Math.atan(Math.sinh(Math.PI * (1 - 2 * y / count))) * 180 / Math.PI; const south = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + 1) / count))) * 180 / Math.PI;
      if (west >= manifest.bounds.east || east <= manifest.bounds.west || north <= manifest.bounds.south || south >= manifest.bounds.north) return undefined;
      return new URL(`${z}/${x}/${y}.mvt`,tileBase).href;
    },
    tileLoadFunction: (tile,url) => tile.setLoader((extent,_resolution,projection) => {
      const controller = new AbortController(); requests.add(controller);
      localBytes(new URL(url),3000000,AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])).then(bytes => {
        if (disposed) return;
        tile.setFeatures(format.readFeatures(bytes,{extent,featureProjection:projection}));
      }).catch(error => { if (!disposed) { tile.onError(); showError(error instanceof Error ? error.message : 'A local street tile could not be decoded.'); } }).finally(() => requests.delete(controller));
    })
  });
  /** @type {StyleFunction} */
  const basemapStyle = (feature,resolution) => {
    const layer = featureText(feature,'__atlasSourceLayer'); const kind = featureText(feature,'kind');
    const key = `base:${layer}:${kind}:${resolution < 12}`; const cached = styles.get(key); if (cached) return cached;
    /** @type {Style[]} */ const result = [];
    if (layer === 'earth') result.push(new ol.style.Style({fill:new ol.style.Fill({color:cssColor('--land')}),zIndex:0}));
    if (layer === 'water') result.push(new ol.style.Style({fill:new ol.style.Fill({color:cssColor('--ocean')}),stroke:new ol.style.Stroke({color:rgba(cssColor('--muted'),.25),width:.5}),zIndex:2}));
    if (layer === 'landuse' && ['park','forest','wood','garden','grass','nature_reserve','national_park'].includes(kind)) result.push(new ol.style.Style({fill:new ol.style.Fill({color:rgba(cssColor('--accent'),.1)}),zIndex:3}));
    if (layer === 'buildings' && resolution < 12) result.push(new ol.style.Style({fill:new ol.style.Fill({color:rgba(cssColor('--muted'),.12)}),stroke:new ol.style.Stroke({color:rgba(cssColor('--muted'),.2),width:.5}),zIndex:5}));
    if (layer === 'roads') {
      const width = kind === 'highway' ? 3.4 : kind === 'major_road' ? 2.5 : kind === 'minor_road' ? 1.2 : .7;
      result.push(new ol.style.Style({stroke:new ol.style.Stroke({color:cssColor('--land'),width:width + 2}),zIndex:8}),new ol.style.Style({stroke:new ol.style.Stroke({color:rgba(cssColor('--text'),kind === 'highway' || kind === 'major_road' ? .6 : .3),width}),zIndex:9}));
    }
    if (layer === 'boundaries') result.push(new ol.style.Style({stroke:new ol.style.Stroke({color:rgba(cssColor('--muted'),.5),width:.8,lineDash:[5,4]}),zIndex:10}));
    styles.set(key,result); return result;
  };
  /** @type {StyleFunction} */
  const labelStyle = (feature,resolution) => {
    const layer = featureText(feature,'__atlasSourceLayer'); const name = featureText(feature,'name'); const kind = featureText(feature,'kind');
    if (!name || !['roads','places','water'].includes(layer)) return [];
    if (layer === 'roads' && (resolution > 22 || (kind !== 'highway' && kind !== 'major_road' && resolution > 9))) return [];
    const minZoom = feature.get('min_zoom'); if (typeof minZoom === 'number' && minZoom > Math.log2(156543.03392804097 / resolution) + .5) return [];
    const key = `label:${layer}:${kind}:${name}`; const cached = styles.get(key); if (cached) return cached;
    const result = [new ol.style.Style({text:new ol.style.Text({text:name,font:layer === 'places' ? '600 13px system-ui,sans-serif' : '12px system-ui,sans-serif',placement:layer === 'roads' ? 'line' : 'point',overflow:false,maxAngle:Math.PI / 6,repeat:350,fill:new ol.style.Fill({color:cssColor('--text')}),stroke:new ol.style.Stroke({color:cssColor('--bg'),width:4}),padding:[3,3,3,3]})})];
    styles.set(key,result); return result;
  };
  const base = new ol.layer.VectorTile({source:tileSource,style:basemapStyle,zIndex:5,renderMode:'hybrid'});
  const labels = new ol.layer.VectorTile({source:tileSource,style:labelStyle,zIndex:40,declutter:true,renderMode:'vector'});
  const pointSource = new ol.source.Vector({features:[]}); const gridSource = new ol.source.Vector({features:[]}); const selectionSource = new ol.source.Vector({features:[]});
  const clusters = new ol.source.Cluster({distance:55,minDistance:10,source:pointSource,createCluster:(point,members) => { const feature = new ol.Feature({geometry:point}); clusterMembers.set(feature,members); return feature; }});
  /** @type {StyleFunction} */
  const pointStyle = feature => {
    const members = clusterMembers.get(feature); if (!members?.length) throw new Error('A display group has no retained point members.');
    const rows = members.map(member => { const row = featureRecords.get(member); if (!row) throw new Error('A mapped point has no retained source row.'); return row; });
    const first = rows[0]; const mixed = rows.some(row => row.layer !== first.layer); const color = mixed ? cssColor('--other') : recordColor(first); const size = rows.length;
    const key = `point:${first.layer}:${mixed}:${size}`; const cached = styles.get(key); if (cached) return cached;
    const image = size === 1 && (first.layer === 'nr' || first.layer === 'independentNr') ? new ol.style.RegularShape({points:4,radius:5.5,angle:0,fill:new ol.style.Fill({color:rgba(color,.8)}),stroke:new ol.style.Stroke({color:cssColor('--bg'),width:1})}) : new ol.style.Circle({radius:size === 1 ? 4.2 : Math.min(23,11 + Math.log2(size)),fill:new ol.style.Fill({color:size === 1 ? rgba(color,.78) : cssColor('--surface')}),stroke:new ol.style.Stroke({color,width:size === 1 ? 1.2 : 2})});
    const result = [new ol.style.Style({image,text:size === 1 ? undefined : new ol.style.Text({text:String(size),font:'600 11px system-ui,sans-serif',fill:new ol.style.Fill({color:cssColor('--text')}),stroke:new ol.style.Stroke({color:cssColor('--bg'),width:2})})})]; styles.set(key,result); return result;
  };
  const points = new ol.layer.Vector({source:clusters,style:pointStyle,zIndex:25});
  const grids = new ol.layer.Vector({source:gridSource,style:() => [new ol.style.Style({fill:new ol.style.Fill({color:rgba(cssColor('--coverage'),.025)}),stroke:new ol.style.Stroke({color:rgba(cssColor('--coverage'),.28),width:.65})})],zIndex:15});
  const selected = new ol.layer.Vector({source:selectionSource,style:() => [new ol.style.Style({fill:new ol.style.Fill({color:rgba(cssColor('--accent'),.08)}),stroke:new ol.style.Stroke({color:cssColor('--text'),width:2.5}),image:new ol.style.Circle({radius:8,fill:new ol.style.Fill({color:rgba(cssColor('--accent'),.2)}),stroke:new ol.style.Stroke({color:cssColor('--text'),width:2.5})})})],zIndex:50});
  /** @type {Feature[]} */ const geographyFeatures = []; /** @type {Feature[]} */ const geographyLabels = [];
  for (const area of [...context.countries,...context.states]) {
    const geometry = new ol.geom.MultiPolygon(area.polygons.map(polygon => polygon.map(ring => ring.map(point => ol.proj.fromLonLat([point.lon,point.lat])))));
    const feature = new ol.Feature({geometry}); feature.setProperties({kind:context.states.includes(area) ? 'state' : 'country'}); geographyFeatures.push(feature);
    const label = new ol.Feature({geometry:new ol.geom.Point(ol.proj.fromLonLat([area.label.lon,area.label.lat]))}); label.setProperties({kind:context.states.includes(area) ? 'state' : 'country',name:area.name,rank:0}); geographyLabels.push(label);
  }
  for (const place of context.places) { const feature = new ol.Feature({geometry:new ol.geom.Point(ol.proj.fromLonLat([place.coordinate.lon,place.coordinate.lat]))}); feature.setProperties({kind:'place',name:place.name,rank:place.rank}); geographyLabels.push(feature); }
  const geographySource = new ol.source.Vector({features:geographyFeatures}); const geographyLabelSource = new ol.source.Vector({features:geographyLabels});
  /** @type {StyleFunction} */ const geographyStyle = feature => [new ol.style.Style({fill:featureText(feature,'kind') === 'country' ? new ol.style.Fill({color:cssColor('--land')}) : undefined,stroke:new ol.style.Stroke({color:rgba(cssColor('--muted'),.35),width:.7})})];
  /** @type {StyleFunction} */ const geographyLabelStyle = (feature,resolution) => { const kind = featureText(feature,'kind'); const rank = feature.get('rank'); if (resolution < 500 || kind === 'place' && (typeof rank !== 'number' || rank > 2)) return []; return [new ol.style.Style({text:new ol.style.Text({text:featureText(feature,'name'),font:kind === 'place' ? '11px system-ui,sans-serif' : '600 11px system-ui,sans-serif',fill:new ol.style.Fill({color:cssColor('--text')}),stroke:new ol.style.Stroke({color:cssColor('--bg'),width:3}),padding:[3,3,3,3]})})]; };
  const mainGeography = new ol.layer.Vector({source:geographySource,style:geographyStyle,zIndex:0}); const mainGeographyLabels = new ol.layer.Vector({source:geographyLabelSource,style:geographyLabelStyle,zIndex:4,declutter:true});
  try {
  const mainView = new ol.View({center:ol.proj.fromLonLat([-118.25,34.05]),zoom:13,minZoom:1,maxZoom:19});
  const map = new ol.Map({target,layers:[mainGeography,mainGeographyLabels,base,grids,points,labels,selected],view:mainView,controls:ol.control.defaults.defaults({attribution:false,rotate:false,zoom:false}),interactions:ol.interaction.defaults.defaults({altShiftDragRotate:false,pinchRotate:false})});
  cleanups.push(() => map.dispose());
  target.append(status,errorStatus);
  const popup = document.createElement('section'); popup.className = 'street-map-popup'; popup.dataset.testid = 'street-map-popup'; popup.setAttribute('role','dialog'); popup.setAttribute('aria-modal','false'); popup.setAttribute('aria-labelledby','street-map-popup-title'); popup.setAttribute('aria-live','polite'); popup.hidden = true;
  const popupClose = document.createElement('button'); popupClose.type = 'button'; popupClose.className = 'street-map-popup-close'; popupClose.dataset.testid = 'street-map-popup-close'; popupClose.textContent = 'Close'; popupClose.setAttribute('aria-label','Close selected map record');
  const popupTitle = document.createElement('h3'); popupTitle.id = 'street-map-popup-title'; popupTitle.className = 'street-map-popup-title';
  const popupSource = document.createElement('p'); popupSource.className = 'street-map-popup-source';
  const popupNetworks = document.createElement('div');
  const popupCoordinate = document.createElement('p'); popupCoordinate.className = 'street-map-popup-coordinate';
  const popupRole = document.createElement('p'); popupRole.className = 'street-map-popup-role';
  const popupFields = document.createElement('a'); popupFields.href = '#detail'; popupFields.className = 'street-map-popup-link'; popupFields.dataset.testid = 'street-map-popup-fields'; popupFields.textContent = 'All retained fields ↓';
  popup.append(popupClose,popupTitle,popupSource,popupNetworks,popupCoordinate,popupRole,popupFields);
  const popupOverlay = new ol.Overlay({element:popup,positioning:'bottom-center',offset:[0,-12],stopEvent:true,insertFirst:false,autoPan:false});
  map.addOverlay(popupOverlay); cleanups.push(() => { map.removeOverlay(popupOverlay); popup.remove(); });
  /** @returns {void} */
  function closePopup() { popupOverlay.setPosition(undefined); popup.hidden = true; target.focus({preventScroll:true}); }
  popupClose.addEventListener('click',closePopup); cleanups.push(() => popupClose.removeEventListener('click',closePopup));
  /** @param {KeyboardEvent} event @returns {void} */
  function escapePopup(event) { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closePopup(); } }
  popup.addEventListener('keydown',escapePopup); cleanups.push(() => popup.removeEventListener('keydown',escapePopup));
  /** @param {StreetRecord|null} row @returns {void} */
  function showPopup(row) {
    if (!row || row.lat === null || row.lon === null) { popupOverlay.setPosition(undefined); popup.hidden = true; delete popup.dataset.recordKey; delete popupFields.dataset.recordKey; return; }
    popupTitle.textContent = row.title; popupSource.textContent = row.sourceLabel;
    const networks = row.networkLabels.length ? row.networkLabels : ['No cell-network identity supplied'];
    popupNetworks.replaceChildren(...networks.map(label => { const line = document.createElement('p'); line.className = 'street-map-popup-network'; line.textContent = label; return line; }));
    popupCoordinate.textContent = `Latitude ${String(row.lat)} · Longitude ${String(row.lon)}`;
    popupRole.textContent = row.coordinateRole; popup.dataset.recordKey = row.key; popupFields.dataset.recordKey = row.key; popup.hidden = false;
    popupOverlay.setPosition(ol.proj.fromLonLat([row.lon,row.lat]));
  }
  const viewportGeometry = new ol.geom.Polygon([[[0,0],[1,0],[1,1],[0,1],[0,0]]]); const viewportFeature = new ol.Feature({geometry:viewportGeometry});
  const studyFeature = new ol.Feature({geometry:new ol.geom.Point(ol.proj.fromLonLat([-118.25,34.05]))});
  const contextGeography = new ol.layer.Vector({source:geographySource,style:geographyStyle,zIndex:0}); const contextLabels = new ol.layer.Vector({source:geographyLabelSource,style:geographyLabelStyle,zIndex:5,declutter:true});
  const viewportLayer = new ol.layer.Vector({source:new ol.source.Vector({features:[viewportFeature]}),style:() => [new ol.style.Style({fill:new ol.style.Fill({color:rgba(cssColor('--accent'),.12)}),stroke:new ol.style.Stroke({color:cssColor('--accent'),width:2})})],zIndex:10});
  const referenceLayer = new ol.layer.Vector({source:new ol.source.Vector({features:[studyFeature]}),style:() => [new ol.style.Style({image:new ol.style.Circle({radius:5,fill:new ol.style.Fill({color:cssColor('--accent')}),stroke:new ol.style.Stroke({color:cssColor('--bg'),width:2})}),text:new ol.style.Text({text:'Los Angeles study area',offsetY:-15,font:'600 11px system-ui,sans-serif',fill:new ol.style.Fill({color:cssColor('--text')}),stroke:new ol.style.Stroke({color:cssColor('--bg'),width:3})})})],zIndex:20});
  const referenceView = new ol.View({center:ol.proj.fromLonLat([-120,39]),zoom:4,minZoom:1,maxZoom:10});
  const reference = new ol.Map({target:contextTarget,layers:[contextGeography,contextLabels,viewportLayer,referenceLayer],view:referenceView,controls:ol.control.defaults.defaults({attribution:false,rotate:false,zoom:false}),interactions:ol.interaction.defaults.defaults({altShiftDragRotate:false,pinchRotate:false,dragPan:false,mouseWheelZoom:false,doubleClickZoom:false,pinchZoom:false,keyboard:false})});
  cleanups.push(() => reference.dispose());
  /** @returns {void} */ function emitState() {
    const size = map.getSize(); if (disposed || !size || !size[0] || !size[1]) return;
    const extent = mainView.calculateExtent(size); const [west,south,east,north] = ol.proj.transformExtent(extent,'EPSG:3857','EPSG:4326');
    viewportGeometry.setCoordinates([[[extent[0],extent[1]],[extent[2],extent[1]],[extent[2],extent[3]],[extent[0],extent[3]],[extent[0],extent[1]]]]);
    const visible = pointSource.getFeaturesInExtent(extent).length + gridSource.getFeaturesInExtent(extent).length;
    target.dataset.recordCount = String(records.size); target.dataset.visibleRecordCount = String(visible); target.dataset.selectedRecordKey = selectedKey || ''; target.dataset.mapExtent = JSON.stringify({west,south,east,north}); target.dataset.mapZoom = String(mainView.getZoom());
    const inside = intersects(extent,coverageExtent);
    const covered = inside && extent[0] >= coverageExtent[0] && extent[1] >= coverageExtent[1] && extent[2] <= coverageExtent[2] && extent[3] <= coverageExtent[3];
    if (errorStatus.hidden) target.dataset.basemapStatus = covered ? 'available' : inside ? 'partial-saved-area' : 'outside-saved-area';
    const selection = selectedKey === null ? null : records.get(selectedKey);
    status.textContent = `${locationLabel} · ${visible.toLocaleString('en-US')} visible source records / ${records.size.toLocaleString('en-US')} matching rows. ${selection?.lat === null ? 'Selected source row has no plotted coordinate. ' : ''}${covered ? 'Local street basemap' : inside ? 'Street detail covers part of this view; geographic context remains visible beyond the saved area' : 'Street detail is outside the saved regional basemap; geographic context remains visible'}. ${manifest.attribution} · source metadata ${manifest.sourceDate}.`;
    target.dispatchEvent(new CustomEvent('street-map-change'));
  }
  /** @param {StreetRecord} row @returns {Feature|null} */ function recordFeature(row) {
    if (row.lat === null || row.lon === null) return null;
    const bounds = row.bounds; const geometry = bounds ? new ol.geom.Polygon([[ol.proj.fromLonLat([bounds.west,bounds.south]),ol.proj.fromLonLat([bounds.east,bounds.south]),ol.proj.fromLonLat([bounds.east,bounds.north]),ol.proj.fromLonLat([bounds.west,bounds.north]),ol.proj.fromLonLat([bounds.west,bounds.south])]]) : new ol.geom.Point(ol.proj.fromLonLat([row.lon,row.lat]));
    const feature = new ol.Feature({geometry}); feature.setId(row.key); featureRecords.set(feature,row); return feature;
  }
  /** @param {string|null} key @returns {void} */ function renderSelection(key) {
    if (key !== null && !records.has(key)) throw new Error(`Street-map selection ${key} is outside the current source results.`);
    selectedKey = key; selectionSource.clear();
    if (key !== null) { const row = records.get(key); if (!row) throw new Error('The selected source record disappeared.'); const feature = recordFeature(row); if (feature) selectionSource.addFeatures([feature]); showPopup(row); } else showPopup(null);
    emitState();
  }
  /** Pan only for an explicit selection, so filter updates preserve the current viewport. @param {string|null} key @returns {void} */
  function selectRecord(key) { renderSelection(key); if (!popup.hidden) popupOverlay.panIntoView({margin:16,animation:{duration:0}}); }
  /** @param {StreetRecord[]} rows @returns {void} */ function updateRecords(rows) {
    const validated = validateStreetRecords(rows); const next = new Map(validated.map(row => [row.key,row]));
    /** @type {Feature[]} */ const nextPoints = [];
    /** @type {Feature[]} */ const nextGrids = [];
    for (const row of validated) { const feature = recordFeature(row); if (feature) (row.bounds ? nextGrids : nextPoints).push(feature); }
    records = next; pointSource.clear(); gridSource.clear(); pointSource.addFeatures(nextPoints); gridSource.addFeatures(nextGrids);
    renderSelection(selectedKey !== null && next.has(selectedKey) ? selectedKey : null);
    target.dataset.ready = 'true'; emitState();
  }
  /** @param {number} south @param {number} north @param {number} west @param {number} east @param {string} label @returns {void} */ function focusArea(south,north,west,east,label) {
    number(south,'focus.south',-85,85); number(north,'focus.north',-85,85); number(west,'focus.west',-180,180); number(east,'focus.east',-180,180);
    if (south >= north || west >= east || !label.trim()) throw new Error('Street-map focus requires ordered geographic bounds and a label.');
    locationLabel = label; mainView.fit(ol.proj.transformExtent([west,south,east,north],'EPSG:4326','EPSG:3857'),{padding:[25,25,25,25],duration:0,maxZoom:18}); emitState();
  }
  /** @returns {void} */ function fitRecords() {
    const positions = [...records.values()].filter(row => row.lat !== null && row.lon !== null);
    if (!positions.length) { status.textContent = 'The matching records have no plotted coordinates; their source details remain in the record list.'; return; }
    /** @type {Extent} */ let extent = [Infinity,Infinity,-Infinity,-Infinity];
    for (const row of positions) {
      if (row.lat === null || row.lon === null) throw new Error('A source coordinate disappeared during fit.');
      const bounds = row.bounds;
      const lower = ol.proj.fromLonLat(bounds ? [bounds.west,bounds.south] : [row.lon,row.lat]);
      const upper = ol.proj.fromLonLat(bounds ? [bounds.east,bounds.north] : [row.lon,row.lat]);
      extent = [Math.min(extent[0],lower[0]),Math.min(extent[1],lower[1]),Math.max(extent[2],upper[0]),Math.max(extent[3],upper[1])];
    }
    locationLabel = 'Matching source records'; mainView.fit(extent,{padding:[35,35,35,35],duration:0,maxZoom:18}); emitState();
  }
  /** @param {number} factor @returns {void} */ function zoom(factor) { const resolution = mainView.getResolution(); if (!Number.isFinite(factor) || factor <= 0 || resolution === undefined) throw new Error('Street-map zoom requires a positive factor and initialized view.'); mainView.setResolution(resolution * factor); emitState(); }
  /** @returns {void} */ function resize() { if (disposed) return; clearStyles(); map.updateSize(); reference.updateSize(); base.changed(); labels.changed(); grids.changed(); points.changed(); selected.changed(); mainGeography.changed(); mainGeographyLabels.changed(); contextGeography.changed(); contextLabels.changed(); viewportLayer.changed(); referenceLayer.changed(); map.render(); reference.render(); emitState(); }
  map.on('moveend',emitState);
  map.on('singleclick',event => {
    const feature = map.forEachFeatureAtPixel(event.pixel,(item,layer) => {
      if (layer !== points && layer !== grids && layer !== selected) return undefined;
      const members = clusterMembers.get(item) || [item];
      for (const member of members) {
        const row = featureRecords.get(member);
        if (!row) throw new Error('A clicked display feature has no retained source key.');
        if (records.get(row.key) !== row) return undefined;
      }
      return item;
    },{hitTolerance:5});
    if (!feature) return;
    const members = clusterMembers.get(feature);
    if (members && members.length > 1) {
      showPopup(null);
      /** @type {Extent} */
      let extent = [Infinity,Infinity,-Infinity,-Infinity];
      for (const member of members) {
        const geometry = member.getGeometry();
        if (!geometry) throw new Error('A display group member has no coordinate.');
        const e = geometry.getExtent();
        extent = [Math.min(extent[0],e[0]),Math.min(extent[1],e[1]),Math.max(extent[2],e[2]),Math.max(extent[3],e[3])];
      }
      const networks = new Set(members.flatMap(member => { const row = featureRecords.get(member); if (!row) throw new Error('A display group member has no retained carrier context.'); return row.carrierCodes; }));
      locationLabel = `${members.length.toLocaleString('en-US')} grouped source records${networks.size > 1 ? ' · multiple network codes' : ''}`;
      mainView.fit(extent,{padding:[40,40,40,40],duration:0,maxZoom:18}); emitState(); return;
    }
    const row = featureRecords.get(members?.[0] || feature); if (!row) throw new Error('The clicked display feature has no retained source key.'); selectRecord(row.key); onSelect(row.key);
  });
  /** @returns {void} */
  function focusDowntown() { const bounds = downtownBounds(target.clientWidth); focusArea(bounds.south,bounds.north,bounds.west,bounds.east,'Downtown Los Angeles'); }
  reference.on('singleclick',focusDowntown);
  /** @param {KeyboardEvent} event @returns {void} */
  function returnFromContext(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault(); focusDowntown();
  }
  contextTarget.addEventListener('keydown',returnFromContext); cleanups.push(() => contextTarget.removeEventListener('keydown',returnFromContext));
  const observer = new ResizeObserver(resize); cleanups.push(() => observer.disconnect()); observer.observe(target); observer.observe(contextTarget);
  const themeObserver = new MutationObserver(resize); cleanups.push(() => themeObserver.disconnect()); themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  /** @type {Extent} */ const westCoastExtent = [-130,30,-110,50];
  referenceView.fit(ol.proj.transformExtent(westCoastExtent,'EPSG:4326','EPSG:3857'),{padding:[15,15,15,15],duration:0});
  contextTarget.dataset.ready = 'true'; contextTarget.dataset.referenceExtent = JSON.stringify({west:-130,south:30,east:-110,north:50});
  focusDowntown();
  /** @returns {void} */ function dispose() { if (disposed) return; disposed = true; for (const controller of requests) controller.abort(); target.dataset.ready = 'false'; contextTarget.dataset.ready = 'false'; releaseResources(); }
  return {updateRecords,selectRecord,fitRecords,focusArea,zoom,resize,dispose};
  } catch (error) {
    disposed = true; for (const controller of requests) controller.abort(); target.dataset.ready = 'false'; contextTarget.dataset.ready = 'false';
    try { releaseResources(); } catch (cleanupError) { throw new AggregateError([error,cleanupError],'Street-map construction failed and an owned resource could not be released.'); }
    throw error;
  }
}
