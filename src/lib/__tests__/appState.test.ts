import { describe, expect, it } from 'vitest'
import { appReducer, initialState, type AppState } from '../appState'
import { computeStats } from '../computeStats'
import { parseLetterboxdCsv } from '../parseLetterboxd'

const parsed = (() => {
  const r = parseLetterboxdCsv('Name\nPast Lives\n')
  if (!r.ok) throw new Error('bad fixture')
  return r.data
})()
const stats = computeStats(parsed)

describe('appReducer', () => {
  it('moves from loading to ready', () => {
    const loading = appReducer(initialState, { type: 'load-start', fileName: 'a.csv', requestId: 1 })
    const ready = appReducer(loading, { type: 'load-success', requestId: 1, fileName: 'a.csv', source: 'upload', parsed, stats })
    expect(ready.status).toBe('ready')
  })

  it('ignores a result from an older request', () => {
    let state: AppState = appReducer(initialState, { type: 'load-start', fileName: 'a.csv', requestId: 1 })
    state = appReducer(state, { type: 'load-start', fileName: 'b.csv', requestId: 2 })
    state = appReducer(state, { type: 'load-success', requestId: 1, fileName: 'a.csv', source: 'upload', parsed, stats })
    expect(state).toMatchObject({ status: 'loading', fileName: 'b.csv' })
  })

  it('returns to the landing screen with the error', () => {
    const loading = appReducer(initialState, { type: 'load-start', fileName: 'a.png', requestId: 3 })
    const error = { code: 'not-csv' as const, title: 'x', message: 'y' }
    expect(appReducer(loading, { type: 'load-error', requestId: 3, error })).toEqual({ status: 'idle', error, notice: null })
  })

  it('resets', () => {
    expect(appReducer({ status: 'idle', error: null, notice: 'x' }, { type: 'reset' })).toBe(initialState)
  })
})

describe('replacing the file from the workspace', () => {
  const ready = appReducer(appReducer(initialState, { type: 'load-start', fileName: 'a.csv', requestId: 1 }), {
    type: 'load-success',
    requestId: 1,
    fileName: 'a.csv',
    source: 'sample',
    parsed,
    stats,
  })

  it('keeps the poster on screen while the new file is read', () => {
    const state = appReducer(ready, { type: 'load-start', fileName: 'b.zip', requestId: 2 })
    expect(state).toMatchObject({ status: 'ready', fileName: 'a.csv', pending: { requestId: 2, fileName: 'b.zip' } })
  })

  it('switches to the new file when it loads', () => {
    let state = appReducer(ready, { type: 'load-start', fileName: 'b.zip', requestId: 2 })
    state = appReducer(state, { type: 'load-success', requestId: 2, fileName: 'diary.csv', source: 'upload', parsed, stats })
    expect(state).toMatchObject({ status: 'ready', fileName: 'diary.csv', source: 'upload', pending: null, replaceError: null, loadId: 2 })
  })

  it('keeps the old poster and shows the error when the new file fails', () => {
    const error = { code: 'zip-no-csv' as const, title: 'x', message: 'y' }
    let state = appReducer(ready, { type: 'load-start', fileName: 'b.zip', requestId: 2 })
    state = appReducer(state, { type: 'load-error', requestId: 2, error })
    expect(state).toMatchObject({ status: 'ready', fileName: 'a.csv', pending: null, replaceError: error })
    expect(appReducer(state, { type: 'dismiss-replace-error' })).toMatchObject({ status: 'ready', replaceError: null })
  })

  it('ignores a slower, older pick', () => {
    let state = appReducer(ready, { type: 'load-start', fileName: 'b.csv', requestId: 2 })
    state = appReducer(state, { type: 'load-start', fileName: 'c.csv', requestId: 3 })
    state = appReducer(state, { type: 'load-success', requestId: 2, fileName: 'b.csv', source: 'upload', parsed, stats })
    expect(state).toMatchObject({ fileName: 'a.csv', pending: { requestId: 3 } })
  })

  it('start over returns to the landing screen', () => {
    expect(appReducer(ready, { type: 'reset' })).toBe(initialState)
  })
})
