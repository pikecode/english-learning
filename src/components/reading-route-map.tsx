import { useId } from "react";
import type { ReadingText } from "../modules/learning/reading";
export default function ReadingRouteMap({ text }: { text: ReadingText }) {
  const id = useId();
  const map = text.routeMap!;
  const nodes = new Map(map.diagram.nodes.map(node => [node.id, node]));
  const description = map.diagram.edges.map(edge => text.sentences[edge.evidenceSentence].en).join(" ");
  return <div className="reading-route-map">
    <p lang="en">Walking routes · minutes on foot</p>
    <svg viewBox="0 0 280 220" role="img" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}>
      <title id={`${id}-title`}>Park walking routes</title>
      <desc id={`${id}-description`}>{description} {map.noteSentences.map(index => text.sentences[index].en).join(" ")}</desc>
      {map.diagram.edges.map(edge => {
        const from = nodes.get(edge.from)!, to = nodes.get(edge.to)!;
        const vertical = from.x === to.x;
        const x = (from.x + to.x) / 2 + (vertical ? from.x < 140 ? -22 : 22 : 0);
        const y = (from.y + to.y) / 2 + (vertical ? 5 : -10);
        const closes = map.diagram.closures.some(closure => closure.edgeId === edge.id);
        return <g key={edge.id} aria-hidden="true"><line x1={from.x} y1={from.y} x2={to.x} y2={to.y} className={closes ? "route-timed" : ""} /><rect x={x-23} y={y-15} width={46} height={21} rx={5} /><text x={x} y={y} textAnchor="middle">{edge.minutes} min</text></g>;
      })}
      {map.diagram.nodes.map(node => <g key={node.id} aria-hidden="true"><circle cx={node.x} cy={node.y} r={6} /><text x={node.x} y={node.y < 110 ? node.y-14 : node.y+27} textAnchor="middle" className="route-place">{node.label}</text></g>)}
    </svg>
    <div className="reading-route-table"><table lang="en"><caption>Opening times</caption><thead><tr><th scope="col">Place</th><th scope="col">Open</th><th scope="col">Close</th><th scope="col">Last entry</th></tr></thead><tbody>{map.places.map(place => <tr key={place.nodeId}><th scope="row">{nodes.get(place.nodeId)!.label}</th><td>{place.opens}</td><td>{place.closes}</td><td>{place.lastEntry ?? "—"}</td></tr>)}</tbody></table></div>
    {map.noteSentences.map(index => <p key={index} lang="en">{text.sentences[index].en}</p>)}
    <details className="reading-map-text"><summary lang="en">Read the map and table as text</summary><ol>{text.sentences.map(sentence => <li key={sentence.en} lang="en">{sentence.en}</li>)}</ol></details>
  </div>;
}
