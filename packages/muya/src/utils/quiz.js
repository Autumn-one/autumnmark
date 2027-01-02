const quizSessions = new WeakMap();

function quizPart(name, text = '', tag = 'span') {
    const part = document.createElement(tag);
    part.className = `mu-quiz-${name}`;
    part.textContent = text;
    return part;
}

function quizButton(name, label, action) {
    const button = quizPart(name, label, 'button');
    button.type = 'button';
    button.addEventListener('click', action);
    return button;
}

function readQuestion(node) {
    const options = Array.from(node.querySelectorAll(':scope > .mu-quiz-options > .mu-quiz-option'));
    const key = node.getAttribute('data-quiz-key');
    if (options.length < 2 || !key || !/^\d+(?:,\d+)*$/.test(key))
        return;
    const answers = new Set(key.split(',').map(Number));
    if ([...answers].some(index => index >= options.length))
        return;
    const explanation = node.querySelector(':scope > .mu-quiz-explanation');
    return { node, options, answers, explanation, selected: new Set(), correct: false };
}

function prepareQuestion(question, position, labels, change, signal) {
    const { node, options, answers, selected, explanation } = question;
    const multiple = answers.size > 1;
    const meta = quizPart('meta', '', 'div');
    const status = quizPart('status');
    const number = String(position + 1).padStart(2, '0');
    meta.append(quizPart('number', number), quizPart('kind', multiple ? labels.multiple : labels.single), status);
    node.prepend(meta);
    const group = options[0].parentElement;
    group.setAttribute('role', multiple ? 'group' : 'radiogroup');
    group.setAttribute('aria-label', `${labels.choices} ${number}`);
    const notes = options.map((option) => {
        const note = quizPart('feedback');
        option.append(note);
        return note;
    });
    function toggleExplanation(event) {
        explanation.hidden = !explanation.hidden;
        event.currentTarget.setAttribute('aria-expanded', String(!explanation.hidden));
    }
    const explain = quizButton('explain', labels.explanation, toggleExplanation);
    if (explanation)
        explanation.before(explain);
    let graded = false;

    function reflect() {
        options.forEach((option, index) => {
            option.setAttribute('aria-checked', String(selected.has(index)));
            option.tabIndex = multiple || (selected.size ? selected.has(index) : index === 0) ? 0 : -1;
        });
    }
    function select(index) {
        if (graded)
            return;
        if (!multiple)
            selected.clear();
        if (selected.has(index))
            selected.delete(index);
        else
            selected.add(index);
        reflect();
        change();
    }
    options.forEach((option, index) => {
        option.setAttribute('role', multiple ? 'checkbox' : 'radio');
        option.addEventListener('click', () => {
            select(index);
            option.focus({ preventScroll: true });
        }, { signal });
        option.addEventListener('keydown', (event) => {
            if (event.key === ' ' || event.key === 'Enter') {
                event.preventDefault();
                select(index);
                return;
            }
            const delta = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
            if (!Number.isInteger(delta))
                return;
            event.preventDefault();
            const next = (index + delta + options.length) % options.length;
            if (!multiple)
                select(next);
            options[next].focus();
        }, { signal });
    });

    question.render = (submitted) => {
        graded = submitted;
        if (!graded)
            selected.clear();
        reflect();
        question.correct = graded && answers.size === selected.size && [...answers].every(i => selected.has(i));
        node.hidden = false;
        node.classList.toggle('mu-quiz-correct', question.correct);
        node.classList.toggle('mu-quiz-incorrect', graded && !question.correct);
        status.hidden = !graded;
        status.textContent = graded ? (question.correct ? labels.correct : selected.size ? labels.wrong : labels.unanswered) : '';
        options.forEach((option, i) => {
            const correct = graded && answers.has(i);
            const missed = correct && !selected.has(i);
            const wrong = graded && !correct && selected.has(i);
            option.setAttribute('aria-disabled', String(graded));
            option.classList.toggle('mu-quiz-answer', correct);
            option.classList.toggle('mu-quiz-missed', missed);
            option.classList.toggle('mu-quiz-wrong', wrong);
            const feedback = missed ? labels.missed : wrong ? labels.wrong : correct ? labels.answer : '';
            notes[i].hidden = !feedback;
            notes[i].textContent = feedback;
        });
        if (explanation) {
            explanation.hidden = true;
            explain.hidden = !graded;
            explain.setAttribute('aria-expanded', 'false');
        }
    };
}

