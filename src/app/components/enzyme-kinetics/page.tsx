"use client"

import * as React from "react"
import { EnzymeKinetics, type KineticsFocus } from "@/registry/nelumbo/ui/enzyme-kinetics"
import { Code, PageHeader, Preview, PropsTable, Section } from "@/components/docs/primitives"
import { TREATED, UNTREATED } from "./data"

const puromycin = [
  { name: "Treated", points: TREATED },
  { name: "Untreated", points: UNTREATED },
]

export default function EnzymeKineticsPage() {
  const [focus, setFocus] = React.useState<KineticsFocus>(null)
  return (
    <>
      <PageHeader eyebrow="Component 156" title="Enzyme Kinetics">
        Initial velocity against substrate with a Michaelis–Menten curve through each series, Vmax and Km marked, or the same fit as a Lineweaver–Burk
        double reciprocal.
      </PageHeader>

      <Section title="Install">
        <Code>{`npx shadcn@latest add @nelumbo/enzyme-kinetics`}</Code>
      </Section>

      <Section
        title="Puromycin"
        description="Real: reaction velocity against substrate in cells treated with puromycin and untreated (Treloar 1974, the Puromycin set in R). The fits match R's nls: treated Vmax 212.7 and Km 0.0641, untreated 160.3 and 0.0477. Switch to Lineweaver–Burk to see the same fits as lines meeting the axis at −1/Km. Point at a dot or a chip; focus the plot and use the arrows."
      >
        <Preview className="block">
          <EnzymeKinetics series={puromycin} substrateLabel="Substrate (ppm)" velocityLabel="Velocity (counts/min²)" selectable onActiveChange={setFocus} />
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">
            {focus ? `${focus.series} at ${focus.substrate} ppm: ${focus.velocity} measured, ${focus.fitted.toFixed(1)} fitted` : "Nothing in focus"}
          </p>
        </Preview>
      </Section>

      <Section title="Double reciprocal only" description="The treated cells alone, held in the Lineweaver–Burk view without the pills.">
        <Preview className="block">
          <EnzymeKinetics series={[{ name: "Treated", points: TREATED, color: "green" }]} view="lineweaver-burk" switcher={false} substrateLabel="Substrate" velocityLabel="Velocity" height={300} />
        </Preview>
      </Section>

      <Section title="Usage">
        <Code>{`<EnzymeKinetics series={[{ name: "Treated", points: [[0.02, 76], [0.06, 97], [0.11, 123]] }]} substrateLabel="Substrate (ppm)" />`}</Code>
        <p className="mt-2 text-sm text-muted-foreground">fitMichaelisMenten(points) returns vmax, km and the residual sum of squares; michaelisMenten(s, fit) evaluates it.</p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            ["series", "{ name, points: [substrate, velocity][], color?, fit? }[]", "", "A fit is computed unless given."],
            ["substrateLabel / velocityLabel", "string", "\"Substrate\", \"Velocity\"", "Axis captions."],
            ["view / defaultView / onViewChange", "\"michaelis-menten\" | \"lineweaver-burk\"", "\"michaelis-menten\"", "Controlled or not."],
            ["switcher", "boolean", "true", "The view pills above the plot."],
            ["height / legend", "number, boolean", "360, true", ""],
            ["selectable / onActiveChange", "boolean, (point | null) => void", "false", "Arrows walk the measurements by substrate."],
            ["Helpers", "fitMichaelisMenten, michaelisMenten", "", "Nonlinear least squares, as R's nls."],
          ]}
        />
      </Section>
    </>
  )
}
