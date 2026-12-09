import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import type { DehydratedState } from '@tanstack/react-query';
import './index.css';
import { App, createWebsiteQueryClient } from './App';

declare global {
  interface Window {
    __REACT_QUERY_STATE__?: DehydratedState;
  }
}

const queryClient = createWebsiteQueryClient();
const dehydratedState = window.__REACT_QUERY_STATE__;

const rootEl = document.getElementById('root')!;
const tree = (
  <StrictMode>
    <BrowserRouter>
      <App queryClient={queryClient} dehydratedState={dehydratedState} />
    </BrowserRouter>
  </StrictMode>
);

if (rootEl.hasChildNodes() && !rootEl.innerHTML.includes('<!--ssr-outlet-->')) {
  hydrateRoot(rootEl, tree);
} else {
  createRoot(rootEl).render(tree);
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
