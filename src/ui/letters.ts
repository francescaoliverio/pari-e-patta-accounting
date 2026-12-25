import { createContext, use } from 'react'
import type { Letters } from '../core/owner.ts'
import { EMPTY_SETTINGS, listLetters } from '../core/settings.ts'

/** What stands for each person, from the settings. Many small parts of the page show it. */
export const LettersContext = createContext<Letters>(listLetters(EMPTY_SETTINGS))

/** Gives what stands for each person. */
export const useLetters = (): Letters => use(LettersContext)
