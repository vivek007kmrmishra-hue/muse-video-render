import React from 'react';
import {registerRoot,Composition} from 'remotion';
import {CityStreetStill,CityHomeStill,CityAerialStill,VivekCharacterWhite,VivekCharacterWhite2,VivekCharacterOrange} from './city-stills';
const comps:[string,React.FC][]=[['CityStreetStill',CityStreetStill],['CityHomeStill',CityHomeStill],['CityAerialStill',CityAerialStill],['VivekCharacterWhite',VivekCharacterWhite],['VivekCharacterWhite2',VivekCharacterWhite2],['VivekCharacterOrange',VivekCharacterOrange]];
const Root=()=>React.createElement(React.Fragment,null,...comps.map(([id,component])=>React.createElement(Composition,{key:id,id,component,durationInFrames:1,fps:30,width:1080,height:1920})));
registerRoot(Root);
