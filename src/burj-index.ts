import React from 'react';
import {registerRoot,Composition} from 'remotion';
import {BurjVideo} from './burj';
const Root=()=>React.createElement(Composition,{id:'Burj',component:BurjVideo,durationInFrames:1810,fps:30,width:720,height:1280});
registerRoot(Root);
