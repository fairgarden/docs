import { createDemoPerformance } from '@/functions/createDemoPerformance';
import Page from './demo/page';

export const DemoLineServerRender = createDemoPerformance(import.meta.url, Page);
