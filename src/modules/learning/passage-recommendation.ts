import expansion from "./passage-expansion.json";
import { passages, type PassageState } from "./passages";
import { unknownWordCount, type VocabularyProfile } from "./vocabulary-profile";
import type { WordBankState } from "./word-bank";
export const wordBankPassageLinks = expansion.wordBankLinks;
export function linkedWordCount(passageId: string, bank: WordBankState | null) {
  return wordBankPassageLinks.find(link => link.passageId === passageId)?.entryIds.filter(id => bank?.entries[id]).length ?? 0;
}
export function recommendPassage(saved: PassageState, vocabulary: VocabularyProfile, cursorId: string | undefined, bank: WordBankState | null, now: number) {
  const unfinished = passages.filter(passage => !saved[passage.id]?.transfer);
  const linked = unfinished.filter(passage => linkedWordCount(passage.id, bank) > 0).sort((a, b) => linkedWordCount(b.id, bank) - linkedWordCount(a.id, bank));
  return passages.find(passage => passage.id === cursorId)
    ?? passages.find(passage => saved[passage.id]?.dueAt && Date.parse(saved[passage.id].dueAt!) <= now)
    ?? linked[0]
    ?? [...unfinished].sort((a, b) => unknownWordCount(a.sentences.map(sentence => sentence.en).join(" "), vocabulary) - unknownWordCount(b.sentences.map(sentence => sentence.en).join(" "), vocabulary))[0]
    ?? passages[0];
}
