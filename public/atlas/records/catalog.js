/** Local-only catalog controller; complete source wire/tours are fetched on demand. */
import {catalogView,recordInView,allowedPath,validateManifest,validateRegistry,validateLayer,compileQuery,recordMatches,postingMatches,radioMatches,validatePciIndex,validatePciPostings,validateRadioPostings,validateCoverageChunk,coveragePostings,validateTour,field,rawRecord,mercator} from './catalog-model.js';
import {coverageBounds} from '../preview/preview-model.js';
import {validateMapContext,drawMapContext} from '../map-context.js';
import {createStreetMap,downtownBounds} from '../street-map.js';

/** @typedef {import('../preview/preview-types.js').JsonValue} JsonValue */
/** @typedef {import('../preview/preview-types.js').JsonObject} JsonObject */
/** @typedef {import('./catalog-model.js').CatalogRecord} CatalogRecord */
/** @typedef {import('./catalog-model.js').Manifest} Manifest */
/** @typedef {import('./catalog-model.js').Registry} Registry */
/** @typedef {import('./catalog-model.js').Query} Query */
/** @typedef {import('./catalog-model.js').Radio} Radio */
/** @typedef {import('./catalog-model.js').PciIndex} PciIndex */
/** @typedef {import('../map-context.js').MapContext} MapContext */
/** @typedef {import('../street-map.js').StreetRecord} StreetRecord */
/** @typedef {import('./catalog-model.js').CameraFrame} CameraFrame */
/** @typedef {{x:number,y:number,span:number}} Viewport */
/** @typedef {{record:CatalogRecord,x:number,y:number}} MapPoint */
/** @typedef {{left:number,right:number,top:number,bottom:number}} Rectangle */
/** @typedef {{record:CatalogRecord,bounds:Rectangle}} MapRectangle */
/** @typedef {{x:number,y:number,members:CatalogRecord[]}} MapGroup */

/** @param {number} count @returns {number} */
function mapGroupRadius(count) { return count > 1 ? Math.min(23,11 + Math.log10(count) * 3) : 4; }
/** @param {MapGroup} group @returns {boolean} */
function mixedMapGroup(group) { return group.members.some(record => record.layer !== group.members[0].layer); }
/** Merge colliding display groups without moving their retained-coordinate anchors. @param {readonly MapGroup[]} groups @returns {MapGroup[]} */
function mergeMapGroups(groups) {
  let result = groups.map(group => ({x:group.x,y:group.y,members:[...group.members]}));
  let changed = true;
  while (changed) {
    changed = false;
    for (let first = 0; first < result.length && !changed; first += 1) {
      for (let second = first + 1; second < result.length; second += 1) {
        const left = result[first]; const right = result[second];
        const clearance = Math.max(50,mapGroupRadius(left.members.length) + mapGroupRadius(right.members.length) + 8);
        if (Math.hypot(left.x - right.x,left.y - right.y) > clearance) continue;
        const merged = {x:left.x,y:left.y,members:[...left.members,...right.members]};
        result = result.flatMap((group,index) => index === second ? [] : [index === first ? merged : group]);
        changed = true; break;
      }
    }
  }
  return result;
}
/** @param {string} id @returns {HTMLElement} */
function node(id) { const found = document.getElementById(id); if (!(found instanceof HTMLElement)) throw new Error(`The local catalog interface is missing #${id}. Restore the complete review bundle.`); return found; }
/** @param {string} id @returns {HTMLButtonElement} */
function button(id) { const found = node(id); if (!(found instanceof HTMLButtonElement)) throw new Error(`Catalog control #${id} must be a button.`); return found; }
/** @param {string} id @returns {HTMLSelectElement} */
function select(id) { const found = node(id); if (!(found instanceof HTMLSelectElement)) throw new Error(`Catalog control #${id} must be a selection.`); return found; }
/** @param {string} id @returns {HTMLInputElement} */
function input(id) { const found = node(id); if (!(found instanceof HTMLInputElement)) throw new Error(`Catalog control #${id} must be an input.`); return found; }
/** @template {keyof HTMLElementTagNameMap} K @param {K} tag @param {string} className @param {string} text @returns {HTMLElementTagNameMap[K]} */
function make(tag,className,text) { const item = document.createElement(tag); if (className) item.className = className; if (text) item.textContent = text; return item; }
/** @param {string} text @param {() => void} action @param {string} testId @returns {HTMLButtonElement} */
function action(text,action,testId) { const item = make('button','secondary',text); item.type = 'button'; item.dataset.testid = testId; item.addEventListener('click',action); return item; }
/** @param {string} text @param {string} url @returns {HTMLAnchorElement} */
function link(text,url) { const item = make('a','',text); item.href = url; item.target = '_blank'; item.rel = 'noopener noreferrer'; item.referrerPolicy = 'no-referrer'; return item; }
/** @param {JsonValue|undefined} value @returns {string} */
function display(value) { return value === null || value === undefined ? 'Not supplied' : typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : JSON.stringify(value); }
/** @param {string} label @param {string} value @returns {HTMLDivElement} */
function datum(label,value) { const item = make('div','',''); item.append(make('dt','',label),make('dd','',value)); return item; }
/** @param {string} title @param {JsonValue} value @returns {HTMLDetailsElement} */
function rawDetails(title,value) { const details = make('details','',''); details.append(make('summary','',title)); details.addEventListener('toggle',() => { if (details.open && !details.querySelector('pre')) details.append(make('pre','',JSON.stringify(value,null,2))); }); return details; }
/** @param {string} title @param {JsonValue} value @returns {HTMLDetailsElement} */
function expandedRawDetails(title,value) { const details = rawDetails(title,value); details.append(make('pre','',JSON.stringify(value,null,2))); details.open = true; return details; }
/** @param {string} filename @param {JsonValue} value @returns {void} */
function download(filename,value) { const url = URL.createObjectURL(new Blob([JSON.stringify(value,null,2) + '\n'],{type:'application/json;charset=utf-8'})); const item = make('a','',''); item.href = url; item.download = filename; document.body.append(item); item.click(); item.remove(); setTimeout(() => URL.revokeObjectURL(url),1000); }
/** @param {string} path @param {AbortSignal} signal @returns {Promise<JsonValue>} */
async function localJson(path,signal) {
  const filename = allowedPath(path);
  const response = await fetch(`../data/catalog/${filename}`,{signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),credentials:'omit',cache:'no-store',redirect:'error'});
  if (!response.ok) throw new Error(`Local catalog file ${filename} returned HTTP ${response.status}. Restore that file from the review bundle; no substitute data is used.`);
  const length = Number(response.headers.get('content-length')); if (Number.isFinite(length) && length > 50000000) throw new Error(`Local catalog file ${filename} exceeds the 50 MB per-file limit.`);
  const text = await response.text(); if (text.length > 50000000) throw new Error(`Local catalog file ${filename} exceeds the 50 MB per-file limit.`);
  try { return JSON.parse(text); } catch { throw new Error(`Local catalog file ${filename} is not valid JSON. Restore the complete review bundle.`); }
}
/** @param {AbortSignal} signal @returns {Promise<MapContext>} */
async function localMapContext(signal) {
  const response = await fetch('../data/map-context.json',{signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),credentials:'omit',cache:'no-store',redirect:'error'});
  if (!response.ok) throw new Error(`Local geographic context returned HTTP ${response.status}. Restore data/map-context.json from the complete Atlas bundle.`);
  const length = Number(response.headers.get('content-length')); if (Number.isFinite(length) && length > 50000000) throw new Error('Local geographic context exceeds its 50 MB per-file limit.');
  const text = await response.text(); if (text.length > 50000000) throw new Error('Local geographic context exceeds its 50 MB per-file limit.');
  /** @type {JsonValue} */ let value; try { value = JSON.parse(text); } catch { throw new Error('Local geographic context is not valid JSON. Restore data/map-context.json from the complete Atlas bundle.'); }
  return validateMapContext(value);
}
/** @param {HTMLCanvasElement} canvas @returns {CanvasRenderingContext2D} */
function canvasContext(canvas) { const context = canvas.getContext('2d'); if (!context) throw new Error('The browser could not create the local 2D map. Use a browser with Canvas 2D support.'); return context; }
/** @param {CatalogRecord} record @returns {string} */
function identity(record) { if (field(record,'sentinel') === true) return `Unknown cell · raw sentinel ${display(field(record,'cellId'))}`; return record.nci !== null ? `NCI ${record.nci}` : record.eci !== null ? `ECI ${record.eci}` : record.name; }
/** @param {CatalogRecord} record @param {Registry} registry @returns {string} */
function carrierLabel(record,registry) { if (!record.carriers.length) return record.layer === 'documentedPlans' ? `Document label ${display(field(record,'plannedCarrierName'))}; no broadcast identity` : 'No cell-network identity supplied'; if (record.carriers.length > 1) return `${record.carriers.length} network codes · source context`; const code = record.carriers[0]; const carrier = registry.carriers.find(item => item.code === code); return `${carrier ? carrier.name : 'Assignment unresolved'} · ${code}`; }
/** @param {CatalogRecord} record @param {Registry} registry @returns {string[]} */
function carrierNetworkLabels(record,registry) { return record.carriers.map(code => { const carrier = registry.carriers.find(item => item.code === code); return `${carrier ? carrier.name : 'Unresolved network assignment'} · ${code}${carrier?.status === 'historical' ? ' (dated assignment)' : ''}`; }); }
/** @param {CatalogRecord[]} records @param {number} aspect @returns {Viewport|null} */
function fitViewport(records,aspect) {
  const positions = records.flatMap(record => record.lat !== null && record.lon !== null ? [mercator(record.lat,record.lon)] : []); if (!positions.length) return null;
  let lowX = Infinity; let highX = -Infinity; let lowY = Infinity; let highY = -Infinity;
  for (const position of positions) { lowX = Math.min(lowX,position.x); highX = Math.max(highX,position.x); lowY = Math.min(lowY,position.y); highY = Math.max(highY,position.y); }
  return {x:(lowX + highX) / 2,y:(lowY + highY) / 2,span:Math.max(.002,(highX - lowX) * 1.2,(highY - lowY) * aspect * 1.2)};
}
/** @param {string} value @returns {Radio} */
function asRadio(value) { if (value !== 'lte' && value !== 'nr') throw new Error('Invalid radio index request.'); return value; }

