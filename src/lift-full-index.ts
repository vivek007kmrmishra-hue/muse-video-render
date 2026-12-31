import React from 'react';
import {registerRoot,Composition} from 'remotion';
import {LiftFull} from './lift-full';
const Root=()=>React.createElement(Composition,{id:'LiftFull',component:LiftFull,durationInFrames:1876,fps:30,width:540,height:960});
registerRoot(Root);
