import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import "../src/fonts.css"
import './index.css'
import App from './App.jsx'
import { inicializarTema } from './utils/theme.js'

inicializarTema()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
