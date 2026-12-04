import { fileDate, safeFileName, XLSX_CONTENT_TYPE } from './workbook'

/** The response that makes the browser save `data` as `<name>-<date>.<extension>`. */
export const download = (data: Buffer, name: string, extension: 'xlsx' | 'zip'): Response => {
  const full = `${safeFileName(name)}-${fileDate()}.${extension}`
  // Header values are Latin-1 only: an ASCII `filename` for old clients, the real name (UTF-8, percent-encoded) in `filename*`.
  const ascii = full.normalize('NFKD').replace(/[^\x20-\x7e]/g, '').replace(/["\\]/g, '_') || `export.${extension}`
  const encoded = encodeURIComponent(full).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
  return new Response(new Uint8Array(data), {
    headers: {
      'Content-Type': extension === 'zip' ? 'application/zip' : XLSX_CONTENT_TYPE,
      'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`,
      'Cache-Control': 'no-store',
    },
  })
}
