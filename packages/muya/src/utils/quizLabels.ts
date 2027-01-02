import type I18n from '../i18n';

export function quizLabels(i18n: I18n): Record<string, string> {
    return {
        quiz: i18n.t('Quiz'),
        single: i18n.t('Single choice'),
        multiple: i18n.t('Multiple choice'),
        submit: i18n.t('Check answers'),
        reset: i18n.t('Try again'),
        review: i18n.t('Review mistakes'),
        all: i18n.t('All questions'),
        answer: i18n.t('Correct answer'),
        missed: i18n.t('Missed'),
        wrong: i18n.t('Incorrect'),
        correct: i18n.t('Correct'),
        explanation: i18n.t('Explanation'),
        score: i18n.t('Score'),
        answered: i18n.t('Answered'),
        unanswered: i18n.t('Unanswered'),
        document: i18n.t('Document score'),
        choices: i18n.t('Choices'),
    };
}
