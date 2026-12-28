import type { Page } from '@playwright/test'

// Observe the browser's destination independently of the session snapshot, including
// after the controller has disposed the renderer and reset its own level to zero.
declare global {
  interface Window {
    outputPeak: () => number
    interruptAudio: () => Promise<void>
  }
}

export async function monitorOutput(page: Page) {
  await page.addInitScript(() => {
    const taps = new Map<BaseAudioContext, AnalyserNode>()
    AudioNode.prototype.connect = new Proxy(AudioNode.prototype.connect, {
      apply(connect, source: AudioNode, args: unknown[]) {
        const result = Reflect.apply(connect, source, args)
        if (args[0] === source.context.destination && source.context instanceof AudioContext) {
          const context = source.context
          const analyser = taps.get(context) ?? context.createAnalyser()
          analyser.fftSize = 8192
          taps.set(context, analyser)
          Reflect.apply(connect, source, [analyser])
          window.interruptAudio = () => context.suspend()
        }
        return result
      },
    })
    window.outputPeak = () => {
      let peak = 0
      for (const analyser of taps.values()) {
        const samples = new Float32Array(analyser.fftSize)
        analyser.getFloatTimeDomainData(samples)
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
      }
      return peak
    }
  })
}
