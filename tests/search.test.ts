import { describe, expect, it } from 'vitest';
import { defenseBank } from '../src/services/defenseBank';
import { highlightParts, searchQuestions } from '../src/services/search';

const bank = Object.values(defenseBank).flat();
const hits = (query: string) => searchQuestions(bank, query);

describe('答辩题库检索', () => {
  it('空白保留全部题目及原序，题号不会把不同课程的题合并', () => {
    expect(hits(' \t ').map(h => h.question)).toEqual(bank);
    expect(hits('Ａ０１').map(h => h.question.id)).toEqual(['mvvm-A01', 'javaweb-A01', 'docker-A01']);
  });

  it('先排题干再排内容，保留同级原序，每题只显示一次', () => {
    expect(hits('WATCH').map(h => [h.question.id, h.source])).toEqual([
      ['mvvm-A03', 'question'], ['mvvm-A11', 'example'], ['mvvm-B03', 'brief'],
    ]);
    expect(hits('token').slice(0, 2).map(h => h.question.id)).toEqual(['javaweb-A03', 'javaweb-B12']);
  });

  it('可以查完整答案、示例和包含符号的代码，摘要展示命中行', () => {
    expect(hits('缺少有效认证')[0]).toMatchObject({ source: 'full', question: { id: 'javaweb-A02' } });
    const path = '/api/devices/12/reservations';
    expect(hits(path)[0]).toMatchObject({
      source: 'example', question: { id: 'javaweb-B01' }, excerpt: expect.stringContaining(path),
    });
  });

  it('多个关键词须全部命中，可分散在题目和答案中', () => {
    expect(hits(' 容器   namespace 虚拟机 ')[0]).toMatchObject({
      question: { id: 'docker-A01' }, source: 'brief', excerpt: expect.stringContaining('namespace'),
    });
    expect(hits('密码  BCryptPasswordEncoder')[0].source).toBe('example');
    expect(hits('密码  不存在的关键词')).toEqual([]);
  });

  it('允许中文跳字、忽略连接符和英文拼写错误', () => {
    expect(hits('容虚机')[0].question.id).toBe('docker-A01');
    expect(hits('vmodel')[0].question.id).toBe('mvvm-A06');
    for (const query of ['comptued', 'compted', 'compuuted', 'compated']) {
      expect(hits(query)[0]).toMatchObject({ source: 'question', question: { id: 'mvvm-A03' } });
    }
  });

  it('题干精确、题干模糊、内容精确、内容模糊按此顺序显示', () => {
    const sample = ['容器与虚拟机', '容虚机'];
    const questions = [...sample.map(line => ({ ...bank[0], prompt: '', points: [line] })),
      ...sample.map(prompt => ({ ...bank[0], prompt }))];
    const result = searchQuestions(questions, '容虚机');
    expect(result.map(h => questions.indexOf(h.question))).toEqual([3, 2, 1, 0]);
  });

  it('高亮保留大小写和原始代码，多次及重叠命中可合并', () => {
    const text = '<input v-model="ViewModel"> / #{} #{}';
    const parts = highlightParts(text, 'view model #{}');
    expect(parts.map(p => p.text).join('')).toBe(text);
    expect(parts.filter(p => p.match).map(p => p.text)).toEqual(['model', 'ViewModel', '#{}', '#{}']);
  });
});
