import '@/lib/apiAuth'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import { registerServiceWorker } from '@/lib/backgroundMode'

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)

// Installable app + notifications (no page caching)
registerServiceWorker()
