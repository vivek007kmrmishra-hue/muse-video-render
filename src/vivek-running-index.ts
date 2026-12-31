import React from 'react';
import {registerRoot,Composition} from 'remotion';
import {VivekRunning} from './vivek-running';
const Root=()=>React.createElement(Composition,{id:'VivekRunning',component:VivekRunning,durationInFrames:150,fps:30,width:540,height:960});
registerRoot(Root);
