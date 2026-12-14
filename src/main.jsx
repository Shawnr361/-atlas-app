import '@/lib/apiAuth'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import { registerServiceWorker } from '@/lib/backgroundMode'
import { keepFresh } from '@/lib/freshness'

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)

// Installable app + notifications (no page caching)
registerServiceWorker()

// Reload old open copies onto the newest version
keepFresh()
