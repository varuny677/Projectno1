import { config } from '../config'
import { HttpError } from '../errors'
import { getDemoHierarchy, getDemoStoryDesign } from './demoData'
import { extractAttachmentText, htmlToText } from './extractText'
import type { AdoTreeNode, AdoWorkItemType, StoryDesign } from './types'

// Real Azure DevOps (Services or Server) client, selected automatically when
// ADO_ORGANIZATION / ADO_PROJECT / ADO_PAT are set. Until then every call is
// served by the synthetic demo provider so the flow can be developed first.

export function isAdoConfigured(): boolean {
  return Boolean(config.ado.organization && config.ado.project && config.ado.pat)
}

function projectBasePath(): string {
  return (
    '/' + encodeURIComponent(config.ado.organization) + '/' + encodeURIComponent(config.ado.project)
  )
}

async function adoFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = Buffer.from(':' + config.ado.pat).toString('base64')
  return fetch(config.ado.baseUrl + path, {
    ...init,
    headers: {
      Authorization: 'Basic ' + token,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  })
}

async function adoJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await adoFetch(path, init)
  const json = (await response.json().catch(() => null)) as (T & { message?: string }) | null
  if (!response.ok) {
    throw new HttpError(
      502,
      'ADO request failed (' + response.status + '): ' + (json?.message ?? path),
    )
  }
  return json as T
}

interface AdoWorkItem {
  id: number
  url?: string
  fields?: Record<string, unknown>
  relations?: { rel: string; url: string; attributes?: { name?: string; id?: string } }[]
}

const typeOrder: Record<AdoWorkItemType, number> = { Epic: 0, Feature: 1, 'User Story': 2 }

function fieldText(item: AdoWorkItem, name: string): string {
  const value = item.fields?.[name]
  return typeof value === 'string' ? value : ''
}

function parentIdFromRelations(item: AdoWorkItem): string | null {
  const link = item.relations?.find(
    (relation) => relation.rel === 'System.LinkTypes.Hierarchy-Reverse',
  )
  const match = link?.url.match(/workItems\/(\d+)$/)
  return match ? match[1] : null
}

function buildTree(items: AdoWorkItem[]): AdoTreeNode[] {
  const nodes = new Map<string, AdoTreeNode>()
  for (const item of items) {
    const workItemType = fieldText(item, 'System.WorkItemType') as AdoWorkItemType
    if (!(workItemType in typeOrder)) continue
    nodes.set(String(item.id), {
      id: String(item.id),
      workItemType,
      title: fieldText(item, 'System.Title') || 'Untitled',
      state: fieldText(item, 'System.State'),
      parentId: parentIdFromRelations(item),
      children: [],
    })
  }
  const roots: AdoTreeNode[] = []
  for (const node of nodes.values()) {
    if (node.parentId && nodes.has(node.parentId)) nodes.get(node.parentId)?.children.push(node)
    else roots.push(node)
  }
  const sortNodes = (list: AdoTreeNode[]) => {
    list.sort(
      (a, b) =>
        typeOrder[a.workItemType] - typeOrder[b.workItemType] || Number(a.id) - Number(b.id),
    )
    list.forEach((node) => sortNodes(node.children))
  }
  sortNodes(roots)
  return roots
}

async function listHierarchyFromAdo(): Promise<AdoTreeNode[]> {
  const wiql =
    "SELECT [System.Id] FROM WorkItems WHERE [System.WorkItemType] IN ('Epic','Feature','User Story') AND [System.TeamProject] = @project ORDER BY [System.Id]"
  const queryResult = await adoJson<{ workItems?: { id: number }[] }>(
    projectBasePath() + '/_apis/wit/wiql?api-version=' + config.ado.apiVersion,
    { method: 'POST', body: JSON.stringify({ query: wiql }) },
  )
  const ids = (queryResult.workItems ?? []).slice(0, 500).map((item) => item.id)
  if (ids.length === 0) return []
  const batch = await adoJson<{ value?: AdoWorkItem[] }>(
    projectBasePath() +
      '/_apis/wit/workitems?ids=' +
      ids.join(',') +
      '&$expand=relations&api-version=' +
      config.ado.apiVersion,
  )
  return buildTree(batch.value ?? [])
}

interface AdoCommentPage {
  comments?: { text?: string; createdDate?: string; createdBy?: { displayName?: string } }[]
  continuationToken?: string
}

