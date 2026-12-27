import type { PlaybackController } from '../engine/playback/playbackController'

// Keep the listener outside the component module. Vite drops that module's
// listeners on replacement even when Fast Refresh preserves its mounted effect.
export function stopOnHotReload(player: PlaybackController) {
  const stop = () => player.stop()
  const hot = import.meta.hot
  hot?.on('vite:beforeUpdate', stop)
  hot?.on('vite:beforeFullReload', stop)
  return () => {
    hot?.off('vite:beforeUpdate', stop)
    hot?.off('vite:beforeFullReload', stop)
  }
}