/** @param {Manifest} manifest @param {Registry} registry @param {PciIndex} pciIndex @param {CatalogRecord[]} records @param {MapContext} mapContext @returns {Promise<void>} */
async function start(manifest,registry,pciIndex,records,mapContext) {
  const canvasNode = node('map'); if (!(canvasNode instanceof HTMLCanvasElement)) throw new Error('The local geographic canvas is missing.'); const canvas = canvasNode; const context = canvasContext(canvas);
  const queryInput = input('query'); const viewSelect = select('view'); const layerSelect = select('layer'); const carrierSelect = select('carrier'); const radioSelect = select('radio');
  const inspectorNode = node('record-inspector'); if (!(inspectorNode instanceof HTMLDialogElement)) throw new Error('The record inspector must be a native dialog. Restore the complete prepared Atlas interface.'); const inspector = inspectorNode;
  /** @type {HTMLElement|null} */ let inspectorReturnFocus = null;
  /** @type {string|null} */ let inspectorReturnRecordKey = null;
  const specByLayer = new Map(manifest.layers.map(layer => [layer.id,layer]));
  const retainedCoverage = new Map(records.filter(record => record.layer === 'coverage').map(record => {
    const bounds = coverageBounds({key:record.key,layer:'coverage',lat:record.lat,lon:record.lon,raw:rawRecord(record)});
    const northwest = mercator(bounds.north,bounds.west); const southeast = mercator(bounds.south,bounds.east);
    return [record.key,{left:northwest.x,right:southeast.x,top:northwest.y,bottom:southeast.y,sourceBounds:bounds}];
  }));
  const pageSize = 50;
  /** @type {CatalogRecord[]} */ let filtered = records.filter(record => recordInView(record,catalogView('cellular')));
  /** @type {CatalogRecord|null} */ let selected = null;
  /** @type {MapPoint[]} */ let visiblePoints = [];
  /** @type {MapRectangle[]} */ let visibleRectangles = [];
  /** @type {MapGroup[]} */ let visibleGroups = [];
  /** @type {CameraFrame[]} */ let cameraFrames = [];
  /** @type {Viewport} */ let view = {x:0,y:15,span:420};
  /** @type {AbortController|null} */ let currentSearch = null;
  /** @type {AbortController|null} */ let currentDetail = null;
  let searchSequence = 0;
  let page = 0;
  let framePending = false;
  let appliedText = '';
  let appliedView = catalogView('cellular');
  let appliedQuery = compileQuery('','','','',registry);
  /** @type {{startX:number,startY:number,view:Viewport,moved:boolean}|null} */ let drag = null;
  /** @type {Readonly<Record<import('./catalog-model.js').LayerId,number>>} */
  const order = {coverage:0,lte:3,nr:4,outliers:8,flyover:6,flyoverCatalog:5,wifi:2,smallCells:1,registeredSites:1,independentLte:7,independentNr:7,documentedPlans:9};
  let drawRecords = [...filtered].sort((a,b) => order[a.layer] - order[b.layer]);
  const recordsByKey = new Map(records.map(record => [record.key,record]));
  /** @type {Map<string,StreetRecord>} */
  const streetRecordsByKey = new Map(records.map(record => {
    const source = retainedCoverage.get(record.key);
    const spec = specByLayer.get(record.layer);
    if (record.layer === 'coverage' && !source) throw new Error(`Coverage ${record.id} has no retained source bounds for the street map.`);
    if (!spec) throw new Error(`Source layer ${record.layer} has no retained manifest label for the street map.`);
    const networkLabels = carrierNetworkLabels(record,registry);
    return [record.key,{key:record.key,title:identity(record),sourceLabel:spec.label,coordinateRole:record.role,networkLabels,layer:record.layer,lat:record.lat,lon:record.lon,carrierCodes:[...record.carriers],bounds:source ? source.sourceBounds : null}];
  }));
  if (recordsByKey.size !== records.length || streetRecordsByKey.size !== records.length) throw new Error('The catalog contains duplicate record keys; street-map selection requires a unique source key.');
  const streetMap = await createStreetMap(node('street-map'),node('west-coast-map'),mapContext,key => {
    const record = recordsByKey.get(key);
    if (!record) throw new Error(`Selected street-map source key ${key} is absent from the retained catalog.`);
    if (!inspector.open) node('street-map').focus({preventScroll:true});
    showRecord(record);
  });
  /** @param {CatalogRecord[]} rows @returns {StreetRecord[]} */
  function streetRecords(rows) {
    return rows.map(record => {
      const source = streetRecordsByKey.get(record.key);
      if (!source) throw new Error(`Retained catalog key ${record.key} has no validated street-map representation.`);
      return source;
    });
  }
  streetMap.updateRecords(streetRecords(filtered));
  /** @param {CatalogRecord|null} record @returns {void} */
  function updateSelectionSummary(record) {
    const summary = node('street-map-selection');
    if (record === null) { summary.textContent = 'Select a record to read its identity, network and retained coordinate here.'; return; }
    const coordinate = record.lat === null || record.lon === null ? 'Unplotted · original source coordinate role retained' : `Retained coordinate ${record.lat}, ${record.lon}`;
    summary.textContent = `${identity(record)} · ${specByLayer.get(record.layer)?.label || record.layer} · ${carrierLabel(record,registry)} · ${coordinate}`;
  }
  updateSelectionSummary(null);
  /** @param {string} message @returns {void} */
  function reportSourceFieldsError(message) { const error = node('error'); error.dataset.operation = 'source-fields'; error.textContent = message; error.hidden = false; }
  /** @returns {void} */
  function rememberInspectorFocus() { const active = document.activeElement; inspectorReturnFocus = active instanceof HTMLElement && !inspector.contains(active) ? active : null; inspectorReturnRecordKey = active instanceof HTMLButtonElement ? active.dataset.recordKey || null : null; }
  /** @returns {void} */
  function revealInspector() { const error = node('error'); if (error.dataset.operation === 'source-fields') { error.hidden = true; delete error.dataset.operation; } if (!inspector.open) inspector.showModal(); node('detail').focus({preventScroll:true}); }
  inspector.addEventListener('close',() => {
    if (inspector.open) return;
    if (node('detail').querySelector('[data-payload-state="loading"]')) currentDetail?.abort();
    const retainedButton = inspectorReturnRecordKey === null ? null : [...node('list').querySelectorAll('button[data-record-key]')].find(item => item instanceof HTMLButtonElement && item.dataset.recordKey === inspectorReturnRecordKey);
    const target = inspectorReturnFocus?.isConnected ? inspectorReturnFocus : retainedButton instanceof HTMLButtonElement ? retainedButton : node('street-map');
    target.focus({preventScroll:true}); inspectorReturnFocus = null; inspectorReturnRecordKey = null;
  });
  node('street-map-read-details').addEventListener('click',event => {
    event.preventDefault();
    if (selected === null) { reportSourceFieldsError('Select a map point or matching record before opening its full inspector.'); return; }
    showRecord(selected);
  });
  node('street-map').addEventListener('click',event => {
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest('a[data-testid="street-map-popup-fields"]');
    if (anchor === null) return;
    if (!(anchor instanceof HTMLAnchorElement) || !node('street-map').contains(anchor)) { event.preventDefault(); reportSourceFieldsError('The retained-fields link is invalid. Reload the prepared Atlas interface.'); return; }
    const recordKey = anchor.dataset.recordKey; const panel = node('detail');
    if (!recordKey || selected === null || selected.key !== recordKey || panel.dataset.recordKey !== recordKey) { event.preventDefault(); reportSourceFieldsError('The selected map record changed before its retained fields could be opened. Select the marker again, then choose All retained fields.'); return; }
    const fields = panel.querySelector('[data-testid="catalog-source-fields"]');
    if (!(fields instanceof HTMLDetailsElement)) { event.preventDefault(); reportSourceFieldsError('The complete retained source fields panel is missing for the selected record. Reload the prepared Atlas interface.'); return; }
    event.preventDefault(); showRecord(selected);
    const currentFields = node('detail').querySelector('[data-testid="catalog-source-fields"]');
    if (!(currentFields instanceof HTMLDetailsElement)) { reportSourceFieldsError('The complete retained source fields panel is missing for the selected record. Reload the prepared Atlas interface.'); return; }
    currentFields.open = true;
  },{capture:true});

  /** @returns {void} */
  function drawLater() { if (framePending) return; framePending = true; requestAnimationFrame(() => { framePending = false; draw(); }); }
  /** @returns {void} */
  function draw() {
    const box = canvas.getBoundingClientRect(); const width = Math.max(1,box.width); const height = Math.max(1,box.height); canvas.width = Math.round(width * 2); canvas.height = Math.round(height * 2); context.setTransform(2,0,0,2,0,0);
    const styles = getComputedStyle(document.documentElement);
    /** @param {string} key @returns {string} */ const color = key => styles.getPropertyValue(key).trim();
    const scale = width / view.span;
    /** @param {number} x @returns {number} */ const toX = x => width / 2 + (x - view.x) * scale;
    /** @param {number} y @returns {number} */ const toY = y => height / 2 - (y - view.y) * scale;
    context.fillStyle = color('--ocean'); context.fillRect(0,0,width,height);
    const mapCounts = drawMapContext(context,mapContext,(lon,lat) => { const point = mercator(lat,lon); return {x:toX(point.x),y:toY(point.y)}; },width,height,{land:color('--land'),coast:color('--line'),border:color('--muted'),countryLabel:color('--muted'),stateBorder:color('--muted'),stateLabel:color('--muted'),placeLabel:color('--text'),labelHalo:color('--bg'),street:color('--line')},view.span / width);
    visibleRectangles = [];
    context.fillStyle = color('--coverage'); context.strokeStyle = color('--coverage');
    for (const record of drawRecords) {
      if (record.layer !== 'coverage') continue;
      const source = retainedCoverage.get(record.key); if (!source) throw new Error(`Coverage ${record.id} has no validated retained grid bounds.`);
      const left = toX(source.left); const right = toX(source.right); const top = toY(source.top); const bottom = toY(source.bottom);
      if (right < 0 || left > width || bottom < 0 || top > height) continue;
      const bounds = {left:Math.max(0,left),right:Math.min(width,right),top:Math.max(0,top),bottom:Math.min(height,bottom)};
      visibleRectangles.push({record,bounds});
      const active = selected !== null && selected.key === record.key;
      context.globalAlpha = active ? .2 : .07; context.fillRect(left,top,right - left,bottom - top);
      context.globalAlpha = active ? .9 : .32; context.lineWidth = active ? 2 : .65;
      context.strokeRect(left,top,right - left,bottom - top);
    }
    context.globalAlpha = 1;
    visiblePoints = []; visibleGroups = [];
    /** @type {Map<string,MapGroup>} */ const groups = new Map();
    /** @param {CatalogRecord} record @returns {string} */
    const sourceColor = record => color(record.layer === 'nr' || record.layer === 'independentNr' ? '--nr' : record.layer === 'lte' || record.layer === 'independentLte' ? '--lte' : record.layer === 'coverage' || record.layer === 'flyover' || record.layer === 'flyoverCatalog' ? '--coverage' : record.layer === 'smallCells' ? '--pole' : record.layer === 'registeredSites' ? '--permit' : '--other');
    for (const record of drawRecords) {
      if (record.lat === null || record.lon === null) continue;
      const position = mercator(record.lat,record.lon); const x = toX(position.x); const y = toY(position.y);
      if (x < -6 || x > width + 6 || y < -6 || y > height + 6) continue;
      visiblePoints.push({record,x,y});
      if (view.span > 5) {
        const key = `${Math.floor(x / 36)}:${Math.floor(y / 36)}`; const existing = groups.get(key);
        if (existing) existing.members.push(record); else groups.set(key,{x,y,members:[record]});
        continue;
      }
      const resource = record.layer === 'flyover' || record.layer === 'flyoverCatalog'; const coverage = record.layer === 'coverage'; const infrastructure = record.layer === 'smallCells' || record.layer === 'registeredSites';
      context.fillStyle = sourceColor(record);
      context.strokeStyle = context.fillStyle; context.globalAlpha = coverage ? .28 : record.layer === 'lte' ? .45 : .85;
      const size = resource ? record.layer === 'flyover' ? 4 : 2.8 : view.span < .2 ? 3 : 1.8;
      context.beginPath();
      if (coverage) context.rect(x - size,y - size,size * 2,size * 2);
      else if (resource) { context.moveTo(x,y - size * 1.4); context.lineTo(x + size,y); context.lineTo(x,y + size * 1.4); context.lineTo(x - size,y); context.closePath(); }
      else if (infrastructure) { context.moveTo(x,y - size * 1.4); context.lineTo(x + size * 1.2,y + size); context.lineTo(x - size * 1.2,y + size); context.closePath(); }
      else context.arc(x,y,size,0,Math.PI * 2);
      if (record.layer === 'independentLte' || record.layer === 'independentNr') { context.lineWidth = 2; context.stroke(); } else context.fill();
    }
    context.globalAlpha = 1;
    visibleGroups = mergeMapGroups([...groups.values()]);
    const mixedGroupCount = visibleGroups.filter(mixedMapGroup).length;
    node('mixed-source-key').hidden = mixedGroupCount === 0;
    for (const group of visibleGroups) {
      const radius = mapGroupRadius(group.members.length);
      context.fillStyle = mixedMapGroup(group) ? color('--other') : sourceColor(group.members[0]); context.strokeStyle = color('--bg'); context.lineWidth = 2;
      context.beginPath(); context.arc(group.x,group.y,radius,0,Math.PI * 2); context.fill(); context.stroke();
      if (group.members.length > 1) { context.fillStyle = color('--bg'); context.font = '700 10px -apple-system, sans-serif'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(group.members.length.toLocaleString('en-US'),group.x,group.y); }
    }
    context.textAlign = 'left'; context.textBaseline = 'alphabetic';
    if (cameraFrames.length) {
      context.strokeStyle = color('--purple'); context.lineWidth = 2; context.beginPath();
      cameraFrames.forEach((frame,index) => { const position = mercator(frame.lat,frame.lon); if (index === 0) context.moveTo(toX(position.x),toY(position.y)); else context.lineTo(toX(position.x),toY(position.y)); }); context.stroke();
      for (const frame of cameraFrames) { const position = mercator(frame.lat,frame.lon); context.fillStyle = color('--purple'); context.beginPath(); context.arc(toX(position.x),toY(position.y),3,0,Math.PI * 2); context.fill(); }
    }
    const selectedKey = selected === null ? null : selected.key; const point = visiblePoints.find(item => item.record.key === selectedKey);
    if (point) { context.strokeStyle = color('--text'); context.lineWidth = 2; context.beginPath(); context.arc(point.x,point.y,9,0,Math.PI * 2); context.stroke(); }
    context.fillStyle = color('--text'); context.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace'; context.fillText('↑ N',width - 40,23);
    const centerLatitude = Math.atan(Math.sinh(view.y * Math.PI / 180)) * 180 / Math.PI;
    const metresPerPixel = Math.cos(centerLatitude * Math.PI / 180) * 111195 * view.span / width;
    const target = metresPerPixel * Math.min(100,width / 3); const base = 10 ** Math.floor(Math.log10(target)); const metres = [1,2,5].map(multiplier => multiplier * base).filter(value => value <= target).pop() || base;
    const pixels = metres / metresPerPixel; context.strokeStyle = color('--text'); context.lineWidth = 2; context.beginPath(); context.moveTo(18,height - 20); context.lineTo(18 + pixels,height - 20); context.stroke(); context.fillText(metres >= 1000 ? `${metres / 1000} km` : `${metres} m`,18,height - 30);
    const unmapped = filtered.filter(record => record.lat === null).length;
    node('map-caption').textContent = `${visiblePoints.length.toLocaleString('en-US')} source centers in view · ${filtered.length.toLocaleString('en-US')} matching rows${unmapped ? ` · ${unmapped} unplotted` : ''}.${visibleRectangles.length ? ` ${visibleRectangles.length.toLocaleString('en-US')} retained source-grid rectangles intersect this view; these are index-cell bounds, not antenna coverage contours.` : ''} Mercator display; source coordinates unchanged. ${mapCounts.stateLabels} state labels and ${mapCounts.placeLabels} place labels.${visibleGroups.some(group => group.members.length > 1) ? ' Numbered circles group nearby source records at this scale; click a group to zoom. Counts are records, not sites.' : ''}${mixedGroupCount ? ' Gray groups combine different source layers; individual source colors remain in the legend and detailed view.' : ''}${cameraFrames.length ? ` ${cameraFrames.length} virtual camera frames shown; not a movement track.` : ''}`;
    canvas.setAttribute('aria-label',`Geographic map with ${visiblePoints.length} visible source centers, ${visibleRectangles.length} retained coverage-grid rectangles and ${filtered.length} matching records. Grid rectangles show source index bounds, not antenna coverage. Numbered circles group records; select one to zoom to their unchanged coordinates. ${unmapped} unplotted documentary records. Every row is accessible in the record list. Arrow keys pan; plus and minus zoom.`);
  }
  /** @returns {void} */
  function list() {
    const container = node('list'); container.replaceChildren(); const rows = filtered.slice(page * pageSize,(page + 1) * pageSize);
    const legend = node('map-legend'); legend.replaceChildren(); const visibleLayers = new Set(filtered.map(record => record.layer)); for (const spec of manifest.layers.filter(spec => visibleLayers.has(spec.id))) { const entry = make('span',`map-key ${spec.id}`,spec.label); legend.append(entry); } const mixedKey = make('span','map-key mixed','Mixed-source record group'); mixedKey.id = 'mixed-source-key'; mixedKey.hidden = !visibleGroups.some(mixedMapGroup); legend.append(mixedKey);
    if (!rows.length) container.append(make('p','',`No records match in ${appliedView.label}. Try another view or change the visible search constraints. No full identity-to-PCI association is inferred from nearby grids.`));
    for (const record of rows) {
      const item = action('',() => openRecord(record),'catalog-record'); item.className = 'record'; item.dataset.recordKey = record.key; item.setAttribute('aria-pressed',String(selected !== null && selected.key === record.key));
      item.append(make('strong','',identity(record)),make('span','',specByLayer.get(record.layer)?.label || record.layer),make('span','',carrierLabel(record,registry)));
      const places = field(record,'derivedPlaceNames');
      const placeLabel = Array.isArray(places) ? places.filter(value => typeof value === 'string').join(', ') : '';
      const contextLabel = [record.tac === null ? '' : `TAC ${record.tac}`,placeLabel].filter(Boolean).join(' · ');
      if (contextLabel) item.append(make('span','',contextLabel));
      if (record.lat === null) item.append(make('span','','Unplotted · source coordinate role retained'));
      container.append(item);
    }
    node('count').textContent = `${filtered.length.toLocaleString('en-US')} matches in ${appliedView.label} · ${manifest.totalRecords.toLocaleString('en-US')} records retained in all views · ${filtered.filter(record => record.lat === null).length} unplotted`;
    const pages = Math.max(1,Math.ceil(filtered.length / pageSize)); node('page').textContent = `${page + 1} / ${pages}`; button('previous').disabled = page === 0; button('next').disabled = page + 1 >= pages; button('download').disabled = filtered.length === 0;
  }
  /** @returns {void} */
  function emptyDetail() { if (inspector.open) inspector.close(); const detail = node('detail'); const title = make('h3','','Choose a matching record to follow its evidence.'); title.id = 'detail-title'; detail.replaceChildren(title,make('p','','Full identities, coordinate meaning, source dates, and retained fields appear here. Selecting a coverage record or Flyover tour also loads its complete local payload.')); delete detail.dataset.recordKey; }
  /** @param {CatalogRecord} record @returns {void} */
  function showRecord(record) {
    if (!inspector.open) rememberInspectorFocus();
    if (selected?.key === record.key && node('detail').dataset.recordKey === record.key && currentDetail !== null && !currentDetail.signal.aborted) { revealInspector(); return; }
    selected = record; cameraFrames = []; currentDetail?.abort(); currentDetail = new AbortController(); streetMap.selectRecord(record.key); updateSelectionSummary(record); list(); detail(record,currentDetail.signal); inspector.scrollTop = 0; revealInspector(); drawLater();
  }
  /** @param {CatalogRecord} record @returns {void} */
  function openRecord(record) { showRecord(record); }
  /** @param {CatalogRecord} record @param {AbortSignal} signal @returns {void} */
  function detail(record,signal) {
    const panel = node('detail'); panel.replaceChildren(); panel.dataset.recordKey = record.key;
    const title = make('h3','',identity(record)); title.id = 'detail-title'; title.dataset.testid = 'catalog-detail-title';
    panel.append(title,make('p','',record.role),make('p','','Observation time: unknown / not supplied. A returned estimate, a resource anchor, and an administrative location are different claims. No independently verified full-identity-to-physical-site link is established.'));
    const networks = carrierNetworkLabels(record,registry);
    const fields = make('dl','',''); fields.append(datum('Carrier / network names and codes',networks.length ? networks.join('; ') : carrierLabel(record,registry)),datum('Source layer',specByLayer.get(record.layer)?.label || record.layer),datum('Source record key',record.key),datum('Retained record ID',record.id),datum('Latitude / longitude',record.lat === null || record.lon === null ? 'Unplotted; original source coordinate system retained' : `${record.lat}, ${record.lon}`),datum('Full NR NCI',record.nci || 'Not supplied'),datum('Full LTE ECI',record.eci || (field(record,'sentinel') === true ? 'Unknown-cell sentinel; not a valid ECI' : 'Not supplied')),datum('TAC',record.tac || 'Not supplied'),datum('Radio / channel',`${record.radio ? record.radio.toUpperCase() : 'Not supplied'} / ${record.channel || 'Not supplied'}`),datum('PCI assignment / raw value',record.pci === null ? 'Not supplied / unassigned' : `${record.pci}${record.layer === 'outliers' ? ' · raw outlier' : ''}`),datum('Source horizontal accuracy',field(record,'hAccMetres') === null ? 'Not supplied' : `${display(field(record,'hAccMetres'))} m; source field, not surveyed-site proof`),datum('Provider coverage range',field(record,'providerRangeMetres') === null ? 'Not supplied' : `${display(field(record,'providerRangeMetres'))} m; not horizontal accuracy`),datum('Provider first / last dates',`${display(field(record,'firstSeen'))} / ${display(field(record,'lastSeen'))}`),datum('Source administrative date',display(field(record,'sourceDate')))); panel.append(fields);
    if (record.layer === 'coverage') {
      const bounds = coverageBounds({key:record.key,layer:'coverage',lat:record.lat,lon:record.lon,raw:rawRecord(record)});
      fields.append(datum('Retained grid latitude bounds · south / north',`${bounds.south} / ${bounds.north}`),datum('Retained grid longitude bounds · west / east',`${bounds.west} / ${bounds.east}`));
      panel.append(make('p','','The rectangle follows zoom-18 Morton/Web Mercator grid bounds derived from the saved index key. It describes the source spatial cell, not a measured antenna coverage contour. The marker remains the retained grid center.'));
    }
    if (field(record,'sentinel') === true) panel.append(make('p','','The preserved raw LTE cell value is the unknown-cell sentinel 4294967295 (0xFFFFFFFF), outside the 28-bit ECI domain. It is not normalized into a full LTE identity.'));
    if (record.layer === 'flyover' || record.layer === 'flyoverCatalog') panel.append(make('p','','This is a virtual map resource. Radian-to-degree interpretation produces the displayed anchor; the source’s original angular values remain in the retained fields. Presence does not establish a visit or a device position.'));
    if (record.layer === 'registeredSites') panel.append(make('p','','Permit addresses can describe proposed work, distributed antenna systems, alterations, removals, or expired work. The date/status fields do not prove a currently operating antenna.'));
    if (record.layer === 'documentedPlans') panel.append(make('p','','Original NAD83 planned coordinates are documentary and remain unplotted. The original drawing could not be directly retrieved or visually verified; no WGS84 transformation or broadcast identity is asserted.'));
    const actions = make('div','actions',''); actions.append(action('Download retained record ↓',() => download(`atlas-record-${record.layer}-${record.id.replace(/[^a-z0-9_-]/gi,'-')}.json`,{layer:record.layer,coordinateRole:record.role,record:rawRecord(record)}),'catalog-download-record'));
    const sourceUrl = field(record,'sourceUrl'); if (typeof sourceUrl === 'string') { const parsed = new URL(sourceUrl); if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) actions.append(link('Open published source ↗',sourceUrl)); }
    actions.append(link('Read source interpretation ↗','../index.html'));
    const sourceFields = expandedRawDetails('Complete retained source fields',rawRecord(record)); sourceFields.dataset.testid = 'catalog-source-fields';
    panel.append(actions,sourceFields);
    const networkCards = registry.carriers.filter(carrier => record.carriers.includes(carrier.code));
    if (networkCards.length) {
      const labels = make('details','',''); labels.open = true; labels.append(make('summary','','Network names, assignment dates, and sources'));
      for (const carrier of networkCards) { labels.append(make('h4','',`${carrier.name} · ${carrier.code}`),make('p','',`${carrier.status} · evidence date ${carrier.asOf || 'not supplied'}. ${carrier.note}`)); for (const source of registry.sources.filter(source => carrier.sourceIds.includes(source.id))) labels.append(link(source.title + ' ↗',source.url),' '); }
      panel.append(labels);
    }
    if (record.layer === 'independentLte' || record.layer === 'independentNr') panel.append(make('p','','Cell measurements: OpenCellID via mcc-mnc.org mirror, CC BY-SA 4.0. Database first/last dates describe the provider’s record, not an observation by this Mac. The provider’s range is not horizontal accuracy. Source-specific reuse questions remain unresolved; no vendor license grant or endorsement is asserted. See the source and data notices for each source family.'));
    if (record.layer === 'coverage' || record.layer === 'outliers') {
      const payload = make('section','native-payload',''); payload.dataset.testid = 'catalog-native-payload'; panel.append(payload);
      const load = action('Load native coverage wire and qualified postings',() => { loadCoverage(record,load,payload,signal); },'catalog-load-wire'); actions.append(load);
      panel.append(rawDetails('Native coverage schema · LTE tag 5 / NR tag 6',manifest.coverageSchema));
      loadCoverage(record,load,payload,signal);
    }
    if (record.layer === 'flyover') { const payload = make('section','native-payload',''); payload.dataset.testid = 'catalog-tour-payload'; panel.append(payload); const load = action('Load virtual camera sequence',() => { loadTour(record,load,payload,signal); },'catalog-load-tour'); actions.append(load); loadTour(record,load,payload,signal); }
  }
  /** @param {CatalogRecord} record @param {HTMLButtonElement} load @param {HTMLElement} panel @param {AbortSignal} signal @returns {Promise<void>} */
  async function loadCoverage(record,load,panel,signal) {
    if (signal.aborted || selected?.key !== record.key || load.dataset.payloadState === 'loading' || load.dataset.payloadState === 'loaded') return;
    load.disabled = true; load.dataset.payloadState = 'loading'; load.textContent = 'Loading native coverage payload…'; const progress = make('p','','Loading the selected native coverage payload…'); progress.setAttribute('role','status'); panel.replaceChildren(progress);
    try {
      if (!record.detailPath) throw new Error('This record has no source coverage detail file.');
      const chunk = validateCoverageChunk(await localJson(record.detailPath,signal));
      const expectedId = record.layer === 'coverage' ? record.id : `C${display(field(record,'sourceOrdinal'))}`;
      const source = chunk.find(item => item.id === expectedId); if (!source) throw new Error(`Native coverage detail ${expectedId} was not found in ${record.detailPath}.`);
      if (signal.aborted || selected?.key !== record.key) return;
      const postings = coveragePostings(source); progress.textContent = `${postings.length} native LTE/NR postings. These bind network/radio/channel context, not a full cell identity or antenna.`;
      const wrap = make('div','table-wrap',''); const table = make('table','',''); table.dataset.testid = 'catalog-postings'; const caption = make('caption','',`Qualified source postings for ${source.id}`); const head = make('thead','',''); const header = make('tr','','');
      for (const label of ['Radio','Network / carrier','Channel','Context PCIs','Band','Count','RSRP raw']) { const th = make('th','',label); th.scope = 'col'; header.append(th); } head.append(header); const body = make('tbody','','');
      for (const posting of postings) { const row = make('tr','',''); const carrier = registry.carriers.find(item => item.code === posting.carrier); for (const value of [posting.radio.toUpperCase(),`${posting.carrier || 'Not supplied'} · ${carrier ? carrier.name : 'Assignment unresolved'}`,posting.channel || 'Not supplied',posting.pcis.join(', ') || 'No PCI supplied',posting.band || 'Not supplied',posting.count || 'Not supplied',posting.rsrpRaw || 'Not supplied']) row.append(make('td','',value)); body.append(row); }
      const sourceFields = expandedRawDetails('Complete selected native coverage payload',source.raw); sourceFields.dataset.testid = 'catalog-native-source-fields';
      table.append(caption,head,body); wrap.append(table); panel.append(wrap,sourceFields,action('Download native payload ↓',() => download(`atlas-coverage-${source.id}.json`,{record:source.raw,schema:manifest.coverageSchema}),'catalog-download-wire')); load.dataset.payloadState = 'loaded'; load.textContent = 'Native coverage payload loaded';
    } catch (error) { if (!signal.aborted && selected?.key === record.key) { progress.textContent = error instanceof Error ? error.message : 'The selected native coverage payload could not be loaded.'; progress.setAttribute('role','alert'); load.dataset.payloadState = 'failed'; load.textContent = 'Retry native coverage payload'; load.disabled = false; } }
  }
  /** @param {CatalogRecord} record @param {HTMLButtonElement} load @param {HTMLElement} panel @param {AbortSignal} signal @returns {Promise<void>} */
  async function loadTour(record,load,panel,signal) {
    if (signal.aborted || selected?.key !== record.key || load.dataset.payloadState === 'loading' || load.dataset.payloadState === 'loaded') return;
    load.disabled = true; load.dataset.payloadState = 'loading'; load.textContent = 'Loading complete camera sequence…'; const progress = make('p','','Loading the original virtual camera sequence…'); progress.setAttribute('role','status'); panel.replaceChildren(progress);
    try {
      if (!record.detailPath) throw new Error('The selected Flyover record has no camera-path file.'); const tour = validateTour(await localJson(record.detailPath,signal)); if (signal.aborted || selected?.key !== record.key) return;
      cameraFrames = tour.frames; progress.textContent = `${tour.frames.length} virtual camera frames loaded. The sequence is a map resource, not an observed route or visit.`;
      const fit = fitViewport(tour.frames.map(frame => ({...record,lat:frame.lat,lon:frame.lon})),canvas.clientWidth / canvas.clientHeight); if (fit) view = fit; drawLater();
      const wrap = make('div','table-wrap',''); const table = make('table','',''); table.dataset.testid = 'catalog-camera-frames'; const caption = make('caption','','All source camera-frame coordinates; original angular/animation fields are in the complete source payload.'); const head = make('thead','',''); const header = make('tr','',''); for (const label of ['Frame','Latitude','Longitude']) { const th = make('th','',label); th.scope = 'col'; header.append(th); } head.append(header); const body = make('tbody','',''); for (const frame of tour.frames) { const row = make('tr','',''); for (const value of [String(frame.ordinal),String(frame.lat),String(frame.lon)]) row.append(make('td','',value)); body.append(row); } table.append(caption,head,body); wrap.append(table);
      const sourceFields = expandedRawDetails('Complete Flyover source component and camera path',tour.raw); sourceFields.dataset.testid = 'catalog-tour-source-fields';
      panel.append(wrap,sourceFields,action('Download complete tour ↓',() => download(`atlas-tour-${record.id}.json`,tour.raw),'catalog-download-tour')); load.dataset.payloadState = 'loaded'; load.textContent = 'Complete camera sequence loaded';
    } catch (error) { if (!signal.aborted && selected?.key === record.key) { progress.textContent = error instanceof Error ? error.message : 'The selected Flyover tour could not be loaded.'; progress.setAttribute('role','alert'); load.dataset.payloadState = 'failed'; load.textContent = 'Retry complete camera sequence'; load.disabled = false; } }
  }

  /** @param {CatalogRecord[]} candidates @param {Query} query @param {AbortSignal} signal @returns {Promise<Set<string>>} */
  async function qualifyCoverage(candidates,query,signal) {
    let coverage = candidates.filter(record => record.layer === 'coverage');
    if (!coverage.length) return new Set();
    const needsPostings = query.pcis.length || query.channels.length || query.radios.length || query.radio;
    if (!needsPostings) return new Set(coverage.map(record => record.id));
    if (query.pcis.length > 8) throw new Error('A single search can qualify at most eight PCI values. Split the search to keep local native-wire scans bounded.');
    if (query.pcis.length) {
      for (const pci of [...new Set(query.pcis)]) {
        if (!pciIndex.values.includes(pci)) return new Set();
        const rows = validatePciPostings(await localJson(`pci/pci-${pci}.json`,signal),pci); const ids = new Set(rows.filter(row => postingMatches(row,query)).map(row => row.id)); coverage = coverage.filter(record => ids.has(record.id));
        if (!coverage.length) return new Set();
      }
    } else {
      const radios = ['lte','nr'].map(asRadio).filter(value => radioMatches(value,query));
      /** @type {Set<string>} */ const ids = new Set();
      for (const radio of radios) { const rows = validateRadioPostings(await localJson(pciIndex.radioFiles[radio],signal),radio); for (const row of rows) if (postingMatches(row,query)) ids.add(row.id); }
      coverage = coverage.filter(record => ids.has(record.id));
    }
    if (!query.channels.length && query.pcis.length < 2) return new Set(coverage.map(record => record.id));
    /** @type {Map<string,CatalogRecord[]>} */ const groups = new Map();
    for (const record of coverage) { if (!record.detailPath) throw new Error(`Coverage ${record.id} has no native detail file for channel qualification.`); const group = groups.get(record.detailPath); if (group) group.push(record); else groups.set(record.detailPath,[record]); }
    /** @type {Set<string>} */ const matches = new Set();
    let completed = 0;
    for (const [path,group] of groups) {
      signal.throwIfAborted(); node('status').textContent = `Checking native channel/PCI postings · ${completed + 1} / ${groups.size} source chunks. Previous valid results remain visible. Change a filter to cancel this scan.`;
      const expected = new Set(group.map(record => record.id)); const chunk = validateCoverageChunk(await localJson(path,signal));
      for (const row of chunk) if (expected.has(row.id) && coveragePostings(row).some(posting => postingMatches(posting,query))) matches.add(row.id);
      completed += 1;
    }
    return matches;
  }
  /** @returns {Promise<boolean>} */
  async function apply() {
    const sequence = ++searchSequence; currentSearch?.abort(); currentSearch = new AbortController(); const signal = AbortSignal.any([currentSearch.signal,AbortSignal.timeout(120000)]);
    try {
      const requestedView = catalogView(viewSelect.value); const prepared = compileQuery(queryInput.value,layerSelect.value,carrierSelect.value,radioSelect.value,registry); const text = queryInput.value;
      node('query-error').hidden = true; queryInput.removeAttribute('aria-invalid'); node('status').textContent = 'Qualifying the local source records… Previous valid results remain visible until the search finishes.';
      const candidates = records.filter(record => recordInView(record,requestedView) && recordMatches(record,prepared)); const qualified = await qualifyCoverage(candidates,prepared,signal);
      if (sequence !== searchSequence) return false; signal.throwIfAborted();
      const nextFiltered = candidates.filter(record => record.layer !== 'coverage' || qualified.has(record.id));
      const selectedKey = selected === null ? null : selected.key; const nextSelected = nextFiltered.find(record => record.key === selectedKey) || null;
      streetMap.updateRecords(streetRecords(nextFiltered)); streetMap.selectRecord(nextSelected === null ? null : nextSelected.key);
      filtered = nextFiltered; selected = nextSelected; appliedText = text; appliedQuery = prepared; appliedView = requestedView; page = 0;
      updateSelectionSummary(selected);
      if (!selected) { cameraFrames = []; currentDetail?.abort(); emptyDetail(); }
      drawRecords = [...filtered].sort((a,b) => order[a.layer] - order[b.layer]); list(); fit();
      node('network-exclusion').hidden = !(requestedView.id === 'all' && (prepared.carrier || prepared.radio || prepared.networks.length || prepared.radios.length));
      node('pci-help').hidden = !(prepared.pcis.length && requestedView.id !== 'coverage' && requestedView.id !== 'diagnostics' && requestedView.id !== 'all');
      node('status').textContent = `${filtered.length.toLocaleString('en-US')} matching records in ${requestedView.label}. ${prepared.pcis.length ? 'PCI results are raw source/context matches; full identities are not joined to grids.' : 'All source roles and original coordinate digits are retained.'}${prepared.channels.length ? ' Channel qualifiers were checked against the same native posting.' : ''}`;
      return true;
    } catch (error) {
      if (sequence !== searchSequence) return false;
      node('query-error').textContent = `${error instanceof Error ? error.message : 'The local search could not be completed.'} Previous valid results remain displayed.`; node('query-error').hidden = false; queryInput.setAttribute('aria-invalid','true'); node('status').textContent = 'Search was not applied. Correct the query or restore the reported local data file.';
      return false;
    }
  }
  /** @returns {void} */
  function fit() { const fitted = fitViewport(filtered,canvas.clientWidth / canvas.clientHeight); if (fitted) view = fitted; streetMap.fitRecords(); node('map-area').textContent = 'Matching source locations'; drawLater(); }
  /** @param {number} south @param {number} north @param {number} west @param {number} east @param {string} label @returns {void} */
  function focusCanvasArea(south,north,west,east,label) {
    const lower = mercator(south,west); const upper = mercator(north,east);
    view = {x:(west + east) / 2,y:(lower.y + upper.y) / 2,span:Math.max((east - west) * 1.12,(upper.y - lower.y) * canvas.clientWidth / canvas.clientHeight * 1.12)};
    node('map-area').textContent = label; drawLater();
  }
  /** @param {number} south @param {number} north @param {number} west @param {number} east @param {string} label @returns {void} */
  function focusArea(south,north,west,east,label) { focusCanvasArea(south,north,west,east,label); streetMap.focusArea(south,north,west,east,label); }
  /** @returns {void} */
  function focusLosAngeles() { const label = 'Downtown Los Angeles · source locations'; const bounds = downtownBounds(node('street-map').clientWidth); focusCanvasArea(33.95,34.16,-118.4,-118.1,label); streetMap.focusArea(bounds.south,bounds.north,bounds.west,bounds.east,label); }
  /** @param {number} factor @returns {void} */
  function zoom(factor) { view = {...view,span:Math.max(.0005,Math.min(800,view.span * factor))}; streetMap.zoom(factor); drawLater(); }

  /** Clear scope-specific narrowing while preserving explicit search terms. @returns {void} */
  function changeView() {
    const chosen = catalogView(viewSelect.value); const narrowed = layerSelect.value !== ''; const networkCleared = !chosen.networkFilters && (carrierSelect.value !== '' || radioSelect.value !== '');
    const placeholder = make('option','','All types in this view'); placeholder.value = ''; layerSelect.replaceChildren(placeholder);
    for (const spec of manifest.layers.filter(spec => chosen.layers.includes(spec.id))) { const option = make('option','',`${spec.label} (${spec.count.toLocaleString('en-US')})`); option.value = spec.id; layerSelect.append(option); }
    if (!chosen.networkFilters) { carrierSelect.value = ''; radioSelect.value = ''; }
    carrierSelect.disabled = !chosen.networkFilters; radioSelect.disabled = !chosen.networkFilters;
    radioSelect.options[0].textContent = chosen.id === 'all' ? 'All radios and non-radio records' : 'LTE and NR';
    node('view-description').textContent = chosen.description;
    node('filter-notice').textContent = [narrowed ? 'Advanced record-type narrowing cleared for the new view.' : '',networkCleared ? 'Carrier and radio selections cleared: this view has no broadcast network identities.' : '',!chosen.networkFilters ? 'Carrier and LTE/NR controls do not apply here. Explicit search terms remain in effect.' : chosen.id === 'all' && (carrierSelect.value || radioSelect.value) ? 'Carrier or radio filtering excludes records without that identity. Reset these selectors to include unrelated source roles.' : ''].filter(Boolean).join(' ');
    node('pci-help').hidden = true;
  }
  changeView();
  const usedCodes = new Set(records.flatMap(record => record.carriers));
  for (const carrier of registry.carriers.filter(carrier => usedCodes.has(carrier.code))) { const option = make('option','',`${carrier.name} · ${carrier.code}${carrier.status === 'historical' ? ' (dated evidence)' : carrier.status === 'unresolved' ? ' (unresolved)' : ''}`); option.value = carrier.code; carrierSelect.append(option); }
  node('filters').addEventListener('submit',event => { event.preventDefault(); apply(); }); for (const item of [layerSelect,carrierSelect,radioSelect]) item.addEventListener('change',() => { apply(); });
  viewSelect.addEventListener('change',() => { changeView(); apply(); });
  button('reset').addEventListener('click',async () => { queryInput.value = ''; viewSelect.value = 'cellular'; layerSelect.value = ''; carrierSelect.value = ''; radioSelect.value = ''; changeView(); const sequence = searchSequence + 1; const applied = await apply(); if (applied && sequence === searchSequence) focusLosAngeles(); });
  button('show-coverage').addEventListener('click',() => { viewSelect.value = 'coverage'; changeView(); apply(); });
  button('show-documents').addEventListener('click',() => { queryInput.value = ''; viewSelect.value = 'documentation'; changeView(); node('filter-notice').textContent += ' The search text was cleared to browse all plan documents.'; apply(); node('filters').scrollIntoView({behavior:'smooth',block:'start'}); viewSelect.focus(); });
  button('previous').addEventListener('click',() => { if (page > 0) { page -= 1; list(); node('list').scrollTop = 0; } }); button('next').addEventListener('click',() => { if ((page + 1) * pageSize < filtered.length) { page += 1; list(); node('list').scrollTop = 0; } });
  button('zoom-in').addEventListener('click',() => zoom(.6)); button('zoom-out').addEventListener('click',() => zoom(1 / .6)); button('fit').addEventListener('click',fit);
  button('map-us').addEventListener('click',() => focusArea(24,50,-126,-66,'United States · contiguous states')); button('map-la').addEventListener('click',focusLosAngeles); button('map-alaska').addEventListener('click',() => focusArea(51,72,-170,-129,'Alaska · actual geographic position')); button('map-hawaii').addEventListener('click',() => focusArea(18,23,-161,-154,'Hawaii · actual geographic position')); button('map-world').addEventListener('click',() => focusArea(-60,80,-180,180,'World · actual source coordinates'));
  button('theme').addEventListener('click',drawLater);
  button('download').addEventListener('click',() => {
    const layers = manifest.layers.map(spec => { const rows = filtered.filter(record => record.layer === spec.id); return {id:spec.id,coordinateRole:spec.coordinateRole,columns:rows.length ? rows[0].columns : [],rows:rows.map(record => record.cells)}; }).filter(layer => layer.rows.length);
    download('atlas-location-records-filtered.json',{version:1,checkedAt:manifest.checkedAt,interpretation:manifest.interpretation,search:{query:appliedText,view:appliedView.id,layer:appliedQuery.layer,carrier:appliedQuery.carrier,radio:appliedQuery.radio},count:filtered.length,layers,nativeDetailManifest:'../data/catalog/index.json',note:'Coverage wire and complete camera source payloads remain in the separate local detail files. No unsupported full-ID/PCI/site join is added.'});
  });
  canvas.addEventListener('keydown',event => {
    if (event.key === '+' || event.key === '=') zoom(.6); else if (event.key === '-' || event.key === '_') zoom(1 / .6); else if (event.key === 'ArrowLeft') { view = {...view,x:view.x - view.span * .15}; drawLater(); } else if (event.key === 'ArrowRight') { view = {...view,x:view.x + view.span * .15}; drawLater(); } else if (event.key === 'ArrowUp') { view = {...view,y:Math.min(180,view.y + view.span * .1)}; drawLater(); } else if (event.key === 'ArrowDown') { view = {...view,y:Math.max(-180,view.y - view.span * .1)}; drawLater(); } else return; event.preventDefault();
  });
  canvas.addEventListener('pointerdown',event => { if (event.button !== 0) return; drag = {startX:event.clientX,startY:event.clientY,view,moved:false}; canvas.setPointerCapture(event.pointerId); });
  canvas.addEventListener('pointermove',event => { if (!drag) return; const dx = event.clientX - drag.startX; const dy = event.clientY - drag.startY; if (Math.hypot(dx,dy) > 4) drag.moved = true; if (drag.moved) { const scale = canvas.clientWidth / drag.view.span; view = {...drag.view,x:drag.view.x - dx / scale,y:Math.max(-180,Math.min(180,drag.view.y + dy / scale))}; drawLater(); } });
  canvas.addEventListener('pointerup',event => { const pending = drag; drag = null; if (!pending || pending.moved) return; const box = canvas.getBoundingClientRect(); const x = event.clientX - box.left; const y = event.clientY - box.top; const group = visibleGroups.find(item => Math.hypot(item.x - x,item.y - y) <= mapGroupRadius(item.members.length) + 3); if (group) { const fitted = fitViewport(group.members,canvas.clientWidth / canvas.clientHeight); if (fitted) view = fitted; drawLater(); if (group.members.length === 1) openRecord(group.members[0]); return; } let distance = 10; /** @type {CatalogRecord|null} */ let closest = null; for (let index = visiblePoints.length - 1; index >= 0; index -= 1) { const point = visiblePoints[index]; const candidate = Math.hypot(point.x - x,point.y - y); if (candidate < distance) { distance = candidate; closest = point.record; } } if (!closest) { const rectangle = [...visibleRectangles].reverse().find(item => x >= item.bounds.left && x <= item.bounds.right && y >= item.bounds.top && y <= item.bounds.bottom); if (rectangle) closest = rectangle.record; } if (closest) openRecord(closest); });
  canvas.addEventListener('pointercancel',() => { drag = null; });
  new ResizeObserver(() => { drawLater(); streetMap.resize(); }).observe(canvas);
  window.addEventListener('pagehide',event => { if (!event.persisted) { currentDetail?.abort(); currentSearch?.abort(); streetMap.dispose(); } });
  for (const id of ['search','reset']) button(id).disabled = false; for (const item of [queryInput,viewSelect,layerSelect]) item.disabled = false;
  list(); focusLosAngeles(); node('status').textContent = `${filtered.length.toLocaleString('en-US')} cellular estimate records shown. All ${records.length.toLocaleString('en-US')} retained records remain available across the evidence views. Selecting a coverage record or Flyover tour automatically opens its complete local payload.`;
}

