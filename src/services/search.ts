import type { DefenseQuestion } from '../types/contract';

export interface SearchHit {
  question: DefenseQuestion;
  source: 'question' | 'brief' | 'full' | 'example';
  excerpt: string;
}

const normalize = (s: string) => s.normalize('NFKC').toLowerCase();
const keywords = (query: string) => [...new Set(normalize(query).split(/\s+/).filter(Boolean))];

// A single insertion, deletion, substitution or transposition in a technical term.
function nearWord(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1 || (a.length < 7 && a[0] !== b[0])) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

function fuzzySpan(line: string, term: string): [number, number] | undefined {
  if (term.length > line.length + 1) return;
  if (/^[a-z][a-z0-9]{2,}$/.test(term)) {
    for (const { 0: word, index } of line.matchAll(/[a-z][\w-]{2,}/g)) {
      if (word.replace(/[_-]/g, '') === term || (term.length >= 5 && nearWord(term, word))) {
        return [index, index + word.length];
      }
    }
  }
  // Bound skipped characters so 容虚机 finds 容器与虚拟机 without spanning an entire sentence.
  if (/^\p{Script=Han}{2,}$/u.test(term)) {
    const maxWidth = term.length === 2 ? 3 : term.length + 3;
    for (let i = line.indexOf(term[0]); i >= 0; i = line.indexOf(term[0], i + 1)) {
      let next = 1;
      for (let j = i + 1; j < line.length && j < i + maxWidth; j++) {
        if (line[j] === term[next] && ++next === term.length) return [i, j + 1];
      }
    }
  }
}

export function searchQuestions(questions: DefenseQuestion[], query: string): SearchHit[] {
  const terms = keywords(query);
  const levels = (text: string) => {
    const line = normalize(text);
    return terms.map(term => line.includes(term) ? 2 : fuzzySpan(line, term) ? 1 : 0);
  };

  // Each tier preserves the order of the bank. Any title hit outranks any answer hit.
  const tiers: SearchHit[][] = [[], [], [], []];
  for (const question of questions) {
    const title = levels(question.code + ' ' + question.prompt);
    if (title.every(Boolean)) {
      tiers[title.includes(1) ? 1 : 0].push({ question, source: 'question', excerpt: '' });
      continue;
    }

    const found: number[] = [...title];
    let best: SearchHit | undefined;
    let bestScore = 0;
    function scan(source: SearchHit['source'], lines: string[]) {
      for (const excerpt of lines) {
        let score = 0;
        levels(excerpt).forEach((level, i) => {
          found[i] = Math.max(found[i], level);
          if (!title[i]) score += level;
        });
        if (score > bestScore) {
          best = { question, source, excerpt: excerpt.trim() };
          bestScore = score;
        }
      }
    }
    scan('brief', question.briefPoints);
    scan('full', question.points);
    if (question.example) scan('example', question.example.code.split('\n'));
    if (best && found.every(Boolean)) tiers[found.includes(1) ? 3 : 2].push(best);
  }
  return tiers.flat();
}

// Render as plain text and <mark> nodes, preserving the original text and overlapping matches.
export function highlightParts(text: string, query: string): { text: string; match: boolean }[] {
  const line = normalize(text);
  if (!query.trim() || line.length !== text.length) return [{ text, match: false }];
  const marked = new Array<boolean>(text.length).fill(false);
  for (const term of keywords(query)) {
    let i = line.indexOf(term);
    if (i === -1) {
      const span = fuzzySpan(line, term);
      if (span) marked.fill(true, ...span);
    }
    for (; i >= 0; i = line.indexOf(term, i + term.length)) marked.fill(true, i, i + term.length);
  }
  const parts = [];
  let start = 0;
  for (let i = 1; i <= text.length; i++) {
    if (marked[i] === marked[start]) continue;
    parts.push({ text: text.slice(start, i), match: marked[start] });
    start = i;
  }
  return parts;
}
