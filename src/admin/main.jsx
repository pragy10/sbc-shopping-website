import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '../index.css'
import AdminApp from './AdminApp.jsx'
import { LightboxProvider } from '../components/Lightbox.jsx'

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/admin-sw.js', { scope: '/admin/' }).catch(() => {})
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename="/admin">
      <LightboxProvider>
        <AdminApp />
      </LightboxProvider>
    </BrowserRouter>
  </StrictMode>,
)
