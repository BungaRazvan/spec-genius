export type DemoTab = 'builder' | 'validator' | 'doc';
export type ValidationState = 'broken' | 'scanning' | 'clean';
export type DocAudience = 'all' | 'business' | 'technical';

export type DemoField = {
  id: string;
  pos: number;
  col: string;
  name: string;
  label: string;
  type: string;
  required: boolean;
  rule: string;
  bizNote: string;
  techNote: string;
};
