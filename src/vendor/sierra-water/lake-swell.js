// Sierra Water (MIT) · Rehan and Sierra Water contributors. See LICENSE.
// Four incommensurate gravity waves across the main fetch. Wave numbers
// are radians/metre, amplitudes in metres, phases in radians. The opposite
// direction has a fresh phase so a reversal cannot run time backwards.
import {dispersion} from './spectrum.js';

export const lakeModes=[
  [ .96,-.36,.01904,.35,3.4],
  [1.15,-.09,.0168,2.48,1.3],
  [ .81, .31,.0224,3.11,4.7],
  [1.27, .55,.01344,5.80,.9]
].map(([x,z,a,f,r])=>({x,z,a,f,r,omega:dispersion(Math.hypot(x,z))}));
