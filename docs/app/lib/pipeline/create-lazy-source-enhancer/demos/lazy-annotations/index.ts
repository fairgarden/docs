import { createDemo } from '@/functions/createDemo';
import { LazyAnnotations } from './LazyAnnotations';

export const DemoLazyAnnotations = createDemo(import.meta.url, LazyAnnotations, {
  name: 'Lazily Loaded Annotations',
  slug: 'lazily-loaded-annotations',
});
