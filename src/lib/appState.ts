import type { LetterboxdStats } from './computeStats'
import type { ParsedExport, ParseErrorInfo } from './types'

/** 'quick': a Top 4 typed into the Quick Mode form, with no file. */
export type DataSource = 'upload' | 'sample' | 'quick'

export interface ReadyState {
  status: 'ready'
  fileName: string
  source: DataSource
  parsed: ParsedExport
  stats: LetterboxdStats
  notice: string | null
  /** Changes with every successful load, so the workspace starts fresh even for a file of the same name. */
  loadId: number
  /** Another file is being read while this one stays on screen ("Upload Different CSV"). */
  pending: { requestId: number; fileName: string } | null
  /** That other file couldn't be used; the current poster stays and this explains why. */
  replaceError: ParseErrorInfo | null
}

export type AppState =
  | { status: 'idle'; error: ParseErrorInfo | null; notice: string | null }
  | { status: 'loading'; fileName: string; requestId: number }
  | ReadyState

export type AppAction =
  | { type: 'load-start'; fileName: string; requestId: number }
  | {
      type: 'load-success'
      requestId: number
      fileName: string
      source: DataSource
      parsed: ParsedExport
      stats: LetterboxdStats
      notice?: string | null
    }
  | { type: 'load-error'; requestId: number; error: ParseErrorInfo }
  | { type: 'dismiss-replace-error' }
  | { type: 'reset' }

export const initialState: AppState = { status: 'idle', error: null, notice: null }

function isCurrent(state: AppState, requestId: number): boolean {
  if (state.status === 'loading') return state.requestId === requestId
  if (state.status === 'ready') return state.pending?.requestId === requestId
  return false
}

/**
 * Results from an older request (the user picked another file meanwhile) are ignored.
 * A file picked while a poster is open is read in the background: the poster stays until the new file
 * is ready, and if the new file is unusable the poster stays with an error beside it.
 */
export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'load-start':
      if (state.status === 'ready') {
        return { ...state, pending: { requestId: action.requestId, fileName: action.fileName }, replaceError: null }
      }
      return { status: 'loading', fileName: action.fileName, requestId: action.requestId }
    case 'load-success':
      if (!isCurrent(state, action.requestId)) return state
      return {
        status: 'ready',
        fileName: action.fileName,
        source: action.source,
        parsed: action.parsed,
        stats: action.stats,
        notice: action.notice ?? null,
        loadId: action.requestId,
        pending: null,
        replaceError: null,
      }
    case 'load-error':
      if (!isCurrent(state, action.requestId)) return state
      if (state.status === 'ready') return { ...state, pending: null, replaceError: action.error }
      return { status: 'idle', error: action.error, notice: null }
    case 'dismiss-replace-error':
      return state.status === 'ready' ? { ...state, replaceError: null } : state
    case 'reset':
      return initialState
  }
}
