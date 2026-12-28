import React, { useMemo } from "react";

interface Props {
  before: string;
  after: string;
}

interface DiffLine {
  kind: "same" | "del" | "add";
  lineNo: string;
  text: string;
}

export const SecurityDiff: React.FC<Props> = ({ before, after }) => {
  const lines = useMemo<DiffLine[]>(() => {
    const a = before.split("\n");
    const b = after.split("\n");
    const out: DiffLine[] = [];
    const maxLen = Math.max(a.length, b.length);
    let ia = 0;
    let ib = 0;

    while (ia < a.length || ib < b.length) {
      if (ia < a.length && ib < b.length && a[ia] === b[ib]) {
        out.push({ kind: "same", lineNo: `${ib + 1}`, text: a[ia] });
        ia++;
        ib++;
      } else if (ib < b.length && !a.slice(ia, ia + 4).includes(b[ib])) {
        out.push({ kind: "add", lineNo: `+${ib + 1}`, text: b[ib] });
        ib++;
      } else if (ia < a.length && !b.slice(ib, ib + 4).includes(a[ia])) {
        out.push({ kind: "del", lineNo: `-${ia + 1}`, text: a[ia] });
        ia++;
      } else {
        if (ia < a.length) {
          out.push({ kind: "del", lineNo: `-${ia + 1}`, text: a[ia] });
          ia++;
        }
        if (ib < b.length) {
          out.push({ kind: "add", lineNo: `+${ib + 1}`, text: b[ib] });
          ib++;
        }
      }
      if (out.length > maxLen + 80) break;
    }
    return out;
  }, [before, after]);

  const added = lines.filter((l) => l.kind === "add").length;
  const deleted = lines.filter((l) => l.kind === "del").length;

  return (
    <div className="diff-shell">
      <div className="diff-header mono">
        <span>Unified Security Patch Diff</span>
        <span>
          <span style={{ color: "#fda4af" }}>-{deleted}</span>{" "}
          <span style={{ color: "#6ee7b7" }}>+{added}</span>
        </span>
      </div>
      <div className="diff-body mono">
        {lines.map((l, idx) => (
          <div key={idx} className={`diff-line diff-${l.kind}`}>
            <span className="diff-ln">{l.lineNo}</span>
            <span className="diff-sign">{l.kind === "add" ? "+" : l.kind === "del" ? "-" : " "}</span>
            <span className="diff-txt">{l.text || " "}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
