import React from 'react';
import {registerRoot,Composition} from 'remotion';
import {LiftGithubDemo} from './lift-github-demo';
const Root=()=>React.createElement(Composition,{id:'LiftGithubDemo',component:LiftGithubDemo,durationInFrames:1876,fps:30,width:720,height:1280});
registerRoot(Root);
