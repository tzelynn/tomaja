import { mount } from 'svelte';
import './ui/tokens.css';
import App from './App.svelte';
import { app } from './store/progress.svelte';
import { loadVoices, onAudioChange, retryBlocked, setAudioEnabled, setClips } from './audio/play';
import { setSfxEnabled } from './audio/sfx';
import { startSyncTriggers } from './sync/client.svelte';
import { startTheme } from './ui/theme.svelte';

startTheme();

mount(App, { target: document.getElementById('app')! });

onAudioChange(() => {
  app.version++;
});

// These are the events that count as a user gesture for autoplay on both touch and desktop.
for (const type of ['pointerup', 'keydown']) window.addEventListener(type, retryBlocked, { capture: true });

void app.init().then(() => {
  if (!app.ready) return;
  setClips(app.content.index.audio);
  setAudioEnabled(app.settings.audio);
  setSfxEnabled(app.settings.sfx !== false);
  void loadVoices();
  startSyncTriggers();
});
