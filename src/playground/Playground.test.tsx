import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Playground } from './Playground'

test('renders idle controls and the pattern without preparing audio', () => {
  const html = renderToStaticMarkup(<Playground prepare={() => { throw Error('Unexpected activation') }} />)
  expect(html).toContain('Developer playground')
  expect(html).toContain('Deep Groove')
  expect(html).toContain('Percussion Reference')
  expect(html).toContain('Phrase · bar 1 of 16')
  expect(html).toContain('Solo Bass')
  expect(html).toContain('Chord echoes')
  expect(html).toContain('A1×3')
  expect(html).toContain('idle')
  expect(html).toContain('Start')
  expect(html).toContain('Kick on steps 1, 5, 9, 13, 17, 21, 25, 29')
})
