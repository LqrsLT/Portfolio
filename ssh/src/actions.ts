import type { CommandActions } from '../../frontend/src/terminal/types';

// Every window-manager verb is overridden or dropped in the ssh registry, so these
// exist to satisfy the shared context. Doing nothing is right if one slips through.
export const actions: CommandActions = {
  openProject: () => {},
  setWorkspace: () => {},
};
