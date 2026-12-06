import { createDemoPerformance } from '@/functions/createDemoPerformance';
import Page from './demo/page';

export const DemoStreamingLineChartPerformance = createDemoPerformance(import.meta.url, Page);
