import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '../index.css'
import App from './App.jsx'
import { LightboxProvider } from '../components/Lightbox.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <LightboxProvider>
        <App />
      </LightboxProvider>
    </BrowserRouter>
  </StrictMode>,
)
