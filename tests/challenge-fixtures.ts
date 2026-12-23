import type { Box, EntityType } from '../src/types'

export interface ChallengeRow {
  label: string
  values: string[]
}

export interface ChallengeForm {
  id: string
  title: string
  notice: string
  footer: string
  font: string
  style: 'rows' | 'stacked' | 'cards'
  scan: 'clean' | 'skew' | 'compressed' | 'gradient' | 'low-resolution' | 'mixed'
  rows: ChallengeRow[]
}

export interface ChallengeEntity {
  id: string
  type: EntityType
  text: string
  boxes: Box[]
}

export interface ChallengeTruth {
  id: string
  style: ChallengeForm['style']
  scan: ChallengeForm['scan']
  width: number
  height: number
  entities: ChallengeEntity[]
  links: [string, string][]
}

const subjects = [
  { title: 'RIVER OUTREACH DESK', notice: 'Community handover ticket', labels: ['Desk operator', 'District', 'Check in time', 'Outgoing bundle', 'Backup desk'] },
  { title: 'Lantern lending counter', notice: 'Loan stub for the return tray', labels: ['Borrowing club', 'Collection room', 'Due before', 'Lamp set', 'Receipt copy'] },
  { title: 'SWITCHBOARD RELAY NOTE', notice: 'Call record for the next shift', labels: ['Caller', 'Office', 'Callback window', 'Transfer notes', 'Supervisor'] },
  { title: 'Exhibit setup receipt', notice: 'Copy for the evening assembly', labels: ['Floor lead', 'Gallery', 'Delivery window', 'Crate contents', 'Seal number'] },
  { title: 'COURTYARD PARKING SLIP', notice: 'Visitor space allocation', labels: ['Visitor name', 'Pickup point', 'Valid until', 'Permit notes', 'Lot zone'] },
  { title: 'Cooperative work order', notice: 'Workshop intake record', labels: ['Organizer', 'Service shop', 'Bench time', 'Replace items', 'Reference'] },
  { title: 'VOLUNTEER SHIFT CONFIRMATION', notice: 'Copy for the welcome desk', labels: ['Team member', 'Group', 'Handover at', 'Assigned duties', 'Secondary group'] },
  { title: 'Neighborhood seed exchange', notice: 'Donation shelf record', labels: ['Contributor', 'Association', 'Drop off at', 'Seed packets', 'Alternate shelf'] },
  { title: 'STUDIO RESET CHECKLIST', notice: 'Before the next session', labels: ['Duty person', 'Site', 'Completed at', 'Restocked items', 'Next person'] },
  { title: 'Community room release', notice: 'Keep this copy by the door', labels: ['Member', 'Space', 'Closing time', 'Return items', 'Emergency contact'] },
]

const names = ['Morgan Reed', 'North Harbor Assembly', 'Robin Vale', 'Elm Street Group', 'Cedar Wren', 'Winter Lee']
const sites = ['Crescent Annex', 'Union Kite Room', 'Field House East', 'Amber Quay', 'Fairbank Studio', 'Birch Hall']
const windows = ['Tue 10:45 AM', 'Fri 2:20 PM', 'Mon 9:15 AM', 'Evening 6:30', 'Before noon', 'Sat 11:50 AM']
const bundles = [
  ['Two blue flags', 'Folded stand'], ['Amber lantern', 'Spare brass clip'], ['East gate receipt', 'Routing sheet'],
  ['Two cloth wraps', 'Cardboard supports'], ['Window tag', 'Visitor card'], ['New felt pads', 'Long shelf pin'],
  ['Door tally', 'Refreshment duty'], ['Three bean envelopes', 'City pea mix'], ['Dry wipes', 'Brush tray'],
  ['Brass key cover', 'Storage token'],
]
const styles: ChallengeForm['style'][] = ['rows', 'stacked', 'cards']
const scans: ChallengeForm['scan'][] = ['clean', 'skew', 'compressed', 'gradient', 'low-resolution', 'mixed']
const fonts = ['Arial', 'Georgia', 'Verdana']

