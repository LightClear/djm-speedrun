import type { CourseId, DefenseQuestion } from '../types/contract';
import mvvm from '../../data/MVVM.md?raw';
import javaweb from '../../data/JavaWeb.md?raw';
import docker from '../../data/Docker.md?raw';

function readPoints(list: string): string[] {
  return list.split('\n').map(line => line.replace(/^\d+\. /, '').replaceAll('`', ''));
}

function parseSheet(courseId: CourseId, markdown: string): DefenseQuestion[] {
  return markdown.replace(/\r\n/g, '\n').split(/^## /m).slice(1).map(section => {
    const [text, block] = section.trim().split('\n\n```');
    const [heading, answers] = text.split('\n\n### 精简版\n\n');
    const [brief, full] = answers?.split('\n\n### 完整版\n\n') ?? [];
    const code = heading.slice(0, 3);
    const snippet = block?.match(/^(\w+)\n([\s\S]+)\n```$/);
    if (!/^[AB]\d{2} /.test(heading) || !brief || !full || !snippet) {
      throw new Error(`答辩题格式有误 ${courseId} ${heading}`);
    }
    return {
      id: `${courseId}-${code}`, courseId, code,
      kind: code.startsWith('A') ? 'A' : 'B',
      prompt: heading.slice(4),
      briefPoints: readPoints(brief),
      points: readPoints(full),
      example: { language: snippet[1], code: snippet[2] },
    };
  });
}

export const defenseBank: Record<CourseId, DefenseQuestion[]> = {
  mvvm: parseSheet('mvvm', mvvm),
  javaweb: parseSheet('javaweb', javaweb),
  docker: parseSheet('docker', docker),
};
