import { chromium, type ConnectOverCDPTransport } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Playwright 1.66 unconditionally enables focus emulation, even in headed Chrome.
// Send the opt-out on the same CDP session. A second client can't undo that override.
// Use only a disposable profile and private pipes, never a user's running browser.
export async function launchNativeChrome(muted = false) {
  const profile = mkdtempSync(join(tmpdir(), 'phaseflow-chrome-'))
  const executable = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  const child = spawn(executable, [
    ...(muted ? ['--mute-audio'] : []),
    '--user-data-dir=' + profile, '--remote-debugging-pipe', '--enable-automation',
    '--no-first-run', '--no-default-browser-check', '--use-mock-keychain', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] })
  const exited = once(child, 'close')
  const input = child.stdio[3]
  const output = child.stdio[4]
  if (!input || !output || !('write' in input) || !('setEncoding' in output)) {
    child.kill()
    throw Error('Chrome test pipes unavailable')
  }
  const connection: ConnectOverCDPTransport = {
    send(message) {
      const command = 'method' in message && message.method === 'Emulation.setFocusEmulationEnabled'
        ? { ...message, params: { enabled: false } } : message
      input.write(JSON.stringify(command) + '\0')
    },
    close() { child.kill() },
  }
  let pending = ''
  output.setEncoding('utf8')
  output.on('data', chunk => {
    const frames = (pending + chunk).split('\0')
    pending = frames.pop() ?? ''
    for (const frame of frames) setImmediate(() => connection.onmessage?.(JSON.parse(frame)))
  })
  child.once('close', () => connection.onclose?.())
  async function cleanup() {
    child.kill()
    try { await exited } finally { rmSync(profile, { recursive: true, force: true }) }
  }
  try {
    const browser = await chromium.connectOverCDP(connection, { timeout: 10000 })
    return { browser, cleanup, pid: child.pid }
  } catch (error) {
    await cleanup()
    throw error
  }
}
