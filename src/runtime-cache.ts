/**
 * A production worker may cache exact static runtime URLs. Uploaded files stay
 * in memory and are never passed to the service worker.
 */
async function prepareRuntimeCache(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const serviceWorkers = navigator.serviceWorker
  const url = new URL(`${import.meta.env.BASE_URL}runtime-cache.js`, document.baseURI)
  await serviceWorkers.register(url)
  if (serviceWorkers.controller) return
  await new Promise<void>(resolve => {
    const finish = () => {
      window.clearTimeout(timer)
      serviceWorkers.removeEventListener('controllerchange', finish)
      resolve()
    }
    const timer = window.setTimeout(finish, 1500)
    serviceWorkers.addEventListener('controllerchange', finish, { once: true })
    if (serviceWorkers.controller) finish()
  })
}

export const runtimeCacheReady = typeof navigator === 'undefined' ? Promise.resolve()
  : Promise.race([
    prepareRuntimeCache().catch(() => {}),
    new Promise<void>(resolve => window.setTimeout(resolve, 1800)),
  ])
