import React from 'react';
import {registerRoot,Composition} from 'remotion';
import {Dam2} from './dam2';
const Root=()=>React.createElement(Composition,{id:'Dam2',component:Dam2,durationInFrames:1722,fps:30,width:720,height:1280});
registerRoot(Root);
