import { useEffect, useId, useState } from "react";
import type { KPatternData } from "cubing/kpuzzle";
import { Alg } from "cubing/alg";
import { validateNotation } from "./notation";
import { rotationToBottom, type CrossColor } from "./cross-color";

export type DiagramStage = "F2L" | "OLL" | "PLL";

// Cubing.js 3×3 piece order. Each entry gives the solved sticker colors in orientation order.
const colors = {
  CORNERS: ["YRG", "YBR", "YOB", "YGO", "WGR", "WOG", "WBO", "WRB"],
  EDGES: ["YG", "YR", "YB", "YO", "WG", "WR", "WB", "WO", "GR", "GO", "BR", "BO"],
  CENTERS: ["Y", "O", "G", "R", "B", "W"],
};
const palette: Record<string, string> = {
  Y: "#ffda45", W: "#f4f4f5", O: "#ff8c43", G: "#44c280", R: "#eb565d", B: "#568dff",
};
type Facelet = [keyof typeof colors, number, number];
const corner = (position: number, orientation = 0): Facelet => ["CORNERS", position, orientation];
const edge = (position: number, orientation = 0): Facelet => ["EDGES", position, orientation];
const center = (position: number): Facelet => ["CENTERS", position, 0];

const top = [corner(2), edge(2), corner(1), edge(3), center(0), edge(1), corner(3), edge(0), corner(0)];
const front = [
  corner(3, 1), edge(0, 1), corner(0, 2), edge(9), center(2), edge(8), corner(5, 2), edge(4, 1), corner(4, 1),
];
const right = [
  corner(0, 1), edge(1, 1), corner(1, 2), edge(8, 1), center(3), edge(10, 1), corner(4, 2), edge(5, 1), corner(7, 1),
];
const strips = [
  [corner(2, 2), edge(2, 1), corner(1, 1)],
  front.slice(0, 3),
  [corner(2, 1), edge(3, 1), corner(3, 2)],
  right.slice(0, 3).reverse(),
];

const oppositeColor: Record<CrossColor, CrossColor> = {
  white: "yellow", yellow: "white", green: "blue", blue: "green", red: "orange", orange: "red",
};

function f2lTargets(crossColor: CrossColor) {
  const cornerPiece = colors.CORNERS.findIndex((piece) => piece.includes(crossColor[0].toUpperCase()));
  const cornerColors = colors.CORNERS[cornerPiece];
  const edgePiece = colors.EDGES.findIndex((piece) => piece.includes(crossColor[0].toUpperCase()) &&
    [...piece].some((color) => color !== crossColor[0].toUpperCase() && cornerColors.includes(color)));
  return { cornerPiece, edgePiece };
}

function stickerColor(pattern: KPatternData, stage: DiagramStage, crossColor: CrossColor, [orbit, index, face]: Facelet) {
  const { pieces, orientation } = pattern[orbit];
  const piece = pieces[index];
  const solvedColors = colors[orbit][piece];
  const color = solvedColors[(face - orientation[index] + solvedColors.length) % solvedColors.length];
  if (stage === "OLL") return color === oppositeColor[crossColor][0].toUpperCase() ? palette[color] : "var(--diagram-muted)";
  if (stage === "F2L") {
    const { cornerPiece, edgePiece } = f2lTargets(crossColor);
    const relevant = orbit === "CORNERS" ? piece === cornerPiece : orbit === "EDGES" ? piece === edgePiece : index !== 0;
    if (!relevant) return "var(--diagram-muted)";
  }
  return palette[color];
}

type Point = [number, number];

function isometricPoints(index: number, [x, y]: Point, [ux, uy]: Point, [vx, vy]: Point) {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return [[.06, .06], [.94, .06], [.94, .94], [.06, .94]].map(([u, v]) =>
    `${x + (col + u) * ux + (row + v) * vx},${y + (col + u) * uy + (row + v) * vy}`,
  ).join(" ");
}