export const challengeForms: ChallengeForm[] = subjects.flatMap((subject, family) =>
  styles.map((style, variant) => {
    const serial = family * styles.length + variant
    const labels = subject.labels.map((label, row) =>
      (row + variant) % 3 === 0 ? label + ':' : label,
    )
    if (variant === 2) labels[4] = labels[1]
    return {
      id: 'challenge-' + String(serial + 1).padStart(2, '0'),
      title: subject.title,
      notice: subject.notice,
      footer: 'Fictional desk record   /   Copy ' + (family + 2) + '-' + (variant + 1),
      style,
      scan: scans[(family + variant * 2) % scans.length],
      font: fonts[(family + variant) % fonts.length],
      rows: [
        { label: labels[0], values: [names[(family + variant) % names.length]] },
        { label: labels[1], values: [sites[(family * 2 + variant) % sites.length]] },
        { label: labels[2], values: [windows[(family + variant * 2) % windows.length]] },
        { label: labels[3], values: variant === 1 ? bundles[family].slice(0, 1) : bundles[family] },
        { label: labels[4], values: variant === 0 ? [] : [sites[(family + variant + 3) % sites.length]] },
      ],
    }
  }),
)

// Playwright serializes this function into the browser. The canvas owns both the
// pixels and ground-truth geometry, independently of the OCR implementation.
export function renderChallengeForm(form: ChallengeForm): { image: string; truth: ChallengeTruth } {
  const narrow = form.scan === 'low-resolution'
  const width = narrow ? 620 : 1080
  const height = narrow ? 820 : 1420
  const scale = width / 1080
  const rotation = form.scan === 'skew' ? .025 : form.scan === 'mixed' ? -.018 : 0
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fbfaf5'
  context.fillRect(0, 0, width, height)
  if (form.scan === 'gradient' || form.scan === 'mixed') {
    const light = context.createLinearGradient(0, 0, width, height)
    light.addColorStop(0, '#fdfcf6')
    light.addColorStop(.73, '#ece9e0')
    light.addColorStop(1, '#d9d6cd')
    context.fillStyle = light
    context.fillRect(0, 0, width, height)
  }
  context.scale(scale, scale)
  context.translate(540, 710)
  context.rotate(rotation)
  context.translate(-540, -710)

  const truth: ChallengeTruth = { id: form.id, style: form.style, scan: form.scan, width, height, entities: [], links: [] }
  function text(id: string, value: string, type: EntityType, x: number, baseline: number, size: number, bold = false) {
    context.font = (bold ? 'bold ' : '') + size + 'px "' + form.font + '"'
    context.fillStyle = type === 'header' ? '#1d3239' : '#273038'
    context.fillText(value, x, baseline)
    const metric = context.measureText(value)
    const left = x - metric.actualBoundingBoxLeft
    const right = x + metric.actualBoundingBoxRight
    const top = baseline - metric.actualBoundingBoxAscent
    const bottom = baseline + metric.actualBoundingBoxDescent
    const transform = context.getTransform()
    const points = [[left, top], [right, top], [left, bottom], [right, bottom]].map(
      ([px, py]) => new DOMPoint(px, py).matrixTransform(transform),
    )
    const tx = Math.min(...points.map(point => point.x))
    const ty = Math.min(...points.map(point => point.y))
    const bx = Math.max(...points.map(point => point.x))
    const by = Math.max(...points.map(point => point.y))
    truth.entities.push({ id, type, text: value, boxes: [{ x: tx, y: ty, width: bx - tx, height: by - ty }] })
  }
  function rule(x: number, y: number, length: number) {
    context.strokeStyle = '#c6c8bf'
    context.lineWidth = 2
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x + length, y)
    context.stroke()
  }

  text('title', form.title, 'header', 80, 125, 42, true)
  text('notice', form.notice, 'other', 81, 184, 26)
  rule(80, 218, 920)
  for (const [index, row] of form.rows.entries()) {
    const labelId = 'label-' + index
    const column = index % 2
    const x = form.style === 'cards' ? 80 + column * 478 : 80
    const y = form.style === 'cards' ? 322 + Math.floor(index / 2) * 248 : 325 + index * 165
    const valueX = form.style === 'rows' ? 485 : x + 5
    const lineY = form.style === 'rows' ? y : y + 48
    text(labelId, row.label, 'label', x, y, 30, index % 3 !== 1)
    for (const [valueIndex, value] of row.values.entries()) {
      const valueId = 'value-' + index + '-' + valueIndex
      text(valueId, value, 'value', valueX, lineY + valueIndex * 43, 30)
      truth.links.push([labelId, valueId])
    }
    if (form.style === 'cards') rule(x, y - 62, 409)
    if (form.style === 'rows' || row.values.length === 0) rule(x, y + 105, form.style === 'cards' ? 409 : 920)
  }
  text('footer', form.footer, 'other', 80, 1320, 24)
  // The cards read from left to right, then to the next line. A row's label
  // and values stay semantically associated through the independent link gold.
  const compressed = form.scan === 'compressed' || form.scan === 'mixed'
  return { image: canvas.toDataURL(compressed ? 'image/jpeg' : 'image/png', compressed ? .37 : undefined), truth }
}
