import { createDemoPerformance } from '@/functions/createDemoPerformance';
import Page from './demo/page';

export const DemoLineServerClient = createDemoPerformance(import.meta.url, Page);
