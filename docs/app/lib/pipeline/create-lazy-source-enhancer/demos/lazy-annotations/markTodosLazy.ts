import { createLazySourceEnhancer } from '@fairgarden/docs/pipeline/createLazySourceEnhancer';

/** `markTodos`, loaded on demand, so its module stays out of the page's initial bundle. */
export const markTodosLazy = createLazySourceEnhancer(
  'markTodos',
  async () => (await import('./markTodos')).markTodos,
);
