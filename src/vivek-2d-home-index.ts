import React from 'react';
import {registerRoot, Composition} from 'remotion';
import {Vivek2DHome} from './vivek-2d-home';
const Root = () => React.createElement(Composition, {
  id: 'Vivek2DHome', component: Vivek2DHome, durationInFrames: 1, fps: 30, width: 1080, height: 1920,
});
registerRoot(Root);
