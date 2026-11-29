// Safe renderer for the AI's lightweight Markdown: headings, bold/italic,
// inline code, bullet/numbered lists, tables, rules and callouts. Money
// amounts and percentages are highlighted. No raw HTML is ever injected.

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*|(?:₹|Rs\.?\s?|\$|€|£)\s?\d[\d,]*(?:\.\d+)?|[+\-−]?\d+(?:\.\d+)?\s?%)/g;
const MONEY = /^(?:₹|Rs\.?\s?|\$|€|£)\s?\d/;
const PCT = /^[+\-−]?\d+(?:\.\d+)?\s?%$/;

function Inline({ text }) {
  const parts = text.split(INLINE).filter((p) => p !== '');
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-slate-900">
          <Inline text={part.slice(2, -2)} />
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={i} className="rounded bg-slate-100 px-1 py-0.5 text-[0.85em]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) return <em key={i}>{part.slice(1, -1)}</em>;
    if (MONEY.test(part)) {
      return (
        <span key={i} className="tabular whitespace-nowrap rounded-md bg-brand-50 px-1 py-px font-semibold text-brand-800">
          {part}
        </span>
      );
    }
    if (PCT.test(part)) {
      const negative = /^[-−]/.test(part);
      const positive = part.startsWith('+');
      return (
        <span key={i} className={`tabular whitespace-nowrap font-semibold ${negative ? 'text-red-600' : positive ? 'text-series-expense' : 'text-slate-900'}`}>
          {part}
        </span>
      );
    }
    return part;
  });
}

const isTableRow = (l) => /^\s*\|.*\|\s*$/.test(l);
const isTableSep = (l) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(l);
const cells = (l) =>
  l
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim());

/** Parse text into blocks: heading, p, ul, ol, table, hr, quote. */
function parse(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const blocks = [];
  let list = null;
  const flush = () => {
    if (list) blocks.push(list);
    list = null;
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim()) {
      flush();
      continue;
    }
    // table
    if (isTableRow(line) && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      flush();
      const head = cells(line);
      const rows = [];
      i += 2;
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(cells(lines[i]));
        i += 1;
      }
      i -= 1;
      blocks.push({ type: 'table', head, rows });
      continue;
    }
    const heading = line.match(/^\s*#{1,6}\s+(.*)$/);
    if (heading) {
      flush();
      blocks.push({ type: 'heading', text: heading[1].replace(/\*\*/g, '') });
      continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      flush();
      blocks.push({ type: 'hr' });
      continue;
    }
    const quote = line.match(/^\s*>\s?(.*)$/);
    if (quote) {
      flush();
      blocks.push({ type: 'quote', text: quote[1] });
      continue;
    }
    const bullet = line.match(/^(\s*)[-*•]\s+(.*)$/);
    const ordered = line.match(/^(\s*)\d+[.)]\s+(.*)$/);
    if (bullet || ordered) {
      const kind = bullet ? 'ul' : 'ol';
      const m = bullet ?? ordered;
      if (!list || list.type !== kind) {
        flush();
        list = { type: kind, items: [] };
      }
      list.items.push({ text: m[2], indent: m[1].length >= 2 });
      continue;
    }
    flush();
    blocks.push({ type: 'p', text: line.trim() });
  }
  flush();
  return blocks;
}

export default function RichText({ text, className = '' }) {
  const blocks = parse(text ?? '');
  return (
    <div className={`space-y-2.5 text-sm leading-relaxed text-slate-700 ${className}`}>
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'heading':
            return (
              <p key={i} className="flex items-center gap-2 pt-1 text-[13px] font-bold uppercase tracking-wide text-brand-800">
                <span className="h-3.5 w-1 rounded-full bg-brand-500" aria-hidden="true" />
                <Inline text={b.text} />
              </p>
            );
          case 'hr':
            return <hr key={i} className="border-slate-200" />;
          case 'quote':
            return (
              <div key={i} className="rounded-xl border-l-4 border-brand-500 bg-brand-50/70 px-3 py-2 text-brand-900">
                <Inline text={b.text} />
              </div>
            );
          case 'ul':
            return (
              <ul key={i} className="space-y-1.5">
                {b.items.map((it, j) => (
                  <li key={j} className={`flex gap-2.5 ${it.indent ? 'pl-5' : ''}`}>
                    <span className={`mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full ${it.indent ? 'bg-slate-300' : 'bg-brand-500'}`} aria-hidden="true" />
                    <span className="min-w-0">
                      <Inline text={it.text} />
                    </span>
                  </li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={i} className="space-y-1.5">
                {b.items.map((it, j) => (
                  <li key={j} className="flex gap-2.5">
                    <span className="tabular mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-800">{j + 1}</span>
                    <span className="min-w-0">
                      <Inline text={it.text} />
                    </span>
                  </li>
                ))}
              </ol>
            );
          case 'table':
            return (
              <div key={i} className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-[13px]">
                  <thead className="bg-slate-50 text-left text-xs text-slate-500">
                    <tr>
                      {b.head.map((h, j) => (
                        <th key={j} className={`px-3 py-2 font-semibold ${j > 0 ? 'text-right' : ''}`}>
                          {h.replace(/\*\*/g, '')}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {b.rows.map((r, j) => (
                      <tr key={j}>
                        {r.map((c, k) => (
                          <td key={k} className={`px-3 py-2 ${k > 0 ? 'tabular text-right' : 'font-medium text-slate-800'}`}>
                            <Inline text={c} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default:
            return (
              <p key={i}>
                <Inline text={b.text} />
              </p>
            );
        }
      })}
    </div>
  );
}
