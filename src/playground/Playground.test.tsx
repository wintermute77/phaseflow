import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Playground } from './Playground'

test('identifies the playground and distinguishes app readiness from playback', () => {
  const html = renderToStaticMarkup(<Playground />)

  expect(html).toContain('Phaseflow')
  expect(html).toMatch(/<h1[^>]*>Developer playground<\/h1>/)
  expect(html).toContain('Application ready')
  expect(html).toContain('Audio playback will be introduced in M1.')
  expect(html).not.toContain('<audio')
})
