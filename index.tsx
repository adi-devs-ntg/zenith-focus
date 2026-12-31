import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/barlow-condensed/latin-900.css';
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/plus-jakarta-sans/latin-800.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import '@fontsource/outfit/latin-400.css';
import '@fontsource/outfit/latin-500.css';
import '@fontsource/outfit/latin-600.css';
import '@fontsource/outfit/latin-700.css';
import '@fontsource/bebas-neue/latin-400.css';
import App from './App.tsx';
import './index.css';
import { applyAccentTheme, applyGlassVariables, getAccentTheme, getSavedGlassLevel } from './utils/theme';

// Apply saved accent & glass CSS variables immediately before first paint (zero flash)
const urlParams = new URLSearchParams(window.location.search);
const modeParam = urlParams.get('mode');
const isTransparentMode =
  ['alert', 'widget', 'objective', 'habit', 'mini-timer', 'popup'].includes(modeParam || '') ||
  window.location.href.includes('mode=mini-timer') ||
  window.location.href.includes('mode=popup');
if (isTransparentMode) {
  document.documentElement.classList.add('transparent-window');
}
const isLightMode = localStorage.getItem('zenith_text_color_mode') === 'black';
if (!isTransparentMode) {
  document.documentElement.classList.toggle('black-text-mode', isLightMode);
}
applyAccentTheme(getAccentTheme());
applyGlassVariables(getSavedGlassLevel(), isLightMode);

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

import { ErrorBoundary } from './components/ErrorBoundary.tsx';

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);