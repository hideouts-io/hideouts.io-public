/** Public cartographic context; source evidence points remain separate. */

/** @typedef {import('./preview/preview-types.js').JsonValue} JsonValue */
/** @typedef {import('./preview/preview-types.js').JsonObject} JsonObject */
/** @typedef {{lon:number,lat:number}} Coordinate */
/** @typedef {{x:number,y:number}} Pixel */
/** @typedef {{name:string,code:string,label:Coordinate,polygons:Coordinate[][][]}} MapArea */
/** @typedef {{name:string,rank:number,coordinate:Coordinate}} MapPlace */
/** @typedef {{name:string,kind:string,coordinates:Coordinate[]}} MapStreet */
/** @typedef {{countries:MapArea[],states:MapArea[],places:MapPlace[],streets:MapStreet[]}} MapContext */
/** @typedef {{land:string,coast:string,border:string,countryLabel:string,stateBorder:string,stateLabel:string,placeLabel:string,labelHalo:string,street:string}} MapPalette */
/** @typedef {{countryLabels:number,stateLabels:number,placeLabels:number,streetLabels:number}} MapCounts */
/** @typedef {(lon:number,lat:number)=>Pixel} Projector */
/** @typedef {{left:number,right:number,top:number,bottom:number}} LabelBox */

/** @param {string} path @param {string} reason @returns {never} */
function invalid(path,reason) { throw new Error(`Invalid saved map context at ${path}: ${reason}. Restore the reviewed map-context.json file.`); }
/** @param {JsonValue|undefined} value @param {string} path @returns {JsonObject} */
function object(value,path) { if (value === null || typeof value !== 'object' || Array.isArray(value)) invalid(path,'expected an object'); return value; }
/** @param {JsonValue|undefined} value @param {string} path @param {number} maximum @returns {JsonValue[]} */
function array(value,path,maximum) { if (!Array.isArray(value) || value.length > maximum) invalid(path,`expected an array of at most ${maximum} entries`); return value; }
/** @param {JsonValue|undefined} value @param {string} path @param {number} maximum @returns {string} */
function text(value,path,maximum) { if (typeof value !== 'string' || !value.trim() || value.length > maximum) invalid(path,`expected nonempty text of at most ${maximum} characters`); return value; }
/** @param {JsonValue|undefined} value @param {string} path @param {number} low @param {number} high @returns {number} */
function number(value,path,low,high) { if (typeof value !== 'number' || !Number.isFinite(value) || value < low || value > high) invalid(path,`expected a finite number from ${low} to ${high}`); return value; }
/** @param {JsonValue|undefined} value @param {string} path @returns {Coordinate} */
function position(value,path) { const values = array(value,path,2); if (values.length !== 2) invalid(path,'expected exactly longitude and latitude'); return {lon:number(values[0],`${path}.longitude`,-180,180),lat:number(values[1],`${path}.latitude`,-90,90)}; }
/** @param {JsonValue|undefined} value @param {string} path @returns {Coordinate[]} */
function line(value,path) { const values = array(value,path,100000); if (values.length < 2) invalid(path,'expected at least two coordinates'); return values.map((item,index) => position(item,`${path}[${index}]`)); }
/** @param {JsonValue|undefined} value @param {string} path @returns {Coordinate[]} */
function ring(value,path) { const result = line(value,path); if (result.length < 4 || result[0].lon !== result[result.length - 1].lon || result[0].lat !== result[result.length - 1].lat) invalid(path,'polygon rings must contain at least four coordinates and close at their first coordinate'); return result; }
/** @param {JsonValue|undefined} value @param {string} path @returns {Coordinate[][]} */
function polygon(value,path) { const values = array(value,path,2000); if (!values.length) invalid(path,'a polygon must have an exterior ring'); return values.map((item,index) => ring(item,`${path}[${index}]`)); }
/** @param {JsonValue|undefined} value @param {string} path @param {number} maximum @returns {JsonObject[]} */
function features(value,path,maximum) { const collection = object(value,path); if (collection.type !== 'FeatureCollection') invalid(path,'expected a GeoJSON FeatureCollection'); return array(collection.features,`${path}.features`,maximum).map((item,index) => { const feature = object(item,`${path}[${index}]`); if (feature.type !== 'Feature') invalid(`${path}[${index}]`,'expected a GeoJSON Feature'); return feature; }); }
/** @param {JsonObject} feature @param {string} path @returns {MapArea} */
function area(feature,path) {
  const properties = object(feature.properties,`${path}.properties`); const geometry = object(feature.geometry,`${path}.geometry`);
  const polygons = geometry.type === 'Polygon' ? [polygon(geometry.coordinates,`${path}.coordinates`)] : geometry.type === 'MultiPolygon' ? array(geometry.coordinates,`${path}.coordinates`,2000).map((item,index) => polygon(item,`${path}.coordinates[${index}]`)) : invalid(`${path}.geometry.type`,'area geometry must be Polygon or MultiPolygon');
  if (!polygons.length) invalid(path,'an area must contain a polygon');
  return {name:text(properties.name,`${path}.name`,200),code:text(properties.code,`${path}.code`,40),label:{lon:number(properties.labelLon,`${path}.labelLon`,-180,180),lat:number(properties.labelLat,`${path}.labelLat`,-90,90)},polygons};
}
/** @param {JsonObject} feature @param {string} path @returns {MapPlace} */
function place(feature,path) { const properties = object(feature.properties,`${path}.properties`); const geometry = object(feature.geometry,`${path}.geometry`); if (geometry.type !== 'Point') invalid(`${path}.geometry.type`,'place geometry must be Point'); const rank = number(properties.rank,`${path}.rank`,0,20); if (!Number.isInteger(rank)) invalid(`${path}.rank`,'place rank must be an integer'); return {name:text(properties.name,`${path}.name`,200),rank,coordinate:position(geometry.coordinates,`${path}.coordinates`)}; }
/** @param {JsonObject} feature @param {string} path @returns {MapStreet} */
function street(feature,path) { const properties = object(feature.properties,`${path}.properties`); const geometry = object(feature.geometry,`${path}.geometry`); if (geometry.type !== 'LineString') invalid(`${path}.geometry.type`,'street geometry must be LineString'); if (typeof properties.name !== 'string' || properties.name.length > 200) invalid(`${path}.name`,'street names must be text of at most 200 characters; unnamed ways retain an empty name'); return {name:properties.name,kind:text(properties.kind,`${path}.kind`,80),coordinates:line(geometry.coordinates,`${path}.coordinates`)}; }

