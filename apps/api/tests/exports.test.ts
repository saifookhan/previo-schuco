import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import type { QuoteSummary, QuoteVersion } from '@schuco/contracts'

import { download } from '../src/lib/exports/download'
import { buildFamilyWorkbook } from '../src/lib/exports/families-workbook'
import { buildQuoteWorkbook } from '../src/lib/exports/quote-workbook'
import { buildUsersWorkbook } from '../src/lib/exports/users-workbook'
import { safeFileName } from '../src/lib/exports/workbook'
import { buildZip } from '../src/lib/exports/zip'

const rows = (data: Buffer, sheet: string): unknown[][] =>
  XLSX.utils.sheet_to_json(XLSX.read(data, { type: 'buffer' }).Sheets[sheet]!, { header: 1, defval: '' })

const line = (overrides = {}) => ({
  id: 'l1', code: 'P01', productLineId: null, name: 'Window', quantity: 2, unit: 'pz', widthMm: 1000, heightMm: 2000,
  options: [{ characteristicId: '0'.repeat(8) + '-0000-0000-0000-' + '0'.repeat(12), subCharacteristicId: '0'.repeat(8) + '-0000-0000-0000-' + '0'.repeat(12), name: 'Glass', value: 'Triple' }],
  priceMode: 'manual' as const, unitPrice: 100, extraMarkupPct: 10, discountPct: 10, vatRate: '22%' as const,
  installationHours: 1.5, locked: false, isAlternative: false, ...overrides,
})
const variant = (version: number, alternative: number, isFinal = false) =>
  ({
    id: `v${version}${alternative}`, quoteId: 'q', version, alternative, label: null, isFinal, isFavorite: false, status: 'draft', revision: 1,
    totalPrice: '0', createdBy: { id: 'u', name: 'Ann' }, updatedBy: null, createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-02T10:00:00.000Z', sentAt: null,
    document: {
      header: { customerName: 'ACME', customerFiscalCode: null, customerAddress: null, customerCity: null, projectLocation: null, quoteDate: '2026-12-01', notes: '' },
      intro: [{ id: 'i', html: '<p>Hello</p>' }],
      families: [{ id: 'f', productFamilyId: null, name: 'Windows', category: 'Infissi', isAlternative: false, description: '', notes: '', lines: [line()] }],
      closing: [{ id: 'p', type: 'payments', rows: [{ id: 'r', description: 'Deposit', pct: 30 }] }],
      printSettings: {},
    },
  }) as unknown as QuoteVersion

describe('exports', () => {
  it('writes a quote with its variants and every line priced like the editor', () => {
    const quote = { id: 'q', reference: 'Q-1', status: 'draft', customerName: 'ACME', projectLocation: null, totalPrice: '0', archivedAt: null, createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-02T10:00:00.000Z' } as unknown as QuoteSummary
    const data = buildQuoteWorkbook(quote, [variant(1, 1), variant(2, 1, true)])

    const variants = rows(data, 'Variants')
    expect(variants.map((row) => [row[0], row[3]])).toEqual([['Variant', 'Preferred'], ['V1A1', ''], ['V2A1', 'Yes']])
    const lines = rows(data, 'Lines')
    // 100 × 1.10 = 110 with markup, −10% = 99 net, × 2 = 198; 2 × 1 × 2 = 4 m².
    expect(lines[1]).toEqual(expect.arrayContaining(['V1A1', 'Windows', 'Glass: Triple', 4, 110, 99, 198, '22%']))
    expect(lines).toHaveLength(3)
    expect(rows(data, 'Closing').map((row) => row.slice(1))).toContainEqual(['Payment', 'Deposit', '30%'])
    expect(rows(data, 'Quote')).toContainEqual(['Total (VAT excluded)', 198])
  })

  it('writes the users, with the company only for the platform-wide list', () => {
    const user = { id: 'u', email: 'a@example.com', name: 'Ann', status: 'active', role: { id: 'user', name: 'User' }, roles: [{ id: 'user', name: 'User' }], businessUnits: [{ id: 'b', name: 'North', canEdit: true }] }
    expect(rows(buildUsersWorkbook([user as never]), 'Users')[1]).toEqual(['Ann', 'a@example.com', 'User', 'active', 'North'])
    const admin = { ...user, company: { id: 'c', name: 'Co' }, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-02T00:00:00.000Z' }
    expect(rows(buildUsersWorkbook([admin as never]), 'Users')[1]).toEqual(['Ann', 'a@example.com', 'User', 'active', 'North', 'Co', '2026-12-01', '2026-12-02'])
  })

  it('writes a family with its lines, options and price tables', () => {
    const detail = {
      family: { name: 'Demo', technicalName: null, category: 'Windows', brand: 'B', distributor: null, description1: null, description2: null, note: null, version: 2, priceValidFrom: null, priceValidTo: null, isPublished: true, readyForInvoicing: true },
      ownerCompanyName: 'Co', images: [],
      lines: [{ id: 'l', name: 'Line', description: null, formula: 'w*h', value: '1', pricingMatrixId: 'm', minValue: null, unitName: 'pz', unitSymbol: 'pz', discountPct: null, markupPct: null, installationHoursPerUnit: null }],
      characteristics: [
        { id: 'c', parentId: null, name: 'Glass', isApplicable: true, formula: null, value: null, pricingMatrixId: null, minValue: null, discountPct: null, markupPct: null, installationHoursPerUnit: null },
        { id: 'o', parentId: 'c', name: 'Triple', isApplicable: true, formula: null, value: '5', pricingMatrixId: null, minValue: null, discountPct: null, markupPct: null, installationHoursPerUnit: null },
      ],
      matrices: [{ id: 'm', widths: [1000, 2000], heights: [1000], matrix: [[10, null]] }],
      relations: [{ productLineId: 'l', characteristicId: 'c' }],
    }
    const data = buildFamilyWorkbook(detail as never)
    expect(rows(data, 'Product Family')[1]).toEqual(['Nome_famiglia', 'Demo'])
    expect(rows(data, 'Product lines')[1]).toEqual(expect.arrayContaining(['Line', 'w*h', 'T1']))
    expect(rows(data, 'Characteristics').map((row) => row[1])).toEqual(['Option', '', 'Triple'])
    expect(rows(data, 'Relations')[1]).toEqual(['Line', 'Glass'])
    expect(rows(data, 'Price tables').slice(1)).toEqual([['T1', 'mm', 1000, 2000], ['', 1000, 10, '']])
  })

  it('zips files and keeps files with the same name apart', async () => {
    const zip = await JSZip.loadAsync(await buildZip([{ name: 'Q-1.xlsx', data: Buffer.from('a') }, { name: 'q-1.xlsx', data: Buffer.from('b') }]))
    expect(Object.keys(zip.files).sort()).toEqual(['Q-1.xlsx', 'q-1 (2).xlsx'])
    expect(safeFileName('A/B:C?')).toBe('A_B_C_')
  })

  it('names the download safely for a family with characters outside Latin-1', () => {
    const response = download(Buffer.from('x'), "Schüco AWS 75 – Fenster (€)'", 'xlsx')
    const header = response.headers.get('Content-Disposition') ?? ''
    expect(header).toMatch(/^attachment; filename="[\x20-\x7e]+"; filename\*=UTF-8''/)
    expect(decodeURIComponent(header.split("UTF-8''")[1]!)).toContain('Schüco AWS 75 – Fenster (€)')
  })
})
