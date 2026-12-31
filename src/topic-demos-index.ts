import React from 'react';
import {registerRoot,Composition} from 'remotion';
import {DemoGravity,DemoLift,DemoMap} from './topic-demos';
const Root=()=>React.createElement(React.Fragment,null,
 React.createElement(Composition,{id:'DemoGravity',component:DemoGravity,durationInFrames:150,fps:30,width:540,height:960}),
 React.createElement(Composition,{id:'DemoLift',component:DemoLift,durationInFrames:150,fps:30,width:540,height:960}),
 React.createElement(Composition,{id:'DemoMap',component:DemoMap,durationInFrames:150,fps:30,width:540,height:960}),
);
registerRoot(Root);
