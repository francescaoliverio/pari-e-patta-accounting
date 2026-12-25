import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/host-grotesk/wght.css'
import '../styles/index.css'
import { App } from './App.tsx'
import { OldBrowser } from './OldBrowser.tsx'

const root = document.querySelector('#root')
if (!root) throw new Error('Missing #root element')

createRoot(root).render(<StrictMode>{'Temporal' in globalThis ? <App /> : <OldBrowser />}</StrictMode>)
