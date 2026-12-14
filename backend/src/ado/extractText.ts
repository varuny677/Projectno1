import ExcelJS from 'exceljs'
import JSZip from 'jszip'
import mammoth from 'mammoth'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'

export interface ExtractedText {
  text: string
  truncated: boolean
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/gi, (_m, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
}

// ADO stores rich-text fields as HTML; the FDE UI and AI prompt want plain text.
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
      .replace(/<li[^>]*>/gi, '- ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ ]{2,}/g, ' ')
    .trim()
}

function truncate(text: string, maxChars: number): ExtractedText {
  if (text.length <= maxChars) return { text, truncated: false }
  return { text: text.slice(0, maxChars) + '\n[Extracted text truncated]', truncated: true }
}

async function extractSpreadsheet(buffer: Buffer): Promise<string> {
  const workbook = new ExcelJS.Workbook()
  const excelInput = buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]
  await workbook.xlsx.load(excelInput)
  const lines: string[] = []
  for (const sheet of workbook.worksheets) {
    lines.push('Sheet: ' + sheet.name)
    sheet.eachRow((row) => {
      const cells = (row.values as unknown[]).slice(1).map((value) => {
        if (value === null || value === undefined) return ''
        if (typeof value === 'object') {
          const record = value as {
            text?: unknown
            result?: unknown
            richText?: { text: string }[]
          }
          if (Array.isArray(record.richText))
            return record.richText.map((part) => part.text).join('')
          if (typeof record.text === 'string') return record.text
          if (record.result !== undefined) return String(record.result)
          return ''
        }
        return String(value)
      })
      if (cells.some((cell) => cell.trim().length > 0)) lines.push(cells.join(' | '))
    })
  }
  return lines.join('\n')
}

async function extractPptx(buffer: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer)
  const slidePaths = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => {
      const numA = Number(a.match(/slide(\d+)\.xml$/)?.[1] ?? 0)
      const numB = Number(b.match(/slide(\d+)\.xml$/)?.[1] ?? 0)
      return numA - numB
    })
  const slides: string[] = []
  for (const path of slidePaths) {
    const xml = await zip.file(path)?.async('string')
    if (!xml) continue
    const texts = [...xml.matchAll(/<a:t>([^<]+)<\/a:t>/g)].map((match) => decodeEntities(match[1]))
    if (texts.length > 0) slides.push('Slide: ' + texts.join(' '))
  }
  return slides.join('\n')
}

async function extractPdf(buffer: Buffer): Promise<string> {
  const pdf = await getDocument({ data: new Uint8Array(buffer) }).promise
  const pages: string[] = []
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber)
    const content = await page.getTextContent()
    const lines = content.items.map((item) => ('str' in item ? item.str : '')).filter(Boolean)
    pages.push('Page ' + pageNumber + ': ' + lines.join(' '))
  }
  return pages.join('\n')
}

async function extractDocx(buffer: Buffer): Promise<string> {
  const result = await mammoth.extractRawText({ buffer })
  return result.value
}

const textExtensions = new Set(['md', 'txt', 'csv', 'json', 'log'])

// Extract plain text from an ADO attachment buffer. Unsupported or unreadable
// files return empty text with a note instead of failing the whole design fetch.
export async function extractAttachmentText(
  buffer: Buffer,
  fileName: string,
  maxChars: number,
): Promise<ExtractedText & { note?: string }> {
  const extension = fileName.split('.').pop()?.toLowerCase() ?? ''
  try {
    let text = ''
    if (textExtensions.has(extension)) {
      text = buffer.toString('utf8')
    } else if (extension === 'xlsx' || extension === 'xlsm') {
      text = await extractSpreadsheet(buffer)
    } else if (extension === 'pptx') {
      text = await extractPptx(buffer)
    } else if (extension === 'docx') {
      text = await extractDocx(buffer)
    } else if (extension === 'pdf') {
      text = await extractPdf(buffer)
    } else {
      return {
        text: '',
        truncated: false,
        note: 'Text extraction is not supported for .' + extension + ' files yet.',
      }
    }
    const result = truncate(text.trim(), maxChars)
    return result.text ? result : { ...result, note: 'No readable text found in this file.' }
  } catch {
    return {
      text: '',
      truncated: false,
      note: 'Could not extract text from this file (it may be corrupt or password-protected).',
    }
  }
}
