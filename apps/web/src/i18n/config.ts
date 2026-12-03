export const locales = ['it', 'en', 'de'] as const
export type Locale = (typeof locales)[number]

export const LOCALE_NAMES: Record<Locale, string> = { it: 'Italiano', en: 'English', de: 'Deutsch' }

export const defaultLocale: Locale = 'it'
