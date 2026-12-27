import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Playground } from './Playground'

test('renders idle controls and the pattern without preparing audio', () => {
  const html = renderToStaticMarkup(<Playground prepare={() => { throw Error('Unexpected activation') }} />)
  expect(html).toContain('Developer playground')
  expect(html).toContain('idle')
  expect(html).toContain('Start')
  expect(html).toContain('Kick on steps 1, 5, 9, 13, 17, 21, 25, 29')
})
