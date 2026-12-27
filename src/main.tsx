import { prepareTone } from './engine/transport/toneTransport'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Playground } from './playground/Playground'
import './styles.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing application root')

createRoot(root).render(
  <StrictMode>
    <Playground prepare={prepareTone} />
  </StrictMode>,
)
