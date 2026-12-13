import type {JsonValue} from './preview/preview-types.js';

export type Coordinate = [number, number];
export type Extent = [number, number, number, number];
export type LayerId = 'lte'|'nr'|'coverage'|'outliers'|'flyover'|'flyoverCatalog'|'wifi'|'smallCells'|'registeredSites'|'independentLte'|'independentNr'|'documentedPlans';
export interface CoverageBounds {south:number;north:number;west:number;east:number}
export interface StreetRecord {key:string;layer:LayerId;lat:number|null;lon:number|null;carrierCodes:string[];bounds:CoverageBounds|null;title:string;sourceLabel:string;networkLabels:string[];coordinateRole:string}
export interface StreetMapController {
  updateRecords(records:StreetRecord[]):void;
  selectRecord(key:string|null):void;
  fitRecords():void;
  focusArea(south:number,north:number,west:number,east:number,label:string):void;
  zoom(factor:number):void;
  resize():void;
  dispose():void;
}
export interface BasemapManifest {version:1;format:'mvt-directory';tileURL:string;bounds:CoverageBounds;minZoom:number;maxZoom:number;attribution:string;sourceDate:string}
export interface Geometry {getExtent():Extent;getType():string}
export interface PointGeometry extends Geometry {getCoordinates():Coordinate}
export interface PolygonGeometry extends Geometry {setCoordinates(coordinates:Coordinate[][]):void}
export interface RenderFeature {get(key:string):JsonValue|undefined;getGeometry():Geometry|undefined;getId():string|number|undefined}
export interface Feature extends RenderFeature {setProperties(properties:Record<string,JsonValue>):void;setId(id:string):void}
export interface Style {getZIndex():number|undefined}
export interface Fill {clone():Fill}
export interface Stroke {getWidth():number|undefined}
export interface ImageStyle {getOpacity():number}
export interface TextStyle {getText():string|string[]|undefined}
export type StyleFunction = (feature:RenderFeature,resolution:number)=>Style|Style[];
export interface Layer {changed():void}
export interface VectorSource {
  clear():void;
  addFeatures(features:Feature[]):void;
  getFeatures():Feature[];
  getFeaturesInExtent(extent:Extent):Feature[];
  getExtent():Extent;
}
export interface ClusterSource {getFeatures():Feature[]}
export interface Projection {getCode():string}
export interface VectorTile {
  setLoader(loader:(extent:Extent,resolution:number,projection:Projection)=>void):void;
  setFeatures(features:RenderFeature[]):void;
  onError():void;
}
export interface TileFormat {readFeatures(data:ArrayBuffer,options:{extent:Extent;featureProjection:Projection}):RenderFeature[]}
export interface VectorTileSource {refresh():void}
export interface MapView {
  fit(extent:Extent,options:{padding:number[];duration:number;maxZoom?:number}):void;
  getResolution():number|undefined;
  setResolution(resolution:number):void;
  getZoom():number|undefined;
  calculateExtent(size:Coordinate):Extent;
}
export interface ClickEvent {pixel:Coordinate;coordinate:Coordinate}
export interface MapOverlay {setPosition(position:Coordinate|undefined):void;panIntoView(options:{margin:number;animation:{duration:number}}):void}
export interface MapInstance {
  on(type:'singleclick',listener:(event:ClickEvent)=>void):void;
  on(type:'moveend',listener:()=>void):void;
  forEachFeatureAtPixel(pixel:Coordinate,callback:(feature:RenderFeature,layer:Layer|null)=>RenderFeature|undefined,options:{hitTolerance:number}):RenderFeature|undefined;
  getSize():Coordinate|undefined;
  addOverlay(overlay:MapOverlay):void;
  removeOverlay(overlay:MapOverlay):MapOverlay|undefined;
  updateSize():void;
  render():void;
  dispose():void;
}
export interface OpenLayers {
  VERSION:string;
  Map:new(options:{target:HTMLElement;layers:Layer[];view:MapView;controls:object;interactions:object})=>MapInstance;
  Overlay:new(options:{element:HTMLElement;positioning:'bottom-center';offset:Coordinate;stopEvent:boolean;insertFirst:boolean;autoPan:boolean})=>MapOverlay;
  View:new(options:{center:Coordinate;zoom:number;minZoom:number;maxZoom:number})=>MapView;
  Feature:new(options:{geometry:Geometry})=>Feature;
  geom:{Point:new(coordinate:Coordinate)=>PointGeometry;Polygon:new(coordinates:Coordinate[][])=>PolygonGeometry;MultiPolygon:new(coordinates:Coordinate[][][])=>Geometry};
  source:{
    Vector:new(options:{features:Feature[]})=>VectorSource;
    Cluster:new(options:{distance:number;minDistance:number;source:VectorSource;createCluster:(point:PointGeometry,features:Feature[])=>Feature})=>ClusterSource;
    VectorTile:new(options:{format:TileFormat;maxZoom:number;minZoom:number;tileSize:number;wrapX:boolean;tileUrlFunction:(coordinate:number[])=>string|undefined;tileLoadFunction:(tile:VectorTile,url:string)=>void})=>VectorTileSource;
  };
  layer:{
    Vector:new(options:{source:VectorSource|ClusterSource;style:StyleFunction;zIndex:number;declutter?:boolean})=>Layer;
    VectorTile:new(options:{source:VectorTileSource;style:StyleFunction;zIndex:number;declutter?:boolean;renderMode?:'vector'|'hybrid'})=>Layer;
  };
  style:{
    Style:new(options:{fill?:Fill;stroke?:Stroke;image?:ImageStyle;text?:TextStyle;zIndex?:number})=>Style;
    Fill:new(options:{color:string})=>Fill;
    Stroke:new(options:{color:string;width:number;lineDash?:number[]})=>Stroke;
    Circle:new(options:{radius:number;fill?:Fill;stroke?:Stroke})=>ImageStyle;
    RegularShape:new(options:{points:number;radius:number;angle?:number;fill?:Fill;stroke?:Stroke})=>ImageStyle;
    Text:new(options:{text:string;font:string;placement?:'line'|'point';overflow?:boolean;maxAngle?:number;repeat?:number;offsetY?:number;fill:Fill;stroke:Stroke;padding?:number[]})=>TextStyle;
  };
  format:{MVT:new(options:{layerName:string})=>TileFormat};
  proj:{fromLonLat(coordinate:Coordinate):Coordinate;transformExtent(extent:Extent,source:string,destination:string):Extent};
  control:{defaults:{defaults(options:{attribution:boolean;rotate:boolean;zoom:boolean}):object}};
  interaction:{defaults:{defaults(options:{altShiftDragRotate:boolean;pinchRotate:boolean;dragPan?:boolean;mouseWheelZoom?:boolean;doubleClickZoom?:boolean;pinchZoom?:boolean;keyboard?:boolean}):object}};
}
declare global {interface Window {ol?:OpenLayers}}
