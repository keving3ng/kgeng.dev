import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import { getSystemTheme } from './config/themes'
import './index.css'

document.documentElement.classList.add(getSystemTheme())

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

