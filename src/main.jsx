import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { prefetchRoute } from './utils/prefetch';

// Start this page's code and data now, while React is still starting up.
prefetchRoute();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
