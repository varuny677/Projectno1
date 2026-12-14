export type AdoWorkItemType = 'Epic' | 'Feature' | 'User Story'
export type AdoSource = 'demo' | 'ado'

export interface AdoTreeNode {
  id: string
  workItemType: AdoWorkItemType
  title: string
  state: string
  parentId: string | null
  children: AdoTreeNode[]
}

export interface StoryComment {
  author: string
  text: string
  createdAt: string
}

export interface StoryAttachment {
  id: string
  fileName: string
  sizeBytes: number
  extractedText: string
  truncated: boolean
  note?: string
}

export interface StoryDesign {
  source: AdoSource
  id: string
  title: string
  workItemType: AdoWorkItemType
  state: string
  epicTitle: string | null
  featureTitle: string | null
  descriptionText: string
  acceptanceCriteriaText: string
  comments: StoryComment[]
  attachments: StoryAttachment[]
}
