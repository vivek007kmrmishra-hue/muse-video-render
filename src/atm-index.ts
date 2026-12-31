import React from 'react';
import {registerRoot,Composition} from 'remotion';
import {AtmFull} from './atm-full';
const Root=()=>React.createElement(Composition,{id:'AtmFull',component:AtmFull,durationInFrames:2144,fps:30,width:720,height:1280});
registerRoot(Root);
