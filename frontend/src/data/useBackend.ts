import { useCallback, useEffect, useState } from 'react'
import type { OwnerAuth } from './cloudBackend'
import { localBackend } from './localBackend'
import type { GameBackend } from './types'

type State = {
  backend: GameBackend | null
  auth: OwnerAuth | null
  owner: string | null
}

/** Try to load the Amplify config; fall back to the local browser backend when there is none. */
async function loadOutputs(): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch('/amplify_outputs.json', { cache: 'no-cache' })
    if (!res.ok) return null
    const json = await res.json()
    return json && typeof json === 'object' && 'data' in json ? json : null
  } catch {
    return null
  }
}

export function useBackend() {
  const [state, setState] = useState<State>({ backend: null, auth: null, owner: null })

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const outputs = await loadOutputs()
      if (!outputs) {
        if (!cancelled) setState({ backend: localBackend, auth: null, owner: null })
        return
      }
      const { createCloud } = await import('./cloudBackend')
      const { backend, auth } = createCloud(outputs)
      const owner = await auth.currentUser()
      if (!cancelled) setState({ backend, auth, owner })
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const refreshOwner = useCallback(async () => {
    if (!state.auth) return
    const owner = await state.auth.currentUser()
    setState((s) => ({ ...s, owner }))
  }, [state.auth])

  const signOut = useCallback(async () => {
    await state.auth?.signOut()
    setState((s) => ({ ...s, owner: null }))
  }, [state.auth])

  const isLocal = state.backend?.mode === 'local'
  return {
    ...state,
    /** Local mode is always editable (data lives in this browser); cloud mode needs the owner login. */
    canEdit: isLocal || state.owner !== null,
    refreshOwner,
    signOut,
  }
}
