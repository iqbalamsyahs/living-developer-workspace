import { test } from "node:test";
import assert from "node:assert/strict";
import { BOOK_ASPECT, bookPath, splitFaq } from "./book.ts";
import { heldSize } from "./held.ts";
import type { FaqItem } from "./portfolio";

const STEPS = Array.from({ length: 101 }, (_, i) => i / 100);

test("the book rests closed on the shelf and ends open in the hand", () => {
  assert.deepEqual(bookPath(0), { pull: 0, fly: 0, open: 0 });
  assert.deepEqual(bookPath(1), { pull: 1, fly: 1, open: 1 });
});

test("it is clear of its neighbours before it turns, and turns before it opens", () => {
  for (const p of STEPS) {
    const { pull, fly, open } = bookPath(p);
    if (fly > 0) assert.ok(pull > 0.9, `p=${p}`);
    if (open > 0) assert.ok(fly > 0, `p=${p}`);
  }
});

test("it never steps backwards", () => {
  for (let i = 1; i < STEPS.length; i++) {
    const last = bookPath(STEPS[i - 1]);
    const now = bookPath(STEPS[i]);
    for (const k of ["pull", "fly", "open"] as const) assert.ok(now[k] >= last[k], `${k} at p=${STEPS[i]}`);
  }
});

test("heldSize centres the book on whole pixels", () => {
  for (const [vw, vh] of [[800, 700], [1366, 768], [1440, 900]]) {
    const { width, height } = heldSize(vw, vh, BOOK_ASPECT);
    assert.ok(Number.isInteger((vw - width) / 2) && Number.isInteger((vh - height) / 2));
  }
});

const faq = (n: number): FaqItem[] => Array.from({ length: n }, (_, i) => ({ question: `q${i}`, answer: `a${i}` }));

test("splitFaq shares the questions between the two pages, the left one taking the odd one", () => {
  assert.deepEqual(splitFaq(faq(8)).map((p) => p.length), [4, 4]);
  assert.deepEqual(splitFaq(faq(3)), [faq(3).slice(0, 2), faq(3).slice(2)]);
  assert.deepEqual(splitFaq(null), [[], []]);
});

test("splitFaq leaves out entries without a question or an answer", () => {
  const odd = [null, { question: " ", answer: "a" }, { question: "q" }, ...faq(1)] as FaqItem[];
  assert.deepEqual(splitFaq(odd), [faq(1), []]);
});
