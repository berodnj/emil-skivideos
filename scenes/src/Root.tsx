import React from 'react';
import {Composition} from 'remotion';
import lift from '../timing-lift.json';
import {LIFT_SCENES} from './lift/LiftScenes';

const Lift = LIFT_SCENES.lift;
const Video: React.FC = () => <Lift captions={[]} />;
const bilder = lift.scenes.reduce((a, s) => a + Math.round(s.seconds * lift.fps), 0);
export const Root: React.FC = () => <Composition id="LiftShort" component={Video} durationInFrames={bilder} fps={lift.fps} width={lift.width} height={lift.height} />;
