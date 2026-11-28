import { useEffect, useState } from 'react'
import { api } from './api'

export function useData<T>(path: string, revision = 0, refreshMs = 0) {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>({ path })
  useEffect(() => {
    const controller = new AbortController()
    let busy = false
    const load = async () => {
      if (busy) return
      busy = true
      try {
        const data = await api<T>(path, 'GET', undefined, controller.signal)
        if (!controller.signal.aborted) setState({ path, data })
      } catch (error) {
        if (!controller.signal.aborted) setState({ path, error: (error as Error).message })
      } finally { busy = false }
    }
    void load()
    const timer = refreshMs ? window.setInterval(load, refreshMs) : undefined
    return () => { controller.abort(); window.clearInterval(timer) }
  }, [path, revision, refreshMs])
  return state.path === path ? state : { path }
}