/** Validate only consumed fields, with a shared coordinate budget before materializing geometry. @param {JsonValue} value @returns {MapContext} */
export function validateMapContext(value) {
  const root = object(value,'root'); if (root.version !== 1) invalid('version','expected map context version 1');
  const countries = features(root.countries,'countries',500); const states = features(root.states,'states',1000); const places = features(root.places,'places',20000); const streets = features(root.streets,'streets',30000);
  if (!countries.length || !states.length || !places.length) invalid('root','country, state and place collections must each contain saved geography');
  let coordinates = 0;
  /** Count bounded GeoJSON coordinate nesting without copying coordinate arrays. @param {JsonValue|undefined} value @param {number} depth @returns {void} */
  function countCoordinates(value,depth) {
    if (depth > 4) invalid('geometry.coordinates','coordinate nesting exceeds GeoJSON polygon depth');
    const values = array(value,'geometry.coordinates',100000);
    if (values.length && typeof values[0] === 'number') { coordinates += 1; if (coordinates > 1000000) invalid('geometry.coordinates','the map exceeds one million coordinates'); return; }
    for (const item of values) countCoordinates(item,depth + 1);
  }
  for (const feature of [...countries,...states,...places,...streets]) countCoordinates(object(feature.geometry,'geometry').coordinates,0);
  return {countries:countries.map((feature,index) => area(feature,`countries[${index}]`)),states:states.map((feature,index) => area(feature,`states[${index}]`)),places:places.map((feature,index) => place(feature,`places[${index}]`)),streets:streets.map((feature,index) => street(feature,`streets[${index}]`))};
}

/** @param {Coordinate} coordinate @param {Projector} projector @returns {Pixel} */
function pixel(coordinate,projector) { const result = projector(coordinate.lon,coordinate.lat); if (!Number.isFinite(result.x) || !Number.isFinite(result.y)) throw new Error('The map projection returned a non-finite cartographic coordinate.'); return result; }
/** @param {Pixel[]} points @param {number} width @param {number} height @returns {boolean} */
function intersects(points,width,height) { let left = Infinity; let right = -Infinity; let top = Infinity; let bottom = -Infinity; for (const point of points) { left = Math.min(left,point.x); right = Math.max(right,point.x); top = Math.min(top,point.y); bottom = Math.max(bottom,point.y); } return right >= 0 && left <= width && bottom >= 0 && top <= height; }
/** Keep antimeridian segments separated instead of drawing across the world. @param {CanvasRenderingContext2D} context @param {Coordinate[]} coordinates @param {Projector} projector @returns {void} */
function trace(context,coordinates,projector) { let previous = null; for (const coordinate of coordinates) { const point = pixel(coordinate,projector); if (previous === null || Math.abs(coordinate.lon - previous.lon) > 180) context.moveTo(point.x,point.y); else context.lineTo(point.x,point.y); previous = coordinate; } }
/** @param {CanvasRenderingContext2D} context @param {MapArea[]} areas @param {Projector} projector @param {number} width @param {number} height @param {string} fill @param {string} stroke @returns {void} */
function drawAreas(context,areas,projector,width,height,fill,stroke) {
  context.strokeStyle = stroke; context.lineWidth = .7;
  for (const area of areas) {
    for (const polygon of area.polygons) {
      const exterior = polygon[0].map(coordinate => pixel(coordinate,projector)); if (!intersects(exterior,width,height)) continue;
      context.beginPath(); for (const ring of polygon) { trace(context,ring,projector); context.closePath(); }
      if (fill) { context.fillStyle = fill; context.fill('evenodd'); } context.stroke();
    }
  }
}
/** @param {CanvasRenderingContext2D} context @param {string} name @param {Pixel} anchor @param {number} width @param {number} height @param {string} color @param {string} halo @param {LabelBox[]} occupied @returns {LabelBox|null} */
function drawLabel(context,name,anchor,width,height,color,halo,occupied) {
  const half = context.measureText(name).width / 2; const box = {left:anchor.x - half - 4,right:anchor.x + half + 4,top:anchor.y - 7,bottom:anchor.y + 7};
  if (box.left < 2 || box.right > width - 2 || box.top < 2 || box.bottom > height - 2 || occupied.some(other => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top)) return null;
  context.lineWidth = 3; context.strokeStyle = halo; context.strokeText(name,anchor.x,anchor.y); context.fillStyle = color; context.fillText(name,anchor.x,anchor.y); return box;
}

