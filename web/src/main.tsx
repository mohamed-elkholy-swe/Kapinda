import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './fresh-theme.css';
import './restaurant-compact.css';
import './citrus-theme.css';
import './editor-forms.css';
createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
