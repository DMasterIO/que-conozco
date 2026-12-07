// Resolves once the browser has painted the current frame (or after a short fallback delay in
// background tabs, where animation frames do not run). Work started after it, such as the map
// chunk and the country dataset, no longer competes with the first render for the network
// and the main thread, so the page shell shows up sooner on slow phones.
export function afterPaint(fallbackMs = 200): Promise<void> {
  return new Promise((resolve) => {
    const done = () => resolve()
    const timer = setTimeout(done, fallbackMs)
    requestAnimationFrame(() =>
      setTimeout(() => {
        clearTimeout(timer)
        done()
      }, 0),
    )
  })
}
