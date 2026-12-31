import React from 'react';
import {registerRoot, Composition} from 'remotion';
import {VisualDemo} from './visual-demo';
const Root = () => React.createElement(Composition, {
  id: 'VisualDemo', component: VisualDemo, durationInFrames: 150, fps: 30, width: 540, height: 960,
});
registerRoot(Root);
