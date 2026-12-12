// Muss als Erstes laden, vor jedem Schema (siehe Datei).
import './security/jitless.ts';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './design/base.css';
import './design/components.css';
import './layout/layout.css';
import './views/map/map.css';
import './views/play/play.css';
import './games/games.css';
import './views/common/common.css';
import './views/join/join.css';
import './views/place/place.css';
import './views/studio/studio.css';
import './views/info/info.css';
import './views/teacher/teacher.css';
import './views/box/box.css';
import './views/gallery/gallery.css';
import './offline/offline.css';
// Zuletzt, damit der Fokus nach allen Komponenten wirkt (siehe Datei)
import './design/focus.css';
import { applySettings, loadSettings } from './settings/settings.tsx';
import { App } from './App.tsx';
import { registerServiceWorker } from './offline/serviceWorker.ts';
import { DEFAULT_QUEST_ID } from './content/packages.ts';

applySettings(loadSettings());
registerServiceWorker(DEFAULT_QUEST_ID);

const root = document.getElementById('app');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
