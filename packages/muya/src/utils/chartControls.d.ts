import type { IChartData, TChartType, TChartView } from './chartData.js';

export interface IChartOptions {
    data?: IChartData;
    type?: TChartType;
    view?: TChartView;
    labels?: Partial<Record<TChartType | TChartView | 'unavailable', string>>;
    changeView?: (view: TChartView) => void;
}
export function mountChart(root: HTMLElement, options?: IChartOptions): {
    destroy: () => void;
    update: (data: IChartData) => void;
    setView: (view: TChartView) => void;
    readonly view: TChartView;
} | undefined;
