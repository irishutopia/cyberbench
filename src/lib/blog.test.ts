import assert from 'node:assert/strict';
import test from 'node:test';
import { renderMarkdown } from './blog.ts';

test('renderMarkdown creates a semantic table with header and body rows', () => {
  const html = renderMarkdown(`| Budget line | Question |\n|---|---|\n| Provider fee | What is included? |\n| Retest | Is validation included? |`);

  assert.match(html, /<table[^>]*>/);
  assert.match(html, /<thead><tr><th scope="col"[^>]*>Budget line<\/th>/);
  assert.match(html, /<tbody><tr><td[^>]*>Provider fee<\/td>/);
  assert.match(html, /<td[^>]*>Is validation included\?<\/td><\/tr><\/tbody><\/table>/);
});

test('renderMarkdown wraps contiguous unordered and ordered items in list parents', () => {
  const html = renderMarkdown(`- First item\n- Second item\n\n1. First step\n2. Second step`);

  assert.match(html, /<ul[^>]*><li[^>]*>First item<\/li><li[^>]*>Second item<\/li><\/ul>/);
  assert.match(html, /<ol[^>]*><li[^>]*>First step<\/li><li[^>]*>Second step<\/li><\/ol>/);
  assert.doesNotMatch(html, /(?:^|\n)<li/);
});
