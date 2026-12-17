// Node types arrive with @types/jest; only this test reads a file, so they stay out of tsconfig.
/// <reference types="node" />
import { readFileSync } from "fs";
import { join } from "path";

import { ballots } from "./ballots";

// The report card table of docs/SPEC.md (S10): the real data of the 27/11 experiment.
function specReportCard() {
  const spec = readFileSync(join(__dirname, "../docs/SPEC.md"), "utf8");
  const section = spec.split("## Pagella dei candidati")[1].split("\n## ")[0];
  const rows = section
    .split("\n")
    .filter((line) => line.startsWith("|") && !line.startsWith("|---"))
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
  const [header, ...body] = rows;
  const value = (cell: string) =>
    cell === "✓" ? true : cell === "✗" ? false : Number(cell);
  return {
    candidates: header.slice(1),
    rows: body.map(([label, ...cells]) => ({
      label,
      values: cells.map(value),
    })),
  };
}

describe("candidates ballot", () => {
  it("has one option per candidate of the SPEC report card", () => {
    const ballot = ballots.candidates;

    expect(ballot?.options.map((o) => o.id)).toEqual([
      "candidate_1",
      "candidate_2",
    ]);
    expect(ballot?.options.map((o) => o.label)).toEqual(
      specReportCard().candidates,
    );
  });

  it("gives every candidate the six rows of the SPEC report card, with its real values", () => {
    const options = ballots.candidates?.options ?? [];
    const { rows } = specReportCard();

    expect(rows).toHaveLength(6);
    expect(
      rows.map(({ label }, i) => ({
        label: options[0].card?.[i].label,
        values: options.map((o) => o.card?.[i].value),
      })),
    ).toEqual(rows);
    options.forEach((o) =>
      expect(o.card?.map((r) => r.label)).toEqual(rows.map((r) => r.label)),
    );
  });
});
