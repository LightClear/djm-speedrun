import type { SnippetToken } from '../types/contract';

// Small lexical hints for the short mixed-language samples. Always render as text.
const patterns = {
  comment: /<!--.*?-->|\/\/.*|#(?!\{).*/,
  string: /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/,
  tag: /<\/?[\w.-]+|@[\w.]+|\bv-[\w-]+/,
  keyword: /\b(?:import|from|export|const|let|if|else|new|return|async|await|function|public|private|class|static|void|true|false|null|int|var|record|long|SELECT|INSERT|INTO|FROM|UPDATE|SET|WHERE|DELETE|AND|OR|JOIN|ON|GET|POST|PUT|COPY|RUN|CMD|AS|ENTRYPOINT|WORKDIR)\b/,
  call: /\b(?:kubectl|docker|java|curl|mvn|[\w$]+(?=\s*\())\b/,
  data: /\b[\w.-]+(?=: )|\b\d+(?:\.\d+)*\b/,
};
const names = Object.keys(patterns);
const tokens = new RegExp(Object.values(patterns).map(re => '(' + re.source + ')').join('|'), 'g');

export function colorize(code: string): SnippetToken[] {
  const output: SnippetToken[] = [];
  let start = 0;
  for (const match of code.matchAll(tokens)) {
    if (match.index > start) output.push({ text: code.slice(start, match.index), style: '' });
    const style = names.find((_, i) => match[i + 1] !== undefined) ?? '';
    output.push({ text: match[0], style });
    start = match.index + match[0].length;
  }
  if (start < code.length) output.push({ text: code.slice(start), style: '' });
  return output;
}