/** Draw saved public geography beneath evidence points using the caller's real-coordinate projection. @param {CanvasRenderingContext2D} context @param {MapContext} map @param {Projector} projector @param {number} width @param {number} height @param {MapPalette} palette @param {number} degreesPerPixel @returns {MapCounts} */
export function drawMapContext(context,map,projector,width,height,palette,degreesPerPixel) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || !Number.isFinite(degreesPerPixel) || width <= 0 || height <= 0 || degreesPerPixel <= 0) throw new Error('Cartographic rendering requires positive, finite viewport dimensions and degrees per pixel.');
  const counts = {countryLabels:0,stateLabels:0,placeLabels:0,streetLabels:0};
  /** @type {LabelBox[]} */ const occupied = [];
  context.save();
  try {
  context.beginPath(); context.rect(0,0,width,height); context.clip(); context.globalAlpha = 1; context.setLineDash([]);
  drawAreas(context,map.countries,projector,width,height,palette.land,degreesPerPixel > .2 ? palette.coast : palette.border);
  if (degreesPerPixel <= .35) drawAreas(context,map.states,projector,width,height,'',palette.stateBorder);
  if (degreesPerPixel <= .001) {
    context.strokeStyle = palette.street; context.lineWidth = .85;
    for (const street of map.streets) { const points = street.coordinates.map(coordinate => pixel(coordinate,projector)); if (!intersects(points,width,height)) continue; context.beginPath(); trace(context,street.coordinates,projector); context.stroke(); }
  }
  context.textAlign = 'center'; context.textBaseline = 'middle'; context.font = '600 11px system-ui, sans-serif';
  if (degreesPerPixel >= .015) for (const area of map.countries) { const box = drawLabel(context,area.name,pixel(area.label,projector),width,height,palette.countryLabel,palette.labelHalo,occupied); if (box) { occupied.push(box); counts.countryLabels += 1; } }
  context.font = '10px system-ui, sans-serif';
  if (degreesPerPixel <= .35 && degreesPerPixel >= .002) for (const area of map.states) { const box = drawLabel(context,area.name,pixel(area.label,projector),width,height,palette.stateLabel,palette.labelHalo,occupied); if (box) { occupied.push(box); counts.stateLabels += 1; } }
  const maximumRank = degreesPerPixel > .7 ? 0 : degreesPerPixel > .25 ? 1 : degreesPerPixel > .05 ? 2 : degreesPerPixel > .01 ? 4 : degreesPerPixel > .002 ? 6 : 20;
  context.font = '11px system-ui, sans-serif';
  for (const place of [...map.places].sort((first,second) => first.rank - second.rank)) { if (place.rank > maximumRank) continue; const anchor = pixel(place.coordinate,projector); const box = drawLabel(context,place.name,{x:anchor.x,y:anchor.y - 8},width,height,palette.placeLabel,palette.labelHalo,occupied); if (box) { occupied.push(box); counts.placeLabels += 1; context.fillStyle = palette.placeLabel; context.beginPath(); context.arc(anchor.x,anchor.y,1.8,0,Math.PI * 2); context.fill(); } }
  if (degreesPerPixel <= .0005) {
    context.font = '10px system-ui, sans-serif';
    for (const street of map.streets) { if (!street.name) continue; const coordinate = street.coordinates[Math.floor(street.coordinates.length / 2)]; const box = drawLabel(context,street.name,pixel(coordinate,projector),width,height,palette.placeLabel,palette.labelHalo,occupied); if (box) { occupied.push(box); counts.streetLabels += 1; } }
  }
  return counts;
  } finally { context.restore(); }
}
