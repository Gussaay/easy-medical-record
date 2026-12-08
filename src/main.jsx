import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/readex-pro';
import './index.css';
import './i18n/index.js';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