const isometricFaces: { facelets: Facelet[]; origin: Point; across: Point; down: Point }[] = [
  { facelets: top, origin: [56, 6], across: [16, 8], down: [-16, 8] },
  { facelets: front, origin: [8, 30], across: [16, 8], down: [0, 14] },
  { facelets: right, origin: [56, 54], across: [16, -8], down: [0, 14] },
];

const pllLocations: Record<"CORNERS" | "EDGES", Point[]> = {
  CORNERS: [[78, 78], [78, 38], [38, 38], [38, 78]],
  EDGES: [[58, 78], [78, 58], [58, 38], [38, 58]],
};

function PllArrows({ pattern }: { pattern: KPatternData }) {
  const id = useId();
  return <g>
    <defs>
      <marker id={id} viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M0 0 6 3 0 6 1.5 3Z" fill="#222437" />
      </marker>
    </defs>
    {(["CORNERS", "EDGES"] as const).flatMap((orbit) => {
      const { pieces } = pattern[orbit];
      return pllLocations[orbit].map(([x, y], index) => {
        const target = pieces[index];
        if (target === index || target > 3) return null;
        const swap = pieces[target] === index;
        if (swap && target < index) return null;
        const [tx, ty] = pllLocations[orbit][target];
        const length = Math.hypot(tx - x, ty - y);
        const dx = (tx - x) * 5 / length;
        const dy = (ty - y) * 5 / length;
        return <line key={`${orbit}-${index}`} x1={x + dx} y1={y + dy} x2={tx - dx} y2={ty - dy}
          stroke="#222437" strokeWidth="2" markerEnd={`url(#${id})`} markerStart={swap ? `url(#${id})` : undefined} />;
      });
    })}
  </g>;
}

export function CaseDiagram({ stage, notation, name, crossColor }: {
  stage: DiagramStage; notation: string; name: string; crossColor: CrossColor;
}) {
  const [loaded, setLoaded] = useState<{ notation: string; crossColor: CrossColor; pattern: KPatternData }>();
  const pattern = loaded?.notation === notation && loaded.crossColor === crossColor ? loaded.pattern : undefined;
  useEffect(() => {
    let active = true;
    void validateNotation(notation, "3x3x3").then((result) => {
      if (active && result) {
        const rotation = rotationToBottom(crossColor, "white");
        const setup = [rotation, result.alg.invert().toString()].filter(Boolean).join(" ");
        setLoaded({ notation, crossColor,
          pattern: result.kpuzzle.defaultPattern().applyAlg(Alg.fromString(setup)).patternData });
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, [notation, crossColor]);
  return <span className="case-diagram">{pattern && (stage === "F2L"
    ? <svg viewBox="0 0 112 102" role="img" aria-label={`Recognition diagram for ${name}`}>
      {isometricFaces.flatMap(({ facelets, origin, across, down }, face) => facelets.map((facelet, index) =>
        <polygon key={face * 9 + index} points={isometricPoints(index, origin, across, down)}
          fill={stickerColor(pattern, stage, crossColor, facelet)} />,
      ))}
    </svg>
    : <svg viewBox="14 14 88 88" role="img" aria-label={`Recognition diagram for ${name}`}>
      {top.map((facelet, index) => <rect key={index} x={29 + index % 3 * 20} y={29 + Math.floor(index / 3) * 20}
        width={18} height={18} rx={2} fill={stickerColor(pattern, stage, crossColor, facelet)} />)}
      {strips.flatMap((facelets, side) => facelets.map((facelet, index) => {
        const vertical = side >= 2;
        const start = side % 2 === 0 ? 20 : 90;
        const offset = 29 + index * 20;
        return <rect key={side * 3 + index} x={vertical ? start : offset} y={vertical ? offset : start}
          width={vertical ? 6 : 18} height={vertical ? 18 : 6} rx={1} fill={stickerColor(pattern, stage, crossColor, facelet)} />;
      }))}
      {stage === "PLL" && <PllArrows pattern={pattern} />}
    </svg>)}</span>;
}
