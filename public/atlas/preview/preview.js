/**
 * Local-only presentation boundary. Data is fetched from this review bundle,
 * validated before display, and rendered as text or canvas primitives. No map
 * provider, analytics, device-location, or external runtime service is used.
 */
import {LAYER_LABELS,LAYERS,VIEWS,viewAt,layerInView,mapProfileFromQuery,mapDisplayFromQuery,initialViewForProfile,coverageBounds,sourceHorizontalAccuracy,providerCoverageRange,carrierPatterns,validateDataset,parseSearch,filterRecords,carrierLabel,identityLabel,roleExplanation,project,unproject,projectGeographic,unprojectGeographic,distanceMetres} from './preview-model.js';
import {validateMapContext,drawMapContext} from '../map-context.js';

/** @typedef {import('./preview-model.js').Dataset} Dataset */
/** @typedef {import('./preview-model.js').EvidenceRecord} EvidenceRecord */
/** @typedef {import('./preview-model.js').EvidenceSource} EvidenceSource */
/** @typedef {import('./preview-model.js').Filters} Filters */
/** @typedef {import('./preview-model.js').Layer} Layer */
/** @typedef {import('./preview-model.js').View} View */
/** @typedef {import('./preview-model.js').MapProfile} MapProfile */
/** @typedef {import('./preview-model.js').MapDisplay} MapDisplay */
/** @typedef {import('./preview-model.js').Position} Position */
/** @typedef {import('../map-context.js').MapContext} MapContext */
/** @typedef {import('../map-context.js').MapPalette} MapPalette */
/** @typedef {import('./preview-model.js').CoverageBounds} CoverageBounds */
/** @typedef {import('./preview-model.js').JsonValue} JsonValue */
/** @typedef {{east:number,north:number,span:number}} Viewport */
/** @typedef {{left:number,top:number,right:number,bottom:number}} PlotBounds */
/** @typedef {{record:EvidenceRecord,x:number,y:number,bounds:PlotBounds|null}} PlotPoint */
/** @typedef {{x:number,y:number,records:EvidenceRecord[],radius:number}} PlotCluster */
/** @typedef {{background:string,grid:string,gridText:string,ring:string,text:string,lte:string,nr:string,coverage:string,pole:string,permit:string,other:string,tmobile:string,att:string,verizon:string,ocean:string,map:MapPalette}} PlotPalette */

/** @param {string} id @returns {HTMLElement} */
function element(id) {
  const node = document.getElementById(id);
  if (!(node instanceof HTMLElement)) throw new Error(`Preview interface element #${id} is missing. Restore the complete research-preview bundle.`);
  return node;
}

/** @param {string} id @returns {HTMLInputElement} */
function input(id) {
  const node = element(id);
  if (!(node instanceof HTMLInputElement)) throw new Error(`Preview input #${id} has an invalid element type.`);
  return node;
}

/** @param {string} id @returns {HTMLSelectElement} */
function select(id) {
  const node = element(id);
  if (!(node instanceof HTMLSelectElement)) throw new Error(`Preview selection #${id} has an invalid element type.`);
  return node;
}

/** @param {string} id @returns {HTMLButtonElement} */
function control(id) {
  const node = element(id);
  if (!(node instanceof HTMLButtonElement)) throw new Error(`Preview button #${id} has an invalid element type.`);
  return node;
}

/** @param {HTMLCanvasElement} canvas @returns {CanvasRenderingContext2D} */
function plotContext(canvas) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser could not create a 2D coordinate plot. Use a browser with Canvas 2D support to explore these records.');
  return context;
}

/** @template {keyof HTMLElementTagNameMap} K @param {K} tag @param {string} className @param {string} text @returns {HTMLElementTagNameMap[K]} */
function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** @param {string} text @param {string} className @param {() => void} action @param {string} testId @returns {HTMLButtonElement} */
function actionButton(text, className, action, testId) {
  const button = make('button', className, text);
  button.type = 'button';
  button.dataset.testid = testId;
  button.addEventListener('click', action);
  return button;
}

/** @param {string} text @param {string} url @returns {HTMLAnchorElement} */
function evidenceLink(text, url) {
  const link = make('a', '', text);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.referrerPolicy = 'no-referrer';
  return link;
}

/** @param {JsonValue} value @returns {string} */
function sourceValue(value) {
  return value === null || value === undefined ? 'Not supplied' : typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : JSON.stringify(value);
}

/** @param {EvidenceRecord} record @returns {string} */
function coordinates(record) {
  return record.lat === null || record.lon === null ? 'Unplotted · source coordinate system retained' : `${record.lat}, ${record.lon}`;
}

