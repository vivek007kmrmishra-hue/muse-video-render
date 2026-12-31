import React from 'react';
import {registerRoot,Composition} from 'remotion';
import {VivekHomeStill,VivekStreetStill,VivekCharacterStill,VivekHomeInteriorStill,VivekHotelStill,VivekVehicleStill} from './vivek-stills';
const comps:[string,React.FC][]=[['VivekHomeStill',VivekHomeStill],['VivekStreetStill',VivekStreetStill],['VivekCharacterStill',VivekCharacterStill],['VivekHomeInteriorStill',VivekHomeInteriorStill],['VivekHotelStill',VivekHotelStill],['VivekVehicleStill',VivekVehicleStill]];
const Root=()=>React.createElement(React.Fragment,null,...comps.map(([id,component])=>React.createElement(Composition,{key:id,id,component,durationInFrames:1,fps:30,width:1080,height:1920})));
registerRoot(Root);
