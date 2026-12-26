export type CourseId = 'mvvm' | 'javaweb' | 'docker';

export interface DefenseQuestion {
  id: string;
  courseId: CourseId;
  code: string;
  kind: 'A' | 'B';
  prompt: string;
  briefPoints: string[];
  points: string[];
  example?: { language: string; code: string };
}

export interface SnippetToken {
  text: string;
  style: string;
}
