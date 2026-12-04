import './styles/base.css';
import './styles/layout.css';
import './styles/panels.css';
import './styles/timeline.css';

import { createAppState } from './app/state.js';
import { createCommands } from './app/commands.js';
import { createProjectSession } from './app/projectSession.js';
import { createDriveSession } from './app/driveSession.js';
import { isDriveConfigured } from './cloud/googleConfig.js';
import { createPlayback } from './engine/playback.js';
import { mountToolbar } from './ui/toolbar.js';
import { mountMediaPanel } from './ui/mediaPanel.js';
import { mountPreviewPanel } from './ui/previewPanel.js';
import { mountInspector } from './ui/inspector/inspector.js';
import { mountTimeline } from './ui/timeline/timelineView.js';
import { mountToasts } from './ui/toasts.js';
import { createExportDialog } from './ui/exportDialog.js';
import { bindShortcuts } from './ui/shortcuts.js';

const $ = (selector) => document.querySelector(selector);

const state = createAppState();
const canvas = document.createElement('canvas');

const playback = createPlayback({
  canvas,
  getProject: () => state.project.get(),
  onTime: (time) => state.events.emit('time', time),
  onStateChange: (playing) => state.ui.set((s) => ({ ...s, playing })),
});

const commands = createCommands({ ...state, playback });
const session = createProjectSession({ ...state, playback });
const drive = isDriveConfigured() ? createDriveSession({ ...state, commands, session }) : null;
const context = { state, commands, session, drive, playback, canvas };
const exportDialog = createExportDialog(context);

mountToolbar($('#toolbar'), { ...context, onExport: () => exportDialog.open() });
mountMediaPanel($('#media'), context);
mountPreviewPanel($('#preview'), context);
mountInspector($('#inspector'), context);
mountTimeline($('#timeline'), context);
mountToasts($('#toasts'), context);
bindShortcuts(context);

state.project.subscribe(() => playback.refresh());
playback.seek(0);
(drive ? drive.start() : Promise.resolve()).then(() => session.restore());

// Evita que soltar un archivo fuera de las zonas de importación abra el archivo y se pierda el proyecto.
['dragover', 'drop'].forEach((type) => window.addEventListener(type, (e) => e.preventDefault()));
// El proyecto se autoguarda; sólo se avisa si queda un guardado pendiente al cerrar.
window.addEventListener('beforeunload', (e) => {
  if (session.hasUnsavedChanges()) {
    session.flush();
    e.preventDefault();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') session.flush();
});
