import React from 'react';
import {registerRoot,Composition} from 'remotion';
import {VivekHouseCandidates,VivekMaleCandidates} from './vivek-candidates';
const Root=()=>React.createElement(React.Fragment,null,
 React.createElement(Composition,{id:'VivekHouseCandidates',component:VivekHouseCandidates,durationInFrames:1,fps:30,width:1080,height:1920}),
 React.createElement(Composition,{id:'VivekMaleCandidates',component:VivekMaleCandidates,durationInFrames:1,fps:30,width:1080,height:1920}));
registerRoot(Root);
