import ExcelJS from 'exceljs'
import JSZip from 'jszip'
import PDFDocument from 'pdfkit'
import { config } from '../config'
import { extractAttachmentText } from './extractText'
import type { AdoTreeNode, StoryDesign } from './types'

// Synthetic ADO data for the pilot. Used whenever ADO_* env vars are not
// configured, so the full Epic -> Feature -> Story flow can be developed
// and tested before a real organisation/project/PAT exists.

interface DemoWorkItem {
  id: string
  workItemType: 'Epic' | 'Feature' | 'User Story'
  title: string
  state: string
  parentId: string | null
  descriptionText?: string
  acceptanceCriteriaText?: string
  comments?: { author: string; text: string; createdAt: string }[]
  attachmentFileNames?: string[]
}

const demoItems: DemoWorkItem[] = [
  {
    id: '1001',
    workItemType: 'Epic',
    title: 'Automation discovery — new joiner IT onboarding',
    state: 'Active',
    parentId: null,
  },
  {
    id: '1002',
    workItemType: 'Feature',
    title: 'Laptop provisioning',
    state: 'Active',
    parentId: '1001',
  },
  {
    id: '1003',
    workItemType: 'Feature',
    title: 'Accounts, access and software',
    state: 'New',
    parentId: '1001',
  },
  {
    id: '1004',
    workItemType: 'User Story',
    title: 'Provision a standard laptop for a new joiner',
    state: 'Active',
    parentId: '1002',
    descriptionText:
      'When a new joiner starts, IT operations prepares their standard laptop before day one: confirm the request, order or pick hardware, configure the standard image and security policies, record the asset, and ship or hand over the device with sign-in instructions.',
    acceptanceCriteriaText:
      'Given a confirmed joiner record, when provisioning completes, then the asset is recorded against the joiner, sign-in works with the standard policy, and tracking shows no manual spreadsheet step.',
    comments: [
      {
        author: 'Priya Nair (12 yrs)',
        text: 'In practice warehouse joiners get tablets first, not laptops — laptops are only for HQ roles now. The request form still says laptop for everyone.',
        createdAt: '2026-12-10',
      },
      {
        author: 'Rohan Verma (4 yrs)',
        text: 'Most delays are not hardware. Approvals sit unanswered for days and I chase managers on chat; the spreadsheet exists because the tracker does not show who is waiting on whom.',
        createdAt: '2026-12-11',
      },
    ],
    attachmentFileNames: [
      'provisioning-checklist.xlsx',
      'onboarding-flow.pptx',
      'provisioning-notes.md',
      'provisioning-sop.pdf',
    ],
  },
  {
    id: '1005',
    workItemType: 'User Story',
    title: 'Replace a broken or lost laptop',
    state: 'New',
    parentId: '1002',
    descriptionText:
      'A joiner or employee reports a broken or lost laptop. IT confirms the device, arranges a replacement, wipes the old asset where possible, and records the swap.',
    acceptanceCriteriaText:
      'Given a reported broken device, when a replacement is issued, then the old asset status, data-wipe outcome and replacement asset are all recorded.',
    comments: [],
    attachmentFileNames: ['replacement-notes.md'],
  },
  {
    id: '1006',
    workItemType: 'User Story',
    title: 'Create accounts and assign licences',
    state: 'Active',
    parentId: '1003',
    descriptionText:
      'After hardware is ready, accounts are created and licences assigned according to the joiner role template. Access exceptions are approved by the hiring manager.',
    acceptanceCriteriaText:
      'Given an approved joiner role template, when accounts are created, then only templated licences are assigned and any exception carries a manager approval.',
    comments: [
      {
        author: 'Priya Nair (12 yrs)',
        text: 'Finance templates changed last quarter; the access matrix attachment is the current version, the wiki page is stale.',
        createdAt: '2026-12-09',
      },
    ],
    attachmentFileNames: ['user-access-matrix.csv'],
  },
]

const bufferCache = new Map<string, Promise<Buffer>>()

function cachedBuffer(key: string, producer: () => Promise<Buffer>): Promise<Buffer> {
  const existing = bufferCache.get(key)
  if (existing) return existing
  const created = producer()
  bufferCache.set(key, created)
  return created
}

function textBuffer(text: string): Buffer {
  return Buffer.from(text, 'utf8')
}

async function createXlsxBuffer(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Provisioning checklist')
  sheet.addRows([
    ['Step', 'Action', 'Owner', 'Typical delay'],
    ['1', 'Confirm joiner record and role', 'IT ops', 'Approvals waiting on manager'],
    ['2', 'Pick or order hardware', 'IT ops', 'Stock-outs for specialist models'],
    ['3', 'Apply standard image and policies', 'IT ops', 'Rarely delayed'],
    ['4', 'Record asset and ship device', 'IT ops', 'Courier depends on site'],
  ])
  const matrix = workbook.addWorksheet('Role templates')
  matrix.addRows([
    ['Role', 'Device', 'Licences'],
    ['Warehouse', 'Tablet first, laptop on request', 'Core only'],
    ['HQ staff', 'Standard laptop', 'Core + department apps'],
    ['Engineer', 'High-spec laptop', 'Core + engineering suite'],
  ])
  return Buffer.from(await workbook.xlsx.writeBuffer())
}

