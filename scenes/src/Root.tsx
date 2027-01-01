import React from 'react';
import {Composition} from 'remotion';
import lift from '../timing-lift.json';
import rennen from '../timing-rennen.json';
import schlacht from '../timing-schlacht.json';
import {LIFT_SCENES} from './lift/LiftScenes';
import {RENNEN_SCENES} from './rennen/RennenScenes';
import {SCHLACHT_SCENES} from './schlacht/SchlachtScenes';

const Lift = LIFT_SCENES.lift, Rennen = RENNEN_SCENES.rennen, Schlacht = SCHLACHT_SCENES.schlacht;
const LiftVideo: React.FC = () => <Lift captions={[]} />;
const RennenVideo: React.FC = () => <Rennen captions={[]} />;
const SchlachtVideo: React.FC = () => <Schlacht captions={[]} />;
const masse = (z: typeof lift) => ({durationInFrames: z.scenes.reduce((a, s) => a + Math.round(s.seconds * z.fps), 0), fps: z.fps, width: z.width, height: z.height});
export const Root: React.FC = () => <><Composition id="LiftShort" component={LiftVideo} {...masse(lift)} /><Composition id="RennenShort" component={RennenVideo} {...masse(rennen)} /><Composition id="SchlachtShort" component={SchlachtVideo} {...masse(schlacht)} /></>;
