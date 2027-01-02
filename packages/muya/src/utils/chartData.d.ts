export type TChartType = 'bar' | 'line' | 'area' | 'pie' | 'radar';
export type TChartView = 'both' | 'chart' | 'table';
export interface IChartData {
    labels: string[];
    series: { name: string; values: (number | null)[]; display: string[] }[];
}

export function chartType(name?: string): TChartType;
export function chartView(name?: string): TChartView;
export function chartData(rows: string[][]): IChartData | undefined;
