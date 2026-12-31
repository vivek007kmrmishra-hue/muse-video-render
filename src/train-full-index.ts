import React from 'react';
import {registerRoot, Composition} from 'remotion';
import {TrainFull} from './train-full';
const Root=()=>React.createElement(Composition,{id:'TrainFull',component:TrainFull,durationInFrames:1966,fps:30,width:540,height:960});
registerRoot(Root);
