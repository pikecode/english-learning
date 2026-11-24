import assert from 'node:assert/strict';
export function validateParkReadingMap(data) {
const diagram = data.diagram;
const nodes = new Map(diagram.nodes.map(node => [node.id, node]));
const edges = new Map(diagram.edges.map(edge => [edge.id, edge]));
assert.equal(nodes.size, diagram.nodes.length);
assert.equal(edges.size, diagram.edges.length);
for (const edge of edges.values()) {
  assert.ok(nodes.has(edge.from) && nodes.has(edge.to) && edge.from !== edge.to, 'Invalid reading map edge');
  assert.ok(Number.isInteger(edge.minutes) && edge.minutes > 0);
}
const minutes = time => {
  assert.match(time, /^\d{2}:\d{2}$/);
  const [hours, mins] = time.split(':').map(Number);
  assert.ok(hours < 24 && mins < 60);
  return hours * 60 + mins;
};
for (const closure of diagram.closures) { assert.ok(edges.has(closure.edgeId)); minutes(closure.fromTime); }
for (const place of data.places) {
  assert.ok(nodes.has(place.nodeId));
  assert.ok(minutes(place.opens) < minutes(place.closes));
  if (place.lastEntry) assert.ok(minutes(place.lastEntry) >= minutes(place.opens) && minutes(place.lastEntry) <= minutes(place.closes));
}
for (const question of data.questions) {
  assert.ok(Number.isInteger(question.answer) && question.answer >= 0 && question.answer < question.choices.length);
  assert.equal(question.choices.length, question.choiceTranslations.length);
  assert.ok((question.evidenceEdges ?? []).every(id => edges.has(id)));
  assert.ok((question.evidencePlaces ?? []).every(id => data.places.some(place => place.nodeId === id)));
  assert.ok((question.evidenceClosures ?? []).every(id => diagram.closures.some(closure => closure.edgeId === id)));
}
function shortestPath(start, target, departure) {
  const queue = [{ node: start, at: departure, path: [start] }], visited = new Set();
  while (queue.length) {
    queue.sort((a, b) => a.at - b.at);
    const current = queue.shift();
    if (visited.has(current.node)) continue;
    visited.add(current.node);
    if (current.node === target) return { ...current, duration: current.at - departure };
    for (const edge of edges.values()) {
      const next = edge.from === current.node ? edge.to : edge.to === current.node ? edge.from : null;
      if (!next || diagram.closures.some(closure => closure.edgeId === edge.id && current.at >= minutes(closure.fromTime))) continue;
      queue.push({ node: next, at: current.at + edge.minutes, path: [...current.path, next] });
    }
  }
  throw Error('No valid route');
}
const morning = shortestPath('gate', 'museum', minutes('09:50'));
assert.equal(morning.at, minutes('10:00'));
const morningQuestion = data.questions.find(question => question.id.endsWith('morning-route'));
assert.ok(morningQuestion.question.includes('9:50') && morningQuestion.question.includes('10:00'), 'Reading map question time mismatch');
assert.equal(morningQuestion.choices[morningQuestion.answer], morning.path.map(id => nodes.get(id).label).join(' to ') + '.', 'Reading map answer invalid');
const late = shortestPath('gate', 'museum', minutes('11:10'));
const lateQuestion = data.questions.find(question => question.id.endsWith('after-closure'));
assert.ok(lateQuestion.question.includes('11:10'), 'Reading map question time mismatch');
assert.equal(lateQuestion.choices[lateQuestion.answer], `Via the ${nodes.get(late.path[1]).label}, in ${late.duration} minutes.`);
const museum = data.places.find(place => place.nodeId === 'museum');
assert.ok(minutes('15:40') > minutes(museum.lastEntry) && minutes('15:40') < minutes(museum.closes));
const entryQuestion = data.questions.find(question => question.id.endsWith('last-entry'));
assert.ok(entryQuestion.question.includes('15:40'), 'Reading map question time mismatch');
assert.equal(entryQuestion.choices[entryQuestion.answer], `No, because the last entry is at ${museum.lastEntry}.`);

}
