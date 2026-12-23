import type { ChallengeForm } from './challenge-fixtures'

// Authored independently of the model experiment. This suite is for final evaluation only.
const forms = [
  ['Wildlife observation log', 'Survey volunteer', 'Survey perimeter', 'Observation start', 'Field notes', 'Call station'],
  ['Arts council supply request', 'Requesting artist', 'Pickup counter', 'Collect before', 'Supply bundle', 'Account'],
  ['Library accessibility booking', 'Reader name', 'Reading station', 'Reservation time', 'Requested aids', 'Staff contact'],
  ['Community kiln schedule', 'Studio member', 'Firing room', 'Delivery window', 'Materials', 'Backup date'],
  ['Recreation class transfer', 'Participant', 'Destination group', 'Effective date', 'Equipment needed', 'Approval desk'],
  ['Workshop key register', 'Contact', 'Collection point', 'Return time', 'Keys issued', 'Contact'],
] as const
const people = ['Dana Ash', 'Hillside Players', 'Ellis Finch', 'Riverlight Studio', 'Mika Snow', 'Osprey Youth Club']
const rooms = ['Northern overlook', 'Box office west', 'Reading bay 4', 'Unit D', 'Beginner cohort', 'South reception']
const subjects = ['Range card', 'Drawing board', 'Page magnifier', 'Glaze sample', 'Foam mat', 'Side door key']
const scans: ChallengeForm['scan'][] = ['skew', 'gradient', 'compressed', 'low-resolution', 'mixed', 'clean']
const fonts = ['Georgia', 'Cambria', 'Tahoma']

export const competitionForms: ChallengeForm[] = forms.flatMap(([title, ...labels], index) =>
  [0, 1].map(variant => ({
    id: 'final-' + (index * 2 + variant + 1),
    title,
    notice: 'Practice copy for the coordinator',
    footer: 'Fictional form    •    Desk copy ' + (index + 21),
    font: fonts[(index + variant) % fonts.length],
    style: variant ? 'cards' : index % 2 ? 'stacked' : 'rows',
    scan: scans[(index * 2 + variant * 3) % scans.length],
    rows: [
      { label: labels[0] + (variant ? ':' : ''), values: [people[index]] },
      { label: labels[1], values: [rooms[index]] },
      { label: labels[2] + ':', values: [variant ? 'Mon 11:10 AM' : '24 March 2027'] },
      { label: labels[3], values: [subjects[index], ...(variant ? ['Storage pouch'] : [])] },
      { label: labels[4], values: !variant || index === 5 ? [] : ['Coordinator desk'] },
    ],
  })),
)
