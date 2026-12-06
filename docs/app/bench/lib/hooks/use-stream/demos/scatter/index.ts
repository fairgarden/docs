import { createDemoPerformance } from '@/functions/createDemoPerformance';
import Page from './demo/page';

export const DemoStreamingScatterPerformance = createDemoPerformance(import.meta.url, Page);
