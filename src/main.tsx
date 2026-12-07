import React from 'react';
import ReactDOM from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import Site from './site/Site'
import './index.css';

// Keep the page itself from zooming on iOS Safari (map gestures are handled by MapLibre).
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(ev, (e) => e.preventDefault());
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      n <Site />
    </MotionConfig>
  </React.StrictMode>,
);
