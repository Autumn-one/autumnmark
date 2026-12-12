import { describe, expect, it } from 'vitest';
import { wordCount } from '../index';

describe('wordCount', () => {
    it('counts plain ASCII words', () => {
        expect(wordCount('hello world')).toEqual({
            word: 2,
            character: 10,
            paragraph: 1,
            all: 11,
        });
    });

    it('counts each CJK character as its own word', () => {
        const result = wordCount('你好 world');
        expect(result.word).toBe(3);
        expect(result.character).toBe(7);
        expect(result.paragraph).toBe(1);
        expect(result.all).toBe(8);
    });

    it('counts adjacent ideographs without separating the surrounding letters', () => {
        expect(wordCount('a中b 中文')).toEqual({ word: 4, character: 5, paragraph: 1, all: 6 });
    });

    it('excludes Unicode whitespace but counts UTF-16 units in each token', () => {
        expect(wordCount('\n\nA中文b\u3000😀\u00A0e\u0301\n\n\n')).toEqual({
            word: 5,
            character: 8,
            paragraph: 1,
            all: 15,
        });
    });

    it('keeps a single newline distinct from a run of blank lines', () => {
        expect(wordCount('\n')).toEqual({ word: 0, character: 0, paragraph: 1, all: 1 });
        expect(wordCount('\n\n\n')).toEqual({ word: 0, character: 0, paragraph: 0, all: 3 });
    });

    it('splits paragraphs on blank lines', () => {
        const result = wordCount('a\n\nb\n\nc');
        expect(result.paragraph).toBe(3);
        expect(result.word).toBe(3);
        expect(result.character).toBe(3);
        expect(result.all).toBe(7);
    });

    it('returns all zeros for the empty string', () => {
        expect(wordCount('')).toEqual({
            word: 0,
            character: 0,
            paragraph: 0,
            all: 0,
        });
    });
});
