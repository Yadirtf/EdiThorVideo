/** Atajos de teclado globales (ignorados mientras se escribe en un campo). */
export function bindShortcuts({ commands, state }) {
  const TEXT_INPUTS = 'input:not([type=range]):not([type=checkbox]):not([type=color]):not([type=button])';
  const isTyping = (el) => el?.closest?.(`${TEXT_INPUTS}, textarea, [contenteditable]`);

  const bindings = {
    ' ': () => commands.togglePlay(),
    s: () => commands.splitAtPlayhead(),
    t: () => commands.addText(),
    Delete: () => commands.deleteSelected(),
    Backspace: () => commands.deleteSelected(),
    ArrowLeft: (e) => commands.nudge(e.shiftKey ? -1 : -1 / state.project.get().settings.fps),
    ArrowRight: (e) => commands.nudge(e.shiftKey ? 1 : 1 / state.project.get().settings.fps),
    Home: () => commands.seek(0),
    End: () => commands.seek(Infinity),
    '+': () => commands.setZoom(state.ui.get().pxPerSecond * 1.4),
    '-': () => commands.setZoom(state.ui.get().pxPerSecond / 1.4),
    Escape: () => commands.select(null),
  };

  window.addEventListener('keydown', (event) => {
    if (isTyping(event.target) || state.ui.get().exporting) return;
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (mod && key === 'z') {
      event.preventDefault();
      return event.shiftKey ? commands.redo() : commands.undo();
    }
    if (mod && key === 'y') {
      event.preventDefault();
      return commands.redo();
    }
    if (mod || event.altKey) return;
    const action = bindings[key];
    if (!action) return;
    event.preventDefault();
    action(event);
  });
}