function xmlEscape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

async function createPptxBuffer(): Promise<Buffer> {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/><Override PartName="/ppt/slides/slide2.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>',
  )
  const slide = (title: string, bullets: string[]) => {
    const paragraphs = [title, ...bullets]
      .map((text) => '<a:p><a:r><a:t>' + xmlEscape(text) + '</a:t></a:r></a:p>')
      .join('')
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree>' +
      paragraphs +
      '</p:spTree></p:cSld></p:sld>'
    )
  }
  zip.file(
    'ppt/slides/slide1.xml',
    slide('New joiner onboarding flow', [
      'Request confirmed by manager',
      'Hardware picked or ordered',
      'Standard image applied',
      'Asset recorded and device shipped',
    ]),
  )
  zip.file(
    'ppt/slides/slide2.xml',
    slide('Known pain points', [
      'Approval waits are invisible in current tooling',
      'Personal spreadsheets track pending requests',
      'Warehouse joiners need tablets first',
    ]),
  )
  return zip.generateAsync({ type: 'nodebuffer' })
}

async function createPdfBuffer(): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4' })
    const chunks: Buffer[] = []
    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    doc.fontSize(18).text('Provisioning SOP (synthetic demo)')
    doc.moveDown()
    doc.fontSize(12)
    doc.text('1. Confirm the joiner record and start date.')
    doc.text('2. Select hardware from the role template; order if out of stock.')
    doc.text('3. Apply the standard image and security policies.')
    doc.text('4. Record the asset against the joiner and arrange handover.')
    doc.text('Exceptions: manager approval is required for non-standard licences.')
    doc.end()
  })
}

function demoAttachmentBuffer(fileName: string): Promise<Buffer> {
  return cachedBuffer(fileName, async () => {
    if (fileName === 'provisioning-checklist.xlsx') return createXlsxBuffer()
    if (fileName === 'onboarding-flow.pptx') return createPptxBuffer()
    if (fileName === 'provisioning-sop.pdf') return createPdfBuffer()
    if (fileName === 'provisioning-notes.md') {
      return textBuffer(
        [
          '# Provisioning notes (synthetic)',
          '',
          '- The personal tracking spreadsheet is updated daily by hand.',
          '- Warehouse hires receive tablets first; laptops on request.',
          '- Specialist software needs manager approval before provisioning.',
          '- Courier timing depends on site; HQ handover is same-day.',
        ].join('\n'),
      )
    }
    if (fileName === 'replacement-notes.md') {
      return textBuffer(
        '# Replacement notes\n\n- Lost devices are wiped remotely once reported.\n- Broken screens are usually swapped same week.\n',
      )
    }
    if (fileName === 'user-access-matrix.csv') {
      return textBuffer(
        'Role,Device,Licences\nWarehouse,Tablet first,Core\nHQ staff,Standard laptop,Core + department apps\nEngineer,High-spec laptop,Core + engineering suite\n',
      )
    }
    return textBuffer('Synthetic demo attachment: ' + fileName)
  })
}

export function getDemoHierarchy(): AdoTreeNode[] {
  const nodes = new Map<string, AdoTreeNode>()
  for (const item of demoItems) {
    nodes.set(item.id, {
      id: item.id,
      workItemType: item.workItemType,
      title: item.title,
      state: item.state,
      parentId: item.parentId,
      children: [],
    })
  }
  const roots: AdoTreeNode[] = []
  for (const item of demoItems) {
    const node = nodes.get(item.id)
    if (!node) continue
    if (item.parentId && nodes.has(item.parentId)) nodes.get(item.parentId)?.children.push(node)
    else roots.push(node)
  }
  return roots
}

export async function getDemoStoryDesign(id: string): Promise<StoryDesign | null> {
  const story = demoItems.find((item) => item.id === id && item.workItemType === 'User Story')
  if (!story) return null
  const parent = story.parentId ? demoItems.find((item) => item.id === story.parentId) : undefined
  const grandparent = parent?.parentId
    ? demoItems.find((item) => item.id === parent.parentId)
    : undefined

  const attachments = await Promise.all(
    (story.attachmentFileNames ?? []).map(async (fileName) => {
      const buffer = await demoAttachmentBuffer(fileName)
      const extracted = await extractAttachmentText(buffer, fileName, config.ado.attachmentMaxChars)
      return {
        id: 'demo-' + fileName,
        fileName,
        sizeBytes: buffer.length,
        extractedText: extracted.text,
        truncated: extracted.truncated,
        ...(extracted.note ? { note: extracted.note } : {}),
      }
    }),
  )

  return {
    source: 'demo',
    id: story.id,
    title: story.title,
    workItemType: story.workItemType,
    state: story.state,
    epicTitle: grandparent?.title ?? null,
    featureTitle: parent?.title ?? null,
    descriptionText: story.descriptionText ?? '',
    acceptanceCriteriaText: story.acceptanceCriteriaText ?? '',
    comments: story.comments ?? [],
    attachments,
  }
}
