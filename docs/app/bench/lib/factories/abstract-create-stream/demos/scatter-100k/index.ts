import { createDemoPerformance } from '@/functions/createDemoPerformance';
import Page from './demo/page';

export const DemoScatter100k = createDemoPerformance(import.meta.url, Page);
