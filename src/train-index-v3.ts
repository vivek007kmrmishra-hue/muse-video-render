import React from 'react';
import {registerRoot, Composition} from 'remotion';
import {TrainDemoV2} from './train-demo-v3';
const Root = () => React.createElement(Composition, {
  id: 'TrainDemoV3', component: TrainDemoV2, durationInFrames: 150, fps: 30, width: 540, height: 960,
});
registerRoot(Root);