async function fetchStoryComments(workItemId: string) {
  const comments: StoryDesign['comments'] = []
  let continuationToken: string | undefined
  // Comments API is preview and pageable via continuation tokens; cap pages for v1.
  for (let page = 0; page < 10; page++) {
    const tokenParam = continuationToken
      ? '&continuationToken=' + encodeURIComponent(continuationToken)
      : ''
    const result = await adoJson<AdoCommentPage>(
      projectBasePath() +
        '/_apis/wit/workItems/' +
        workItemId +
        '/comments?$top=100' +
        tokenParam +
        '&api-version=7.1-preview.4',
    )
    for (const comment of result.comments ?? []) {
      comments.push({
        author: comment.createdBy?.displayName ?? 'Unknown',
        text: htmlToText(comment.text ?? ''),
        createdAt: comment.createdDate ?? '',
      })
    }
    if (!result.continuationToken) break
    continuationToken = result.continuationToken
  }
  return comments
}

async function fetchParentTitles(
  workItemId: string,
): Promise<{ epicTitle: string | null; featureTitle: string | null }> {
  let epicTitle: string | null = null
  let featureTitle: string | null = null
  let currentId: string | null = workItemId
  for (let level = 0; level < 2 && currentId; level++) {
    const item = await adoJson<AdoWorkItem>(
      projectBasePath() +
        '/_apis/wit/workitems/' +
        currentId +
        '?$expand=relations&api-version=' +
        config.ado.apiVersion,
    ).catch(() => null)
    if (!item) break
    const parentId = parentIdFromRelations(item)
    if (!parentId) break
    const parent = await adoJson<AdoWorkItem>(
      projectBasePath() +
        '/_apis/wit/workitems/' +
        parentId +
        '?api-version=' +
        config.ado.apiVersion,
    ).catch(() => null)
    if (!parent) break
    const parentType = fieldText(parent, 'System.WorkItemType')
    const parentTitle = fieldText(parent, 'System.Title') || null
    if (parentType === 'Feature') featureTitle = parentTitle
    if (parentType === 'Epic') epicTitle = parentTitle
    currentId = parentId
  }
  return { epicTitle, featureTitle }
}

async function getStoryDesignFromAdo(id: string): Promise<StoryDesign | null> {
  const item = await adoJson<AdoWorkItem>(
    projectBasePath() +
      '/_apis/wit/workitems/' +
      id +
      '?$expand=all&api-version=' +
      config.ado.apiVersion,
  )
  const workItemType = fieldText(item, 'System.WorkItemType') as AdoWorkItemType
  if (workItemType !== 'User Story') return null

  const attachmentRelations = (item.relations ?? []).filter(
    (relation) => relation.rel === 'System.AttachedFile',
  )
  const attachments = await Promise.all(
    attachmentRelations.map(async (relation) => {
      const attachmentId = relation.attributes?.id ?? ''
      const fileName = relation.attributes?.name ?? 'attachment'
      const downloadPath =
        projectBasePath() +
        '/_apis/wit/attachments/' +
        encodeURIComponent(attachmentId) +
        '?fileName=' +
        encodeURIComponent(fileName) +
        '&download=true&api-version=' +
        config.ado.apiVersion
      try {
        const response = await adoFetch(downloadPath)
        if (!response.ok) throw new Error('download failed')
        const buffer = Buffer.from(await response.arrayBuffer())
        const extracted = await extractAttachmentText(
          buffer,
          fileName,
          config.ado.attachmentMaxChars,
        )
        return {
          id: attachmentId,
          fileName,
          sizeBytes: buffer.length,
          extractedText: extracted.text,
          truncated: extracted.truncated,
          ...(extracted.note ? { note: extracted.note } : {}),
        }
      } catch {
        return {
          id: attachmentId,
          fileName,
          sizeBytes: 0,
          extractedText: '',
          truncated: false,
          note: 'Could not download or read this attachment.',
        }
      }
    }),
  )

  const [comments, parents] = await Promise.all([fetchStoryComments(id), fetchParentTitles(id)])
  return {
    source: 'ado',
    id: String(item.id),
    title: fieldText(item, 'System.Title'),
    workItemType,
    state: fieldText(item, 'System.State'),
    epicTitle: parents.epicTitle,
    featureTitle: parents.featureTitle,
    descriptionText: htmlToText(fieldText(item, 'System.Description')),
    acceptanceCriteriaText: htmlToText(fieldText(item, 'Microsoft.VSTS.Common.AcceptanceCriteria')),
    comments,
    attachments,
  }
}

export async function getHierarchy(): Promise<{ source: 'demo' | 'ado'; epics: AdoTreeNode[] }> {
  if (!isAdoConfigured()) return { source: 'demo', epics: getDemoHierarchy() }
  return { source: 'ado', epics: await listHierarchyFromAdo() }
}

export async function getStoryDesign(id: string): Promise<StoryDesign | null> {
  if (!isAdoConfigured()) return getDemoStoryDesign(id)
  return getStoryDesignFromAdo(id)
}
