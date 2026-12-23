export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface OcrEntity {
  id: string
  text: string
  boxes: Box[]
  confidence: number
  order: number
}

export type EntityType = 'header' | 'label' | 'value' | 'other'

export interface Entity extends Omit<OcrEntity, 'confidence'> {
  type: EntityType
  confidence: number | null
  score: number | null
  provenance?: 'manual'
  originalType?: EntityType
  correctedText?: string
  reviewed: boolean
}

export interface Link {
  labelId: string
  valueId: string
  score: number | null
  uncertain: boolean
  reviewed: boolean
}

export interface Graph {
  name: string
  width: number
  height: number
  entities: Entity[]
  links: Link[]
  originalLinks?: Link[]
}
