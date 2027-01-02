export interface IQuizController {
    destroy: () => void;
    refresh: () => void;
    showAll: () => void;
}
export function mountQuiz(root: HTMLElement, labels?: Record<string, string>): IQuizController | undefined;
