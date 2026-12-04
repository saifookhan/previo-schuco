import * as XLSX from 'xlsx'

export type Cell = string | number | boolean | null | undefined

/** A sheet to put in a workbook: a title row of column names, then the rows. */
export interface SheetSpec {
  /** Excel allows 31 characters and none of `\ / ? * [ ]`; `buildWorkbook` cleans the name. */
  name: string
  columns: string[]
  rows: Cell[][]
  /** Column widths in characters; a width is guessed from the content when it is missing. */
  widths?: number[]
}

const sheetName = (name: string, taken: Set<string>): string => {
  const base = name.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Sheet'
  let candidate = base
  for (let n = 2; taken.has(candidate.toLowerCase()); n++) candidate = `${base.slice(0, 31 - String(n).length - 1)} ${n}`
  taken.add(candidate.toLowerCase())
  return candidate
}

/** An .xlsx file (as bytes) with one sheet per spec, in order. */
export const buildWorkbook = (sheets: SheetSpec[]): Buffer => {
  const workbook = XLSX.utils.book_new()
  const taken = new Set<string>()
  for (const spec of sheets) {
    const sheet = XLSX.utils.aoa_to_sheet([spec.columns, ...spec.rows.map((row) => row.map((cell) => cell ?? ''))])
    sheet['!cols'] = spec.columns.map((column, index) => ({
      wch:
        spec.widths?.[index] ??
        Math.min(60, Math.max(column.length, ...spec.rows.slice(0, 200).map((row) => String(row[index] ?? '').length)) + 2),
    }))
    XLSX.utils.book_append_sheet(workbook, sheet, sheetName(spec.name, taken))
  }
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer
}

/** A file name that is safe on every system: no path separators or control characters, never empty. */
export const safeFileName = (name: string, fallback = 'export'): string =>
  // eslint-disable-next-line no-control-regex
  name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 100) || fallback

/** `YYYY-MM-DD` for file names. */
export const fileDate = (date = new Date()): string => date.toISOString().slice(0, 10)

export const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