/** @param {string} filename @param {JsonValue} value @returns {void} */
function downloadJson(filename, value) {
  const blob = new Blob([JSON.stringify(value, null, 2) + '\n'], {type:'application/json;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const link = make('a', '', '');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** @param {string} label @param {string} value @param {string} className @returns {HTMLDivElement} */
function detailValue(label, value, className) {
  const row = make('div', '', '');
  row.append(make('dt', '', label),make('dd', className, value));
  return row;
}

/** @param {EvidenceSource} source @returns {HTMLDivElement} */
function sourceCard(source) {
  const card = make('div', 'source-reference', '');
  card.append(source.url ? evidenceLink(source.title + ' ↗', source.url) : make('strong', '', source.title));
  card.append(make('p', '', source.scope));
  if (source.licenseUrl) card.append(evidenceLink('License: CC BY-SA 4.0 ↗', source.licenseUrl));
  if (source.attributionUrl) card.append(evidenceLink('Attribution guidance ↗', source.attributionUrl));
  if (source.scope.toLowerCase().includes('unresolved')) card.append(make('p', 'source-use-note', 'Source-specific reuse terms unresolved · no vendor license grant asserted'));
  return card;
}

/** @param {Layer} layer @returns {HTMLSpanElement} */
function swatch(layer) {
  const marker = make('span', `legend-swatch ${layer}`, '');
  marker.setAttribute('aria-hidden', 'true');
  return marker;
}

/** @param {number} span @returns {number} */
function gridStep(span) {
  const target = span / 5;
  const power = 10 ** Math.floor(Math.log10(target));
  return [1,2,5,10].map(multiplier => multiplier * power).find(step => step >= target) || power * 10;
}

/** @param {number} metres @returns {string} */
function distanceLabel(metres) {
  return metres >= 1000 ? `${Number((metres / 1000).toFixed(2))} km` : `${Math.round(metres)} m`;
}

/** @returns {PlotPalette} */
function palette() {
  const styles = getComputedStyle(document.documentElement);
  /** @param {string} name @returns {string} */
  const color = name => styles.getPropertyValue(name).trim();
  return {background:color('--bg'),grid:color('--plot-grid'),gridText:color('--plot-grid-text'),ring:color('--plot-ring'),text:color('--text'),lte:color('--lte'),nr:color('--nr'),coverage:color('--coverage'),pole:color('--pole'),permit:color('--permit'),other:color('--other'),tmobile:color('--tmobile'),att:color('--att'),verizon:color('--verizon'),ocean:color('--map-ocean'),map:{land:color('--map-land'),coast:color('--map-coast'),border:color('--map-border'),countryLabel:color('--map-country-label'),stateBorder:color('--map-state-border'),stateLabel:color('--map-state-label'),placeLabel:color('--map-place-label'),labelHalo:color('--map-label-halo'),street:color('--map-street')}};
}

/** @param {Layer} layer @param {PlotPalette} colors @returns {string} */
function pointColor(layer, colors) {
  if (layer === 'lte' || layer === 'independentLte') return colors.lte;
  if (layer === 'nr' || layer === 'independentNr') return colors.nr;
  if (layer === 'coverage') return colors.coverage;
  if (layer === 'smallCells') return colors.pole;
  if (layer === 'registeredSites' || layer === 'documentedPlans') return colors.permit;
  return colors.other;
}

/** Use only explicitly named network codes; other networks retain their source labels in details. @param {string} code @param {PlotPalette} colors @returns {string} */
function networkColor(code, colors) {
  if (code === '310/260') return colors.tmobile;
  if (code === '310/410') return colors.att;
  if (code === '311/480') return colors.verizon;
  return colors.other;
}

/** @param {EvidenceRecord} record @param {Filters} filters @param {PlotPalette} colors @returns {string} */
function cityPointColor(record, filters, colors) {
  if (record.layer === 'coverage') {
    if (filters.carrier && record.postings.some(posting => posting.carrier === filters.carrier)) return networkColor(filters.carrier,colors);
    const codes = [...new Set(record.postings.map(posting => posting.carrier))];
    return codes.length === 1 ? networkColor(codes[0],colors) : colors.other;
  }
  if (['lte','nr','independentLte','independentNr'].includes(record.layer)) return networkColor(record.carrier,colors);
  return pointColor(record.layer,colors);
}

/** @param {CanvasRenderingContext2D} context @param {Layer} layer @param {number} x @param {number} y @param {number} size @returns {void} */
function pointShape(context, layer, x, y, size) {
  context.beginPath();
  if (layer === 'coverage' || layer === 'outliers') context.rect(x - size, y - size, size * 2, size * 2);
  else if (layer === 'nr' || layer === 'independentNr') { context.moveTo(x, y - size * 1.35); context.lineTo(x + size * 1.15, y); context.lineTo(x, y + size * 1.35); context.lineTo(x - size * 1.15, y); context.closePath(); }
  else if (layer === 'smallCells') { context.moveTo(x, y - size * 1.4); context.lineTo(x + size * 1.3, y + size); context.lineTo(x - size * 1.3, y + size); context.closePath(); }
  else if (layer === 'registeredSites' || layer === 'documentedPlans') {
    for (let index = 0; index < 5; index += 1) { const angle = Math.PI * 2 * index / 5 - Math.PI / 2; const px = x + Math.cos(angle) * size * 1.3; const py = y + Math.sin(angle) * size * 1.3; if (index === 0) context.moveTo(px, py); else context.lineTo(px, py); }
    context.closePath();
  } else context.arc(x, y, size, 0, Math.PI * 2);
}

/** @param {EvidenceRecord[]} records @param {(lat:number,lon:number)=>Position} projector @returns {Viewport|null} */
function fittedViewport(records, projector) {
  const positions = records.flatMap(record => record.lat !== null && record.lon !== null ? [projector(record.lat,record.lon)] : []);
  if (!positions.length) return null;
  const east = positions.map(position => position.east);
  const north = positions.map(position => position.north);
  const minEast = Math.min(...east);
  const maxEast = Math.max(...east);
  const minNorth = Math.min(...north);
  const maxNorth = Math.max(...north);
  return {east:(minEast + maxEast) / 2,north:(minNorth + maxNorth) / 2,span:Math.max(250,(maxEast - minEast) * 1.35,(maxNorth - minNorth) * 1.35)};
}

/** @param {Dataset} dataset @param {CoverageBounds} bounds @returns {Viewport} */
function geographicViewport(dataset, bounds) {
  const southwest = projectGeographic(bounds.south,bounds.west,dataset.studyArea);
  const northeast = projectGeographic(bounds.north,bounds.east,dataset.studyArea);
  return {east:(southwest.east + northeast.east) / 2,north:(southwest.north + northeast.north) / 2,span:Math.max(northeast.east - southwest.east,northeast.north - southwest.north) * 1.15};
}

/** Count groups are display aggregation; every member retains its original coordinate. @param {PlotPoint[]} points @returns {PlotCluster[]} */
function clusteredPoints(points) {
  /** @type {Map<string,PlotCluster>} */ const groups = new Map();
  for (const point of points) {
    const key = `${Math.floor(point.x / 64)},${Math.floor(point.y / 64)}`;
    const group = groups.get(key);
    if (group) { group.records.push(point.record); group.radius = Math.min(30,12 + Math.log2(group.records.length + 1) * 1.3); }
    else groups.set(key,{x:point.x,y:point.y,records:[point.record],radius:13.3});
  }
  const result = [...groups.values()];
  let merged = true;
  while (merged) {
    merged = false;
    for (let first = 0; first < result.length; first += 1) {
      const a = result[first];
      const second = result.findIndex((b,index) => index > first && Math.hypot(a.x - b.x,a.y - b.y) <= a.radius + b.radius + 8);
      if (second < 0) continue;
      a.records = [...a.records,...result[second].records];
      a.radius = Math.min(30,12 + Math.log2(a.records.length + 1) * 1.3);
      result.splice(second,1); merged = true; break;
    }
  }
  return result;
}

/** Present existing public-area cellular and grid records as a map-first privacy study. @returns {void} */
function configureCityMap() {
  document.body.classList.add('city-map');
  document.title = 'Downtown LA cellular evidence map · Local Evidence Atlas';
  element('hero-eyebrow').textContent = 'Local Evidence Atlas / Downtown Los Angeles';
  element('page-title').textContent = 'Downtown LA cellular evidence map';
  element('hero-lead').textContent = 'Explore cellular position estimates, coverage grids and network patterns in a 5 km public Downtown Los Angeles study area. Keeping these records inspectable helps explain the location infrastructure behind everyday services and supports informed choices about autonomy and privacy. Select a point to follow its identifiers, coordinates and source evidence.';
  element('explorer-title').textContent = 'Explore the study area';
  element('target-case').hidden = true;
  const explorer = element('explorer');
  const guide = element('reading-guide');
  const carrierContext = element('carrier-context');
  carrierContext.hidden = false;
  carrierContext.before(explorer);
  guide.before(carrierContext);
  const profileLink = element('map-profile-link');
  if (!(profileLink instanceof HTMLAnchorElement)) throw new Error('The map profile navigation link is invalid. Restore preview/index.html.');
  profileLink.href = 'index.html#target-case';
  profileLink.textContent = 'Open the cellular comparison →';
  control('reset-filters').textContent = 'Reset cells + coverage';
}

/** @param {Dataset} dataset @param {MapProfile} profile @param {MapContext} mapContext @param {MapDisplay} initialDisplay @returns {void} */
function startExplorer(dataset, profile, mapContext, initialDisplay) {
  const canvasNode = element('coordinate-plot');
  if (!(canvasNode instanceof HTMLCanvasElement)) throw new Error('The local coordinate plot canvas is missing. Restore the complete review bundle.');
  const context = plotContext(canvasNode);
  const canvas = canvasNode;
  const query = input('identity-search');
  const viewSelect = select('view-filter');
  const displaySelect = select('map-display');
  /** @type {MapDisplay} */ let display = initialDisplay;
  displaySelect.value = display;
  const carrierSelect = select('carrier-filter');
  const radioSelect = select('radio-filter');
  const layerSelect = select('layer-filter');
  const sourceSelect = select('source-filter');
  const pageSize = 40;
  const initialView = initialViewForProfile(profile);
  const gridBounds = new Map(dataset.records.filter(record => record.layer === 'coverage').map(record => [record.key,coverageBounds(record)]));
  if (profile === 'city') {
    const comparison = element('carrier-comparison');
    const table = make('table','','');
    const head = make('thead','',''); const headings = make('tr','','');
    for (const label of ['Carrier / network','Estimate rows','Grids listing network']) { const cell = make('th','',label); cell.scope = 'col'; headings.append(cell); }
    head.append(headings);
    const body = make('tbody','','');
    const patterns = carrierPatterns(dataset);
    const primaryCodes = ['310/260','310/410','311/480','313/100'];
    for (const code of primaryCodes) {
      const pattern = patterns.find(item => item.code === code);
      if (!pattern) throw new Error(`The reviewed carrier-comparison network ${code} is unavailable. Restore the public study dataset.`);
      const row = make('tr','',''); row.dataset.network = code;
      for (const value of [`${pattern.name} · ${pattern.code}`,pattern.estimateRows.toLocaleString('en-US'),pattern.coverageGrids.toLocaleString('en-US')]) row.append(make('td','',value));
      body.append(row);
    }
    table.append(head,body); comparison.replaceChildren(table);
    const details = make('details','other-networks',''); details.dataset.testid = 'other-networks';
    details.append(make('summary','','Inspect other network-code listings'));
    const list = make('ul','','');
    for (const pattern of patterns.filter(item => !primaryCodes.includes(item.code))) list.append(make('li','',`${pattern.name} · ${pattern.code}: ${pattern.estimateRows.toLocaleString('en-US')} estimate rows; ${pattern.coverageGrids.toLocaleString('en-US')} grid listings.`));
    details.append(make('p','field-help','These are network codes returned by the source in this area. A listing does not independently establish that a network operates locally; source artifacts and unresolved assignments remain inspectable.'),list); comparison.append(details);
  }

  /** @type {EvidenceRecord[]} */ let filtered = [];
  /** @type {EvidenceRecord|null} */ let selected = null;
  /** @type {PlotPoint[]} */ let plotPoints = [];
  /** @type {PlotCluster[]} */ let plotClusters = [];
  /** @type {Viewport} */ let viewport = {east:0,north:0,span:11000};
  let mapView = display === 'grid' ? 'source-grid' : 'la';
  /** @type {{x:number,y:number,east:number,north:number}|null} */ let dragStart = null;
  let dragged = false;
  let plotScale = 1;
  /** @type {Filters} */ let appliedFilters = {terms:[],carrier:'',radio:'',layer:'',source:'',view:initialView};
  let appliedQuery = '';
  let page = 0;
  let plotWidth = 0;
  let plotHeight = 0;
  let framePending = false;

  /** @param {number} lat @param {number} lon @returns {Position} */
  function displayPoint(lat, lon) { return display === 'map' ? projectGeographic(lat,lon,dataset.studyArea) : project(lat,lon,dataset.studyArea); }

  /** @param {number} east @param {number} north @returns {{lat:number,lon:number}} */
  function displayCoordinates(east, north) { return display === 'map' ? unprojectGeographic(east,north,dataset.studyArea) : unproject(east,north,dataset.studyArea); }

  /** @returns {void} */
  function schedulePlot() {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(() => { framePending = false; drawPlot(); });
  }

  /** @returns {void} */
  function drawPlot() {
    const rect = canvas.getBoundingClientRect();
    plotWidth = Math.max(1,rect.width);
    plotHeight = Math.max(1,rect.height);
    canvas.width = Math.round(plotWidth * 2);
    canvas.height = Math.round(plotHeight * 2);
    context.setTransform(2,0,0,2,0,0);
    const colors = palette();
    context.fillStyle = display === 'map' ? colors.ocean : colors.background;
    context.fillRect(0,0,plotWidth,plotHeight);
    const usableWidth = Math.max(1,plotWidth - 90);
    const usableHeight = Math.max(1,plotHeight - 90);
    const scale = Math.min(usableWidth,usableHeight) / viewport.span;
    plotScale = scale;
    /** @param {number} east @returns {number} */
    const toX = east => plotWidth / 2 + (east - viewport.east) * scale;
    /** @param {number} north @returns {number} */
    const toY = north => plotHeight / 2 - (north - viewport.north) * scale;
    /** @param {number} lon @param {number} lat @returns {{x:number,y:number}} */
    const geographicPoint = (lon,lat) => { const position = displayPoint(lat,lon); return {x:toX(position.east),y:toY(position.north)}; };
    const center = displayCoordinates(viewport.east,viewport.north);
    const neighbor = displayCoordinates(viewport.east + 1 / scale,viewport.north);
    if (display === 'map') {
      const mapCounts = drawMapContext(context,mapContext,geographicPoint,plotWidth,plotHeight,colors.map,Math.abs(neighbor.lon - center.lon));
      canvas.dataset.mapLabels = JSON.stringify(mapCounts);
    } else {
      const left = viewport.east - plotWidth / scale / 2; const right = viewport.east + plotWidth / scale / 2;
      const bottom = viewport.north - plotHeight / scale / 2; const top = viewport.north + plotHeight / scale / 2;
      const step = gridStep(viewport.span);
      context.lineWidth = 1; context.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace'; context.textBaseline = 'top';
      context.fillStyle = colors.gridText; context.strokeStyle = colors.grid;
      for (let east = Math.ceil(left / step) * step; east <= right; east += step) {
        const x = toX(east); context.beginPath(); context.moveTo(x,0); context.lineTo(x,plotHeight); context.stroke();
        context.fillText(displayCoordinates(east,viewport.north).lon.toFixed(viewport.span < 1000 ? 4 : 3) + '°',x + 5,10);
      }
      for (let north = Math.ceil(bottom / step) * step; north <= top; north += step) {
        const y = toY(north); context.beginPath(); context.moveTo(0,y); context.lineTo(plotWidth,y); context.stroke();
        context.fillText(displayCoordinates(viewport.east,north).lat.toFixed(viewport.span < 1000 ? 4 : 3) + '°',10,y + 5);
      }
      delete canvas.dataset.mapLabels;
    }
    canvas.dataset.mapView = mapView; canvas.dataset.display = display;
    canvas.dataset.mapContext = display === 'map' ? 'loaded' : 'not-used';
    element('plot-title').textContent = display === 'map' ? 'Geographic evidence map' : 'Source coordinate grid';
    element('plot-subtitle').textContent = display === 'map' ? 'Local basemap · source records at their coordinates' : 'Latitude / longitude · linear source-coordinate display';
    element('plot-notice').textContent = display === 'map' ? 'Local basemap · no external map requests' : 'Source grid · retained coordinate geometry';
    element('map-attribution').hidden = display === 'grid';
    context.strokeStyle = colors.ring;
    context.setLineDash([5,6]);
    context.beginPath(); context.arc(toX(0),toY(0),5000 * scale,0,Math.PI * 2); context.stroke();
    context.setLineDash([]);
    context.fillStyle = colors.gridText;
    if (viewport.span >= 7000 && viewport.span < 100000) { context.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace'; context.fillText('5 km study boundary',toX(-3100),toY(4200)); }
    const order = {coverage:0,registeredSites:1,smallCells:2,wifi:3,lte:4,nr:5,independentLte:6,independentNr:7,outliers:8,documentedPlans:9};
    const projected = filtered.flatMap(record => {
      if (record.lat === null || record.lon === null) return [];
      const position = displayPoint(record.lat,record.lon);
      const grid = gridBounds.get(record.key);
      /** @type {PlotBounds|null} */ let bounds = null;
      if (grid) {
        const northwest = displayPoint(grid.north,grid.west);
        const southeast = displayPoint(grid.south,grid.east);
        bounds = {left:toX(northwest.east),top:toY(northwest.north),right:toX(southeast.east),bottom:toY(southeast.north)};
      }
      return [{record,x:toX(position.east),y:toY(position.north),bounds}];
    });
    plotPoints = projected.filter(point => point.bounds ? point.bounds.right >= 0 && point.bounds.left <= plotWidth && point.bounds.bottom >= 0 && point.bounds.top <= plotHeight : point.x >= 0 && point.x <= plotWidth && point.y >= 0 && point.y <= plotHeight).sort((a,b) => order[a.record.layer] - order[b.record.layer]);
    plotClusters = viewport.span > 150000 ? clusteredPoints(plotPoints) : [];
    canvas.dataset.clusterCount = String(plotClusters.length);
    for (const point of plotClusters.length ? [] : plotPoints) {
      const layer = point.record.layer;
      const isTarget = dataset.target.recordKeys.includes(point.record.key);
      const size = isTarget ? 6.5 : layer === 'coverage' ? 2.1 : layer === 'outliers' ? 4 : 3.3;
      context.globalAlpha = layer === 'coverage' ? .48 : layer === 'registeredSites' || layer === 'smallCells' ? .65 : .82;
      const color = profile === 'city' ? cityPointColor(point.record,appliedFilters,colors) : pointColor(layer,colors);
      context.fillStyle = color;
      context.strokeStyle = color;
      context.lineWidth = isTarget ? 2.4 : 1.8;
      if (point.bounds) {
        context.globalAlpha = .08;
        context.fillRect(point.bounds.left,point.bounds.top,point.bounds.right - point.bounds.left,point.bounds.bottom - point.bounds.top);
        context.globalAlpha = .4; context.lineWidth = .7;
        context.strokeRect(point.bounds.left,point.bounds.top,point.bounds.right - point.bounds.left,point.bounds.bottom - point.bounds.top);
        context.globalAlpha = .7; context.fillRect(point.x - 1,point.y - 1,2,2);
      } else {
        pointShape(context,layer,point.x,point.y,size);
        if (layer === 'independentNr' || layer === 'independentLte') context.stroke(); else context.fill();
      }
      if (isTarget && viewport.span < 1800) {
        context.globalAlpha = 1;
        context.fillStyle = colors.text;
        context.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
        const label = layer === 'independentNr' ? 'OpenCellID mirror estimate' : 'Apple NR estimate';
        const textWidth = context.measureText(label).width;
        const labelX = Math.max(8,Math.min(plotWidth - textWidth - 8,point.x + 12));
        context.fillText(label,labelX,point.y + (layer === 'independentNr' ? 12 : -25));
      }
    }
    context.globalAlpha = 1;
    for (const cluster of plotClusters) {
      context.fillStyle = colors.background; context.strokeStyle = colors.nr; context.lineWidth = 2;
      context.beginPath(); context.arc(cluster.x,cluster.y,cluster.radius,0,Math.PI * 2); context.fill(); context.stroke();
      context.fillStyle = colors.text; context.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace'; context.textAlign = 'center'; context.textBaseline = 'middle';
      context.fillText(cluster.records.length.toLocaleString('en-US'),cluster.x,cluster.y);
    }
    context.textAlign = 'left'; context.textBaseline = 'top';
    if (selected && plotClusters.length === 0) {
      const selectedKey = selected.key;
      const point = plotPoints.find(item => item.record.key === selectedKey);
      if (point) {
        const latitude = selected.lat;
        if (latitude === null) throw new Error('A plotted record has no source latitude. Restore the validated public dataset.');
        const horizontalAccuracy = sourceHorizontalAccuracy(selected);
        const providerRange = providerCoverageRange(selected);
        if (horizontalAccuracy !== null && horizontalAccuracy > 0) {
          context.strokeStyle = colors.text; context.lineWidth = 1.4; context.setLineDash([6,4]);
          context.beginPath(); context.arc(point.x,point.y,horizontalAccuracy * scale * (display === 'map' ? Math.cos(dataset.studyArea.lat * Math.PI / 180) / Math.cos(latitude * Math.PI / 180) : 1),0,Math.PI * 2); context.stroke();
        }
        if (providerRange !== null && providerRange > 0) {
          context.strokeStyle = colors.coverage; context.lineWidth = 1.8; context.setLineDash([2,5]);
          context.beginPath(); context.arc(point.x,point.y,providerRange * scale * (display === 'map' ? Math.cos(dataset.studyArea.lat * Math.PI / 180) / Math.cos(latitude * Math.PI / 180) : 1),0,Math.PI * 2); context.stroke();
        }
        context.setLineDash([]); context.strokeStyle = colors.text; context.lineWidth = 2;
        context.beginPath(); context.arc(point.x,point.y,10,0,Math.PI * 2); context.stroke();
        if (point.bounds) { context.lineWidth = 2; context.strokeRect(point.bounds.left,point.bounds.top,point.bounds.right - point.bounds.left,point.bounds.bottom - point.bounds.top); }
      }
    }
    const groundScale = display === 'map' ? Math.cos(center.lat * Math.PI / 180) / Math.cos(dataset.studyArea.lat * Math.PI / 180) : 1;
    const scaleMetres = gridStep(viewport.span * groundScale / 2);
    const scalePixels = scaleMetres / groundScale * scale;
    context.fillStyle = colors.background;
    context.fillRect(12,plotHeight - 78,Math.max(110,scalePixels + 16),46);
    context.strokeStyle = colors.text;
    context.lineWidth = 2;
    context.beginPath(); context.moveTo(20,plotHeight - 45); context.lineTo(20 + scalePixels,plotHeight - 45); context.stroke();
    context.fillStyle = colors.text;
    context.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    context.fillText(distanceLabel(scaleMetres),20,plotHeight - 62);
    const unplotted = filtered.filter(record => record.lat === null).length;
    element('plot-caption').textContent = `${plotPoints.length.toLocaleString('en-US')} points in view / ${projected.length.toLocaleString('en-US')} matching coordinates${unplotted ? ` · ${unplotted} unplotted documentary record` : ''}. ${plotClusters.length ? `${plotClusters.length} numbered groups; select a group to zoom. ` : ''}Source coordinates are preserved in the record details.`;
    canvas.setAttribute('aria-label',`${display === 'map' ? 'Geographic evidence map' : 'Source coordinate grid'}: ${plotPoints.length} points in view, ${filtered.length} matching public test records. ${unplotted} unplotted documentary records. All records are available in the keyboard-accessible list. Plus and minus zoom; arrow keys pan.`);
  }

  /** @returns {void} */
  function showRecords() {
    const start = page * pageSize;
    const rows = filtered.slice(start,start + pageSize);
    const list = element('record-list');
    list.replaceChildren();
    if (rows.length === 0) {
      const empty = make('div','empty-results','');
      empty.append(make('p','',`No records match in ${VIEWS[appliedFilters.view].label}. The search stays within the chosen view; other evidence is retained in separate views.`));
      if (appliedFilters.terms.some(term => term.kind === 'pci' || term.kind === 'grid')) {
        empty.append(make('p','','PCI and grid searches usually belong in Coverage. PCI values are only matched where the source supplies them, with the same network, radio and channel. Full identity plus PCI can correctly return no records because no assignment is established.'));
        if (appliedFilters.view !== 'coverage') empty.append(actionButton('Search Coverage →','quiet-button',() => switchView('coverage'),'search-coverage'));
        if (appliedFilters.view !== 'diagnostics') empty.append(actionButton('Search Diagnostics →','quiet-button',() => switchView('diagnostics'),'search-diagnostics'));
      } else empty.append(make('p','','Try a different identity or view, or reset to the initial view to clear the search and all narrowing. No matches do not establish absence of infrastructure.'));
      list.append(empty);
    }
    const fragment = document.createDocumentFragment();
    for (const record of rows) {
      const button = actionButton('', 'record-button', () => openRecord(record), 'record-button');
      button.dataset.recordKey = record.key;
      button.setAttribute('aria-pressed',String(selected !== null && selected.key === record.key));
      const top = make('span','record-topline','');
      const kind = make('span','record-kind',''); kind.append(swatch(record.layer),make('span','',LAYER_LABELS[record.layer]));
      const network = record.carrier && !record.carrier.includes(',') ? record.carrier : record.postings.length ? 'Mixed / qualified' : 'No cell ID';
      top.append(kind,make('span','record-network',network));
      button.append(top,make('span','record-id',identityLabel(record)),make('span','record-description',carrierLabel(record,dataset)));
      if (record.pci !== null) button.append(make('span','record-description',record.layer === 'outliers' ? `Raw PCI ${record.pci} · outside conventional radio range` : `PCI ${record.pci} supplied by this record`));
      fragment.append(button);
    }
    list.append(fragment);
    const viewCount = dataset.records.filter(record => layerInView(record.layer,appliedFilters.view)).length;
    element('result-count').textContent = `${filtered.length.toLocaleString('en-US')} / ${viewCount.toLocaleString('en-US')} in ${VIEWS[appliedFilters.view].label} · ${dataset.records.length.toLocaleString('en-US')} total retained`;
    const pages = Math.max(1,Math.ceil(filtered.length / pageSize));
    element('page-label').textContent = `${page + 1} / ${pages}`;
    control('previous-page').disabled = page === 0;
    control('next-page').disabled = page + 1 >= pages;
    control('download-results').disabled = filtered.length === 0;
    const hasPci = appliedFilters.terms.some(term => term.kind === 'pci');
    element('result-scope').textContent = hasPci ? 'PCI matches are raw source values or qualified coverage context, not inferred PCI-to-full-cell assignments.' : 'Only the chosen view and filters are displayed and downloaded. All source records remain retained; Advanced narrows source or type.';
    const legend = element('plot-legend'); legend.replaceChildren();
    for (const layer of LAYERS.filter(layer => filtered.some(record => record.layer === layer && record.lat !== null))) { const entry = make('span','legend-item',''); entry.append(swatch(layer),make('span','',layer === 'coverage' ? 'Coverage-grid bounds + center' : LAYER_LABELS[layer])); legend.append(entry); }
    if (profile === 'city' && filtered.some(record => ['lte','nr','independentLte','independentNr','coverage'].includes(record.layer))) {
      for (const [name,className] of [['T-Mobile · 310/260','tmobile'],['AT&T · 310/410','att'],['Verizon · 311/480','verizon'],['Other / multi-network grid','other']]) { const entry = make('span','legend-item',''); const marker = make('span',`legend-swatch network-${className}`,''); marker.setAttribute('aria-hidden','true'); entry.append(marker,make('span','',name)); legend.append(entry); }
    }
    const selectedAccuracy = selected ? sourceHorizontalAccuracy(selected) : null;
    const selectedRange = selected ? providerCoverageRange(selected) : null;
    const hasGrids = filtered.some(record => record.layer === 'coverage');
    const geometryHelp = hasGrids ? 'Rectangles trace retained coverage-grid bounds, with small center marks. Grid bounds describe spatial indexing. Some study-area portions fall outside the acquired parent tile. Symbols mark returned coordinate estimates; select an estimate to inspect its source geometry.' : appliedFilters.view === 'documentation' ? 'Documentary records retain their source coordinate systems and remain unplotted. Inspect a record for the complete source fields.' : 'Symbols show the coordinate role in the legend. Select a record to inspect its source fields and any supplied horizontal-accuracy or provider-range outline.';
    element('geometry-caption').textContent = selectedAccuracy !== null ? `Selected estimate: dashed outline shows the source horizontal accuracy of ${distanceLabel(selectedAccuracy)} in the approximate display projection. The source does not supply a confidence probability for this outline.` : selectedRange !== null ? `Selected provider estimate: dotted purple outline shows the source coverage range of ${distanceLabel(selectedRange)}. Range is provider coverage metadata, separate from horizontal accuracy.` : geometryHelp;
    const source = dataset.sources.find(item => item.id === appliedFilters.source);
    const selectedLayer = LAYERS.find(layer => layer === appliedFilters.layer);
    const narrowing = [selectedLayer ? LAYER_LABELS[selectedLayer] : '',source ? source.title : ''].filter(Boolean);
    element('filter-state').hidden = narrowing.length === 0;
    element('filter-state').textContent = narrowing.length ? `Advanced filters active: ${narrowing.join(' · ')}. These also apply while Advanced is closed.` : 'Advanced filters: none. Source and record type can be narrowed when needed.';
  }

  /** @param {EvidenceRecord} record @returns {void} */
  function chooseRecord(record) {
    selected = record;
    showRecords();
    showDetail(record);
    schedulePlot();
  }

  /** @param {EvidenceRecord} record @returns {void} */
  function openRecord(record) {
    chooseRecord(record);
    element('record-detail').focus();
  }

  /** @param {EvidenceRecord} record @returns {void} */
  function showDetail(record) {
    const detail = element('record-detail');
    detail.replaceChildren();
    detail.dataset.recordKey = record.key;
    const codes = [...new Set([...(record.carrier ? record.carrier.split(', ') : []),...record.postings.map(posting => posting.carrier)])];
    const names = dataset.carriers.filter(carrier => codes.includes(carrier.code));
    const networks = codes.map(code => {
      const carrier = dataset.carriers.find(item => item.code === code);
      return `${carrier ? carrier.name : 'Network name unresolved'} · ${code}${carrier?.status === 'historical' ? ' (dated assignment)' : ''}`;
    });
    const heading = make('div','detail-heading','');
    const title = make('div','','');
    title.append(make('div','eyebrow',LAYER_LABELS[record.layer]));
    const h3 = make('h3','',identityLabel(record)); h3.id = 'record-detail-title'; h3.dataset.testid = 'record-detail-title';
    const networkSummary = make('p','',networks.length ? networks.join('; ') : 'No cell network identity supplied'); networkSummary.dataset.testid = 'record-detail-networks';
    title.append(h3,networkSummary);
    if (names.length) { const link = make('a','','Carrier assignment evidence ↓'); link.href = '#record-carrier-evidence'; link.dataset.testid = 'record-carrier-evidence-link'; title.append(link); }
    heading.append(title,actionButton('Download this record ↓','secondary-button',() => downloadJson(`atlas-public-record-${record.id.replace(/[^a-z0-9_-]/gi,'-')}.json`,{record,sources:dataset.sources.filter(source => record.sourceIds.includes(source.id)),coverageSchema:record.layer === 'coverage' ? dataset.coverageSchema : null}),'download-record'));
    detail.append(heading);
    const notice = make('div','role-notice',''); notice.append(make('p','',roleExplanation(record))); detail.append(notice);
    const fields = make('dl','detail-grid','');
    const pciLabel = record.pci === null ? record.nci !== null || record.eci !== null ? 'Not supplied / unassigned' : 'No cell assignment' : record.layer === 'outliers' ? `${record.pci} · raw outlier` : record.pci;
    fields.append(detailValue('Carrier / network labels',networks.length ? networks.join('; ') : 'No cell network identity supplied','description-value'),detailValue('Network codes (record + postings)',codes.join(', ') || 'Not supplied',''),detailValue('Latitude / longitude',coordinates(record),''),detailValue('Full NR NCI',record.nci || 'Not supplied',''),detailValue('Full LTE ECI',record.eci || (record.raw.sentinel === true ? 'Unknown-cell sentinel; no valid ECI' : 'Not supplied'),''),detailValue('TAC',record.tac || 'Not supplied',''),detailValue('Radio / channel',`${record.radio ? record.radio.toUpperCase() : record.postings.length ? 'See qualified postings' : 'Not supplied'}${record.channel !== null ? ` / ${record.channel}` : ''}`,''),detailValue('Assigned / raw PCI',pciLabel,''),detailValue('Observation time',record.observationTime || 'Unknown / not supplied',''),detailValue('Source horizontal accuracy',record.raw.hAccMetres === null || record.raw.hAccMetres === undefined ? 'Not supplied' : `${sourceValue(record.raw.hAccMetres)} m (source field)`,''),detailValue('Provider coverage range',record.raw.providerRangeMetres === null || record.raw.providerRangeMetres === undefined ? 'Not supplied' : `${sourceValue(record.raw.providerRangeMetres)} m · not horizontal accuracy`,''),detailValue('Physical-site link','Not independently verified','description-value'),detailValue('Source record key',record.key,''));
    detail.append(fields);
    const interpretation = make('div','detail-section','');
    interpretation.append(make('h4','','What this coordinate means'),make('p','',record.coordinateRole));
    if (record.raw.sentinel === true) interpretation.append(make('p','','The source retains raw cell ID 4294967295 (0xFFFFFFFF), an unknown-cell sentinel outside the LTE 28-bit ECI domain. It is not displayed as a valid full ECI. The original raw value remains available below.'));
    if (record.raw.firstSeen || record.raw.lastSeen) interpretation.append(make('p','',`Provider database metadata: first seen ${sourceValue(record.raw.firstSeen)}; last seen ${sourceValue(record.raw.lastSeen)}. These describe the provider’s record, not an observation by this Mac or a person’s visit.`));
    if (record.contextPcis.length) interpretation.append(make('p','',`Context PCI union (${record.contextPcis.length} values): ${record.contextPcis.join(', ')}. Use the qualified postings below to retain network, radio, and channel associations.`));
    detail.append(interpretation);
    if (record.postings.length) {
      const section = make('div','detail-section','');
      section.append(make('h4','','Qualified coverage postings'),make('p','','Each row keeps one source association together. PCI values in different rows must not be joined across carriers, radios, or channels. A matching posting still has no full LTE ECI or NR NCI assignment.'));
      const scroll = make('div','table-scroll',''); const table = make('table','',''); table.dataset.testid = 'postings-table';
      const thead = make('thead','',''); const header = make('tr','',''); for (const label of ['Radio','Network / carrier','Channel','Context PCIs']) { const cell = make('th','',label); cell.scope = 'col'; header.append(cell); } thead.append(header);
      const tbody = make('tbody','','');
      for (const posting of record.postings) {
        const row = make('tr','','');
        const carrier = dataset.carriers.find(item => item.code === posting.carrier);
        const outlier = posting.pcis.some(pci => BigInt(pci) > (posting.radio === 'lte' ? 503n : 1007n));
        for (const value of [posting.radio.toUpperCase(),`${posting.carrier} · ${carrier ? carrier.name : 'Assignment unresolved'}`,posting.channel || 'Not supplied',posting.pcis.join(', ') + (outlier ? ' · includes raw outlier' : '')]) row.append(make('td','',value));
        tbody.append(row);
      }
      table.append(thead,tbody); scroll.append(table); section.append(scroll); detail.append(section);
    }
    if (names.length) {
      const section = make('div','detail-section',''); section.id = 'record-carrier-evidence'; section.dataset.testid = 'record-carrier-evidence';
      section.append(make('h4','','Carrier labels and their evidence'),make('p','','Carrier names describe network-code assignments. Dated assignments remain dated; shared or unresolved codes are not assigned to a nearby carrier. These labels do not establish antenna ownership or a subscriber’s retail plan.'));
      const cards = make('div','source-list','');
      for (const carrier of names) {
        const card = make('div','source-reference','');
        card.append(make('strong','',`${carrier.name} · ${carrier.code}`),make('p','',`${carrier.status}${carrier.asOf ? ` · evidence date ${carrier.asOf}` : ' · date not supplied'}`));
        if (carrier.note) card.append(make('p','',carrier.note));
        for (const source of dataset.sources.filter(item => carrier.sourceIds.includes(item.id))) if (source.url) card.append(evidenceLink(source.title + ' ↗',source.url));
        cards.append(card);
      }
      section.append(cards); detail.append(section);
    }
    const sources = make('div','detail-section',''); sources.append(make('h4','','Source evidence and use limits'));
    const cards = make('div','source-list','');
    for (const source of dataset.sources.filter(item => record.sourceIds.includes(item.id))) cards.append(sourceCard(source));
    sources.append(cards); detail.append(sources);
    const raw = make('details','raw-details',''); raw.dataset.testid = 'raw-record'; raw.open = true;
    const code = make('pre','',JSON.stringify(record.raw,null,2)); code.dataset.testid = 'raw-record-json';
    raw.append(make('summary','','Complete selected source fields'),make('p','','Source values selected for this review are preserved below, including unrounded coordinates and unresolved technical fields. Personal/access fields excluded from this derivative are described in the case study.'),code);
    detail.append(raw);
    if (record.layer === 'coverage') {
      const schema = make('details','raw-details',''); schema.dataset.testid = 'coverage-schema';
      schema.append(make('summary','','Show native coverage wire schema'),make('p','','The raw coverageDetail.wire tree uses this schema. A native message name such as CellTower does not make its grid coordinate a verified tower location. LTE tag 5 and NR tag 6 are PCI child messages; full ECI/NCI identities are not established by this schema.'));
      schema.addEventListener('toggle',() => { if (schema.open && !schema.querySelector('pre')) schema.append(make('pre','',JSON.stringify(dataset.coverageSchema,null,2))); });
      detail.append(schema);
    }
  }

  /** @returns {void} */
  function clearDetail() {
    const detail = element('record-detail');
    delete detail.dataset.recordKey;
    const empty = make('div','detail-empty','');
    const title = make('h3','','Choose a matching record to inspect it.'); title.id = 'record-detail-title';
    empty.append(make('div','eyebrow','Follow a point to its source'),title,make('p','','Full identities, coordinate meaning, qualified coverage postings, and source evidence appear here. Unknown observation times remain unknown.'));
    detail.replaceChildren(empty);
  }

  /** Rebuild compatible source/type options only within the selected view. @returns {void} */
  function refreshNarrowingOptions() {
    const view = viewAt(viewSelect.value);
    const layer = layerSelect.value;
    const source = sourceSelect.value;
    const records = dataset.records.filter(record => layerInView(record.layer,view));
    const layerOptions = [make('option','','All record types in this view')]; layerOptions[0].value = '';
    for (const candidate of LAYERS.filter(candidate => records.some(record => record.layer === candidate && (!source || record.sourceIds.includes(source))))) {
      const option = make('option','',`${LAYER_LABELS[candidate]} (${records.filter(record => record.layer === candidate).length.toLocaleString('en-US')})`); option.value = candidate; layerOptions.push(option);
    }
    layerSelect.replaceChildren(...layerOptions); layerSelect.value = layer;
    const sourceOptions = [make('option','','All sources in this view')]; sourceOptions[0].value = '';
    for (const candidate of dataset.sources.filter(candidate => records.some(record => record.sourceIds.includes(candidate.id) && (!layer || record.layer === layer)))) {
      const option = make('option','',candidate.title); option.value = candidate.id; sourceOptions.push(option);
    }
    sourceSelect.replaceChildren(...sourceOptions); sourceSelect.value = source;
  }

  /** Switch explicitly without widening a query or carrying hidden advanced restrictions. @param {View} view @returns {void} */
  function switchView(view) {
    viewSelect.value = view;
    layerSelect.value = ''; sourceSelect.value = '';
    const networkFilters = VIEWS[view].networkFilters;
    const clearedNetwork = !networkFilters && Boolean(carrierSelect.value || radioSelect.value);
    if (!networkFilters) { carrierSelect.value = ''; radioSelect.value = ''; }
    carrierSelect.disabled = !networkFilters; radioSelect.disabled = !networkFilters;
    radioSelect.options[0].textContent = view === 'all' ? 'All radios and non-radio records' : networkFilters ? 'LTE + NR' : 'Not applicable';
    element('view-description').textContent = `${profile === 'city' ? VIEWS[view].shortDescription : VIEWS[view].description}${clearedNetwork ? ' Carrier and radio narrowing were cleared for this view.' : ''}`;
    refreshNarrowingOptions();
    applyFilters();
  }

  /** @returns {boolean} */
  function applyFilters() {
    try {
      const terms = parseSearch(query.value);
      const radio = radioSelect.value;
      if (radio !== '' && radio !== 'lte' && radio !== 'nr' && radio !== 'none') throw new Error('The selected radio filter is invalid. Choose LTE, NR, or administrative records.');
      const view = viewAt(viewSelect.value);
      appliedFilters = {terms,carrier:carrierSelect.value,radio,layer:layerSelect.value,source:sourceSelect.value,view};
      appliedQuery = query.value;
      filtered = filterRecords(dataset,appliedFilters);
      page = 0;
      const selectedKey = selected === null ? null : selected.key;
      selected = filtered.find(record => record.key === selectedKey) || null;
      if (selected === null) clearDetail();
      element('search-error').hidden = true;
      query.removeAttribute('aria-invalid');
      showRecords();
      schedulePlot();
      return true;
    } catch (error) {
      element('search-error').textContent = `${error instanceof Error ? error.message : 'The search could not be parsed. Use a supported exact identity prefix.'} The previous valid ${VIEWS[appliedFilters.view].label} results remain displayed.`;
      element('search-error').hidden = false;
      query.setAttribute('aria-invalid','true');
      return false;
    }
  }

  /** @returns {void} */
  function resetFilters() {
    query.value = ''; carrierSelect.value = ''; radioSelect.value = ''; selected = null;
    switchView(initialView);
    viewport = {east:0,north:0,span:11000}; mapView = display === 'grid' ? 'source-grid' : 'la'; schedulePlot();
  }

  /** @param {number} factor @returns {void} */
  function zoom(factor) { viewport = {...viewport,span:Math.max(100,Math.min(60000000,viewport.span * factor))}; mapView = 'custom'; schedulePlot(); }

  /** @returns {void} */
  function fitResults() {
    const fitted = fittedViewport(filtered,displayPoint);
    if (fitted) { viewport = fitted; mapView = 'results'; }
    schedulePlot();
  }

  /** @param {string} gridId @returns {void} */
  function focusGrid(gridId) {
    resetFilters(); query.value = `grid:${gridId}`; switchView('coverage'); fitResults();
    if (filtered.length === 1) openRecord(filtered[0]);
    if (filtered.length !== 1) element('explorer').scrollIntoView({block:'start'});
  }

  /** @returns {void} */
  function focusTarget() {
    resetFilters(); query.value = `nci:${dataset.target.nci}`; carrierSelect.value = dataset.target.carrier; radioSelect.value = 'nr'; switchView('cellular'); fitResults();
    const target = filtered.find(record => record.layer === 'nr');
    if (target) chooseRecord(target);
    element('explorer').scrollIntoView({block:'start'});
    query.focus({preventScroll:true});
  }

  /** @returns {void} */
  function showTarget() {
    const panel = element('target-summary'); panel.replaceChildren();
    const targets = dataset.target.recordKeys.map(key => dataset.records.find(record => record.key === key));
    for (const record of targets) {
      if (!record) throw new Error('A validated target source record is unavailable. Restore the public review dataset.');
      const card = make('div','target-source',''); card.dataset.testid = 'target-source'; card.dataset.recordKey = record.key;
      const source = dataset.sources.find(item => record.sourceIds.includes(item.id));
      card.append(make('h3','',record.layer === 'independentNr' ? 'OpenCellID mirror estimate' : 'Apple NR estimate'),make('p','coordinate',coordinates(record)),make('p','',record.raw.hAccMetres === null || record.raw.hAccMetres === undefined ? 'Horizontal accuracy not supplied.' : `Source horizontal accuracy: ${sourceValue(record.raw.hAccMetres)} m.`));
      if (record.raw.providerRangeMetres !== null && record.raw.providerRangeMetres !== undefined) card.append(make('p','',`Provider coverage range: ${sourceValue(record.raw.providerRangeMetres)} m; not horizontal accuracy.`));
      card.append(make('p','','Full NCI 7587668269 · TAC 3960320'),make('p','','PCI: not supplied · Site: not independently verified'));
      if (source && source.url) card.append(evidenceLink(source.title + ' ↗',source.url));
      panel.append(card);
    }
    const [first,second] = targets;
    const comparison = make('div','target-distance','');
    comparison.append(make('span','','Estimate separation'));
    if (first && second && first.lat !== null && first.lon !== null && second.lat !== null && second.lon !== null) comparison.append(make('strong','',`${distanceMetres(first.lat,first.lon,second.lat,second.lon).toFixed(2)} m`));
    comparison.append(make('p','','Calculated between the two returned coordinates; not an accuracy estimate or a surveyed site.'),actionButton('Compare on the plot →','quiet-button',focusTarget,'compare-target'));
    panel.append(comparison);
    const contextPanel = make('div','target-contexts','');
    for (const item of dataset.target.contexts) {
      const card = make('div','target-context','');
      card.append(make('strong','',`Unassigned grid context ${item.gridId}`),make('span','mono',`NR PCI values ${item.pcis.join(', ')}`),actionButton('Inspect this grid →','quiet-button',() => focusGrid(item.gridId),'inspect-target-grid'));
      contextPanel.append(card);
    }
    panel.after(contextPanel);
  }

  const networks = dataset.carriers.filter(carrier => dataset.records.some(record => record.carrier === carrier.code || record.postings.some(posting => posting.carrier === carrier.code)));
  for (const carrier of networks) { const option = make('option','',`${carrier.name} · ${carrier.code}${carrier.status === 'historical' ? ' (dated evidence)' : carrier.status === 'unresolved' ? ' (unresolved)' : ''}`); option.value = carrier.code; carrierSelect.append(option); }
  const legend = element('plot-legend');
  const attribution = make('p','plot-attribution','');
  attribution.append('Cell data from ',evidenceLink('OpenCellID','https://opencellid.org/'),' via ',evidenceLink('mcc-mnc.org mirror','https://mcc-mnc.org/cell-id-lookup'),', ',evidenceLink('CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/'),'. Changes: public-area selection, labels normalized, source-role comparison; source coordinates are not rounded. This research preview retains unresolved source-specific reuse questions; no vendor license grant or endorsement is asserted. ',evidenceLink('Read source and data notices','../DATA-NOTICES.md'),'.');
  legend.after(attribution);
  const checked = new Date(dataset.checkedAt).toISOString();
  element('dataset-meta').textContent = `${dataset.records.length.toLocaleString('en-US')} real records · 0 synthetic points\nReview dataset ${checked.slice(0,10)} · observation times unknown`;
  element('dataset-meta').classList.add('preserve-lines');
  showTarget();
  element('filters').addEventListener('submit',event => { event.preventDefault(); applyFilters(); });
  for (const dropdown of [carrierSelect,radioSelect]) dropdown.addEventListener('change',() => { applyFilters(); });
  viewSelect.addEventListener('change',() => switchView(viewAt(viewSelect.value)));
  layerSelect.addEventListener('change',() => {
    if (!dataset.records.some(record => layerInView(record.layer,viewAt(viewSelect.value)) && (!layerSelect.value || record.layer === layerSelect.value) && (!sourceSelect.value || record.sourceIds.includes(sourceSelect.value)))) sourceSelect.value = '';
    refreshNarrowingOptions(); applyFilters();
  });
  sourceSelect.addEventListener('change',() => {
    if (!dataset.records.some(record => layerInView(record.layer,viewAt(viewSelect.value)) && (!layerSelect.value || record.layer === layerSelect.value) && (!sourceSelect.value || record.sourceIds.includes(sourceSelect.value)))) layerSelect.value = '';
    refreshNarrowingOptions(); applyFilters();
  });
  control('reset-filters').addEventListener('click',resetFilters);
  control('focus-target').disabled = false;
  control('focus-target').addEventListener('click',focusTarget);
  control('fit-results').addEventListener('click',fitResults);
  control('study-area').addEventListener('click',() => { display = 'map'; displaySelect.value = display; viewport = {east:0,north:0,span:11000}; mapView = 'la'; schedulePlot(); });
  /** @type {{id:string,name:string,bounds:CoverageBounds}[]} */
  const mapExtents = [
    {id:'map-us',name:'us',bounds:{south:23,north:51,west:-128,east:-65}},
    {id:'map-alaska',name:'alaska',bounds:{south:50,north:73,west:-179,east:-129}},
    {id:'map-hawaii',name:'hawaii',bounds:{south:18,north:23,west:-161,east:-154}},
    {id:'map-world',name:'world',bounds:{south:-70,north:80,west:-180,east:180}}
  ];
  for (const extent of mapExtents) control(extent.id).addEventListener('click',() => { display = 'map'; displaySelect.value = display; viewport = geographicViewport(dataset,extent.bounds); mapView = extent.name; schedulePlot(); });
  displaySelect.addEventListener('change',() => { display = mapDisplayFromQuery(`display=${encodeURIComponent(displaySelect.value)}`); viewport = {east:0,north:0,span:11000}; mapView = display === 'grid' ? 'source-grid' : 'la'; schedulePlot(); });
  control('zoom-in').addEventListener('click',() => zoom(.65));
  control('zoom-out').addEventListener('click',() => zoom(1 / .65));
  control('theme-toggle').addEventListener('click',schedulePlot);
  control('previous-page').addEventListener('click',() => { if (page > 0) { page -= 1; showRecords(); element('record-list').scrollTop = 0; } });
  control('next-page').addEventListener('click',() => { if ((page + 1) * pageSize < filtered.length) { page += 1; showRecords(); element('record-list').scrollTop = 0; } });
  control('download-results').addEventListener('click',() => downloadJson('atlas-public-filtered-records.json',{version:1,checkedAt:dataset.checkedAt,studyArea:dataset.studyArea,scope:dataset.scope,profile,display,search:{view:appliedFilters.view,query:appliedQuery,carrier:appliedFilters.carrier,radio:appliedFilters.radio,layer:appliedFilters.layer,source:appliedFilters.source},records:filtered,sources:dataset.sources,carriers:dataset.carriers,coverageSchema:dataset.coverageSchema}));
  canvas.addEventListener('click',event => {
    if (dragged) { dragged = false; return; }
    const rect = canvas.getBoundingClientRect(); const x = event.clientX - rect.left; const y = event.clientY - rect.top;
    const cluster = plotClusters.find(item => Math.hypot(item.x - x,item.y - y) <= item.radius + 5);
    if (cluster) { const fitted = fittedViewport(cluster.records,displayPoint); if (fitted) { viewport = fitted; mapView = 'group'; schedulePlot(); } return; }
    /** @type {PlotPoint|null} */ let nearest = null;
    let nearestDistance = 12;
    for (let index = plotPoints.length - 1; index >= 0; index -= 1) { const point = plotPoints[index]; const distance = Math.hypot(point.x - x,point.y - y); if (distance <= nearestDistance) { nearest = point; nearestDistance = distance; } }
    if (!nearest) nearest = [...plotPoints].reverse().find(point => point.bounds !== null && x >= point.bounds.left && x <= point.bounds.right && y >= point.bounds.top && y <= point.bounds.bottom) || null;
    if (nearest) openRecord(nearest.record);
  });
  canvas.addEventListener('pointerdown',event => {
    if (event.button !== 0) return;
    dragStart = {x:event.clientX,y:event.clientY,east:viewport.east,north:viewport.north}; dragged = false;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event => {
    if (!dragStart) return;
    const dx = event.clientX - dragStart.x; const dy = event.clientY - dragStart.y;
    if (Math.hypot(dx,dy) > 4) dragged = true;
    if (dragged) { viewport = {...viewport,east:dragStart.east - dx / plotScale,north:dragStart.north + dy / plotScale}; mapView = 'custom'; schedulePlot(); }
  });
  canvas.addEventListener('pointerup',event => { dragStart = null; if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId); });
  canvas.addEventListener('pointercancel',() => { dragStart = null; dragged = false; });
  canvas.addEventListener('keydown',event => {
    const shift = viewport.span * .15;
    if (event.key === '+' || event.key === '=') zoom(.65);
    else if (event.key === '-' || event.key === '_') zoom(1 / .65);
    else if (event.key === 'ArrowLeft') { viewport = {...viewport,east:viewport.east - shift}; schedulePlot(); }
    else if (event.key === 'ArrowRight') { viewport = {...viewport,east:viewport.east + shift}; schedulePlot(); }
    else if (event.key === 'ArrowUp') { viewport = {...viewport,north:viewport.north + shift}; schedulePlot(); }
    else if (event.key === 'ArrowDown') { viewport = {...viewport,north:viewport.north - shift}; schedulePlot(); }
    else return;
    mapView = 'custom'; event.preventDefault();
  });
  new ResizeObserver(schedulePlot).observe(element('plot-shell'));
  element('explorer-content').hidden = false;
  element('load-status').hidden = true;
  switchView(initialView);
  schedulePlot();
}

/** Fetch a bounded local JSON file; callers validate the consumed schema. @param {string} path @param {number} limit @returns {Promise<JsonValue>} */
async function fetchLocalJson(path, limit) {
  const response = await fetch(path,{signal:AbortSignal.timeout(15000),cache:'no-store',credentials:'omit',redirect:'error'});
  if (!response.ok) throw new Error(`Local request ${path} failed with HTTP ${response.status}. Verify that the launcher serves the complete Atlas site.`);
  const length = Number(response.headers.get('content-length'));
  if (Number.isFinite(length) && length > limit) throw new Error(`Local file ${path} exceeds its ${limit} byte limit. Restore the reviewed site file.`);
  const text = await response.text();
  if (text.length > limit) throw new Error(`Local file ${path} exceeds its ${limit} byte limit. Restore the reviewed site file.`);
  try { return JSON.parse(text); } catch { throw new Error(`Local file ${path} is not valid JSON. Restore the reviewed site file.`); }
}

/** Load only local source records and geographic context; missing files are explicit failures. @returns {Promise<void>} */
async function loadDataset() {
  element('load-error').hidden = true;
  element('load-status').hidden = false;
  control('retry-load').disabled = true;
  try {
    const profile = mapProfileFromQuery(window.location.search);
    const display = mapDisplayFromQuery(window.location.search);
    if (profile === 'city') configureCityMap();
    const [sourceData,geographicData] = await Promise.all([fetchLocalJson('../data/preview-data.json',45000000),fetchLocalJson('../data/map-context.json',25000000)]);
    const dataset = validateDataset(sourceData);
    const mapContext = validateMapContext(geographicData);
    startExplorer(dataset,profile,mapContext,display);
  } catch (error) {
    element('load-status').hidden = true;
    element('explorer-content').hidden = true;
    element('load-error-detail').textContent = error instanceof Error ? error.message : 'Loading the local map failed. Verify the launcher and the complete review bundle.';
    element('load-error').hidden = false;
    element('dataset-meta').textContent = 'Local map data unavailable · restore the complete Atlas site';
  } finally { control('retry-load').disabled = false; }
}

control('theme-toggle').addEventListener('click',() => {
  const light = document.documentElement.dataset.theme !== 'light';
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  control('theme-toggle').textContent = light ? 'Dark theme' : 'Light theme';
  control('theme-toggle').setAttribute('aria-label',light ? 'Switch to dark theme' : 'Switch to light theme');
});
control('retry-load').addEventListener('click',() => { loadDataset(); });
loadDataset();