/** @returns {Promise<void>} */
async function load() {
  for (const id of ['search','reset']) button(id).disabled = true; for (const id of ['view','layer','carrier','radio']) select(id).disabled = true; input('query').disabled = true;
  const controller = new AbortController();
  try {
    const manifest = validateManifest(await localJson('index.json',controller.signal));
    const [registry,pciIndex,mapContext] = await Promise.all([localJson(manifest.carrierRegistryUrl,controller.signal).then(validateRegistry),localJson(manifest.pciIndexUrl,controller.signal).then(validatePciIndex),localMapContext(controller.signal)]);
    let completed = 0;
    const layers = await Promise.all(manifest.layers.map(async spec => { const raw = await localJson(spec.url,controller.signal); const rows = validateLayer(raw,spec,registry); completed += 1; node('status').textContent = `Loading columnar indexes · ${completed} / ${manifest.layers.length} layers validated. Full wire and camera payloads remain deferred.`; return rows; }));
    const records = layers.flat(); if (records.length !== manifest.totalRecords) throw new Error('The complete catalog row count disagrees with its manifest.'); await start(manifest,registry,pciIndex,records,mapContext);
  } catch (error) { controller.abort(); node('error').textContent = error instanceof Error ? error.message : 'The complete local catalog could not be loaded.'; node('error').hidden = false; node('status').textContent = 'Catalog loading failed. No example points or alternate source files were substituted.'; }
}

button('theme').addEventListener('click',() => { const light = document.documentElement.dataset.theme !== 'light'; document.documentElement.dataset.theme = light ? 'light' : 'dark'; button('theme').textContent = light ? 'Dark theme' : 'Light theme'; button('theme').setAttribute('aria-label',light ? 'Switch to dark theme' : 'Switch to light theme'); });
load();
