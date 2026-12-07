import { createDemoPerformance } from '@/functions/createDemoPerformance';
import Page from './demo/page';

export const DemoStreamingScatter100kPerformance = createDemoPerformance(import.meta.url, Page);
