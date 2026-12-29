import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/hanken-grotesk';
import '@fontsource/noto-music';
import './style.css';
import { App } from './App';
import { loadSettings } from './settings';

void loadSettings().then(() => createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>));
