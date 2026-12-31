import React from 'react';
import {registerRoot, Composition} from 'remotion';
import {TrainDemo} from './train-demo';
const Root = () => React.createElement(Composition, {
  id: 'TrainDemo', component: TrainDemo, durationInFrames: 150, fps: 30, width: 540, height: 960,
});
registerRoot(Root);
