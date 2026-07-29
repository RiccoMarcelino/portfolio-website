/**
 * Explain — the "why is this taking so long" card. Heading decodes fast, body
 * decodes underneath it a beat later. This is where the actual answer lives.
 */

import type { Explainer } from "./copy"
import ScrambleText from "./text/ScrambleText"

export default function Explain({ item }: { item: Explainer }) {
  return (
    <div className="ex-root" key={item.heading}>
      <div className="ex-rule" />
      <ScrambleText text={item.heading} speed={22} className="ex-heading" />
      <ScrambleText
        text={item.body}
        delay={0.45}
        speed={95}
        className="ex-body"
      />
    </div>
  )
}
