import { describe, expect, it } from 'vitest';
import { defenseBank } from '../src/services/defenseBank';
import { colorize } from '../src/services/snippet';

describe('答辩资料', () => {
  it.each(Object.entries(defenseBank))('%s 的每道题都有两版答案和完整示例', (_, questions) => {
    const codes = (prefix: string, count: number) =>
      Array.from({ length: count }, (_, i) => prefix + String(i + 1).padStart(2, '0'));
    expect(questions.map(q => q.code)).toEqual([...codes('A', 20), ...codes('B', 16)]);
    for (const q of questions) {
      expect(q.prompt).toBeTruthy();
      expect(q.briefPoints.length).toBeGreaterThanOrEqual(3);
      expect(q.points.length).toBeGreaterThanOrEqual(3);
      expect(q.example?.code).toBeTruthy();
      const code = q.example!.code;
      expect(colorize(code).map(t => t.text).join('')).toBe(code);
    }
  });
});
