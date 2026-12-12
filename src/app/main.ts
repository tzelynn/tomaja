import { mount } from 'svelte';
import './ui/tokens.css';
import App from './App.svelte';
import { app } from './store/progress.svelte';
import { loadVoices, onAudioChange, setAudioEnabled, setClips } from './audio/play';
import { setSfxEnabled } from './audio/sfx';
import { startSyncTriggers } from './sync/client.svelte';

mount(App, { target: document.getElementById('app')! });

onAudioChange(() => {
  app.version++;
});

void app.init().then(() => {
  if (!app.ready) return;
  setClips(app.content.index.audio);
  setAudioEnabled(app.settings.audio);
  setSfxEnabled(app.settings.sfx !== false);
  void loadVoices();
  startSyncTriggers();
});
