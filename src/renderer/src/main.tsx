import './shared/styles/global.css'

import { StrictMode, Suspense, lazy } from 'react'
import ReactDOM from 'react-dom/client'
import App from './app/App'

// Dev-only review tool: open the app with #preview in the URL. Never loaded in a production build.
const showPreview = import.meta.env.DEV && window.location.hash === '#preview'
const StatePreview = lazy(() => import('./dev/StatePreview'))

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    {showPreview ? (
      <Suspense fallback={null}>
        <StatePreview />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>
)
