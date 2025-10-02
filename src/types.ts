export type Locale = 'ru' | 'en'

export type RoundType =
  | 'BLITZ'
  | 'FACT_MYTH'
  | 'TIMELINE'
  | 'ODD_ONE_OUT'
  | 'COMMON_LINK'
  | 'GEOMAP'
  | 'FINAL'
  | 'MELODY'
  | 'SCENE'

export interface Team {
  id: string
  name: string
  score: number
}

export interface Room {
  id: string
  code: string
  status: 'lobby' | 'live' | 'finished'
  locale: Locale
  teams: Team[]
}

export interface RoundState {
  id: string
  type: RoundType
  payload: any
  remainingMs: number
  mediaQueue: string[]
}
