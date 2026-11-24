import {checkGrammarLesson} from './lib/grammar-lesson.mjs';
await checkGrammarLesson('declarative-negatives',process.env.GRAMMAR_ENGINE||'chrome');
