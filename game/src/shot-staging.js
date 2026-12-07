// shot-staging.js — screenshot staging entry point: reads the ?shot=
// mode and dispatches to the scene builders in shot-scenes.js.

import { stageCoverScene, stageDiscoveryScene, stageLaneScene, stageChoiceScene, stageReturnScene } from './shot-scenes.js';

export { shotModeFromUrl } from './shot-helpers.js';

export function stageShotScene(state, shot) {
  if (shot === 'cover') stageCoverScene(state);
  else if (shot === 'discovery') stageDiscoveryScene(state);
  else if (shot === 'lane') stageLaneScene(state);
  else if (shot === 'choice') stageChoiceScene(state);
  else if (shot === 'return') stageReturnScene(state);
  else return false;
  return true;
}