function updateDocumentScore(root) {
    const scope = root.closest('.mu-container, article.markdown-body');
    const active = scope ? [...scope.querySelectorAll('.mu-quiz-ready')].map(node => quizSessions.get(node)).filter(Boolean) : [];
    const points = active.reduce((sum, item) => sum + item.correct, 0);
    const count = active.reduce((sum, item) => sum + item.total, 0);
    const checked = active.some(item => item.graded);
    for (const session of active) {
        session.text.hidden = active.length < 2 || !checked;
        session.text.textContent = session.text.hidden ? '' : `${session.label} ${points} / ${count}`;
    }
}

export function mountQuiz(root, labels = {}) {
    const questions = Array.from(root.querySelectorAll(':scope > .mu-quiz-question'), readQuestion);
    if (!questions.length || questions.some(question => !question))
        return;
    const ui = {
        single: 'Single choice',
        multiple: 'Multiple choice',
        submit: 'Check answers',
        reset: 'Try again',
        review: 'Review mistakes',
        all: 'All questions',
        answer: 'Correct answer',
        missed: 'Missed',
        wrong: 'Incorrect',
        correct: 'Correct',
        explanation: 'Explanation',
        score: 'Score',
        answered: 'Answered',
        unanswered: 'Unanswered',
        document: 'Document score',
        choices: 'Choices',
        ...labels,
    };
    const controller = new AbortController();
    const { signal } = controller;
    const footer = quizPart('footer', '', 'div');
    const score = quizPart('score');
    score.setAttribute('role', 'status');
    const session = { correct: 0, total: questions.length, text: quizPart('total'), label: ui.document, graded: false };
    const reset = quizButton('reset', ui.reset, () => {
        render(false);
        questions[0].options[0].focus();
    });
    const review = quizButton('review', ui.review, () => {
        filter(review.getAttribute('aria-pressed') !== 'true');
    });
    const submit = quizButton('submit', ui.submit, () => {
        render(true);
        if (review.hidden)
            reset.focus();
        else
            review.focus();
    });
    function filter(mistakesOnly) {
        for (const question of questions)
            question.node.hidden = mistakesOnly && question.correct;
        review.setAttribute('aria-pressed', String(mistakesOnly));
        review.textContent = mistakesOnly ? ui.all : ui.review;
    }
    function progress() {
        const count = questions.filter(q => q.selected.size > 0).length;
        score.textContent = `${ui.answered} ${count} / ${questions.length}`;
    }
    function render(graded) {
        session.graded = graded;
        root.classList.toggle('mu-quiz-graded', graded);
        for (const question of questions)
            question.render(graded);
        filter(false);
        session.correct = questions.filter(q => q.correct).length;
        submit.hidden = graded;
        reset.hidden = !graded;
        review.hidden = !graded || session.correct === questions.length;
        if (graded)
            score.textContent = `${ui.score} ${session.correct} / ${session.total}`;
        else
            progress();
        updateDocumentScore(root);
    }
    root.addEventListener('keydown', event => event.stopPropagation(), { signal });
    root.addEventListener('click', event => event.stopPropagation(), { signal });
    questions.forEach((q, index) => prepareQuestion(q, index, ui, progress, signal));
    root.classList.add('mu-quiz-ready');
    footer.append(score, session.text, submit, review, reset);
    root.append(footer);
    quizSessions.set(root, session);
    render(false);
    return {
        refresh() { updateDocumentScore(root); },
        showAll() { filter(false); },
        destroy() {
            controller.abort();
            quizSessions.delete(root);
            root.classList.remove('mu-quiz-ready', 'mu-quiz-graded');
            footer.remove();
            updateDocumentScore(root);
        },
    };
}
