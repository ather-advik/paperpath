import { displayText, entityNeedsReview, fields } from '../evidence'
import type { Entity, Graph } from '../types'

export function reviewGroups(graph: Graph) {
  const entities = new Map(graph.entities.map(entity => [entity.id, entity]))
  const linked = new Set(graph.links.map(link => link.valueId))
  const linkedRows = graph.links.flatMap(link => {
    const label = entities.get(link.labelId)
    const value = entities.get(link.valueId)
    if (!label || !value || !displayText(value).trim()) return []
    return [{ id: value.id, name: displayText(label) + ' → ' + displayText(value), tentative: link.uncertain && !link.reviewed }]
  })
  const items = (entities: Entity[]) => entities.map(entity => ({ id: entity.id, name: displayText(entity) || '(empty region)' }))
  return [
    { key: 'tentative', name: 'Tentative links', items: linkedRows.filter(row => row.tentative) },
    { key: 'missing', name: 'Labels without a value', items: items(fields(graph).filter(field => !field.values.some(value => displayText(value).trim())).map(field => field.label)) },
    { key: 'unlinked', name: 'Unlinked values', items: items(graph.entities.filter(entity => entity.type === 'value' && !linked.has(entity.id))) },
    { key: 'reading', name: 'Text or role to check', items: items(graph.entities.filter(entityNeedsReview)) },
    { key: 'manual', name: 'Manual regions', items: items(graph.entities.filter(entity => entity.provenance === 'manual')) },
    { key: 'accepted', name: 'Accepted links', items: linkedRows.filter(row => !row.tentative) },
  ]
}

export function Completeness({ groups, filter, onFilter, selected, onSelect }: {
  groups: ReturnType<typeof reviewGroups>
  filter: string
  onFilter: (value: string) => void
  selected?: string
  onSelect: (id: string) => void
}) {
  const current = groups.find(group => group.key === filter)
  return <section aria-label="Document completeness review" className="completeness">
    <p className="muted">Counts reflect this extraction. Accepted links include model-accepted and reviewer-confirmed links. A label without a value may be blank in the original.</p>
    <div className="queue" role="group" aria-label="Review categories">
      {groups.map(group => <button key={group.key} type="button" aria-pressed={filter === group.key}
        onClick={() => onFilter(group.key)}>{group.name} <strong>{group.items.length}</strong></button>)}
    </div>
    {current && (current.items.length > 0
      ? <ul className="queue" aria-label={current.name}>
        {current.items.map(item => <li key={item.id}><button type="button" aria-label={'Review: ' + item.name}
          aria-pressed={selected === item.id} onClick={() => onSelect(item.id)}>{item.name}</button></li>)}
      </ul>
      : <p className="muted" role="status">No items in this category.</p>)}
  </section>
}

export function nearbyLabels(graph: Graph, entity: Entity): Entity[] {
  const value = entity.boxes[0]
  if (!value) return []
  return graph.entities.flatMap(label => {
    const box = label.boxes[0]
    if (label.type !== 'label' || label.id === entity.id || !box) return []
    const dx = (value.x - box.x) / graph.width
    const dy = (value.y - box.y) / graph.height
    const beside = dx > 0 && dx < .75 && Math.abs(dy) < .035
    const below = dy > 0 && dy < .15 && Math.abs(dx) < .16
    return beside || below ? [{ label, distance: beside ? Math.abs(dy) * 6 + dx / 3 : dy + Math.abs(dx) * 3 }] : []
  }).sort((a, b) => a.distance - b.distance).slice(0, 3).map(item => item.label)
}
