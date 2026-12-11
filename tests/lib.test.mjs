import test from 'node:test';
import assert from 'node:assert/strict';
import { classifySeverity, classifyTags, safeUrl, parseFeed, extractCves } from '../scripts/lib.mjs';

test('stray digits no longer decide severity', () => {
  assert.equal(classifySeverity('Version 1.2 of the app released on 9. Mai'), 'unknown');
  assert.equal(classifySeverity('Chrome 120.0 fixes bugs'), 'unknown');
});

test('explicit evidence decides severity', () => {
  assert.equal(classifySeverity('Flaw rated CVSS 9.8 allows takeover'), 'critical');
  assert.equal(classifySeverity('A high-severity bug in OpenSSL'), 'high');
  assert.equal(classifySeverity('CVSS score of 5.3'), 'medium');
  assert.equal(classifySeverity('critical vulnerability found'), 'critical');
});

test('actively exploited is never below high; declared severity is kept', () => {
  assert.equal(classifySeverity('some bug', { kev: true }), 'high');
  assert.equal(classifySeverity('some bug', { declared: 'critical', kev: true }), 'critical');
  assert.equal(classifySeverity('some bug', { declared: 'low' }), 'low');
});

test('tags use word boundaries', () => {
  assert.deepEqual(classifyTags('Pocket updated its app'), ['generic']);
  assert.ok(classifyTags('Ransomware gang leaks stolen data').includes('ransomware'));
  assert.ok(classifyTags('New phishing kit').includes('phishing'));
});

test('safeUrl blocks non-http schemes', () => {
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(safeUrl('data:text/html,hi'), null);
  assert.equal(safeUrl('https://example.com/a'), 'https://example.com/a');
});

test('parses RSS and Atom', () => {
  const rss = '<rss><channel><item><title><![CDATA[Hi &amp; bye]]></title><link>https://a.test/1</link><pubDate>Mon, 01 Jan 2026 00:00:00 GMT</pubDate><description>&lt;p&gt;Body&lt;/p&gt;</description></item></channel></rss>';
  const [a] = parseFeed(rss);
  assert.equal(a.title, 'Hi & bye');
  assert.equal(a.description, 'Body');
  const atom = '<feed><entry><title>T</title><link href="https://a.test/2"/><updated>2026-01-01T00:00:00Z</updated><summary>S</summary></entry></feed>';
  assert.equal(parseFeed(atom)[0].link, 'https://a.test/2');
});

test('extracts CVEs', () => {
  assert.deepEqual(extractCves('cve-2024-12345 and CVE-2024-12345 and CVE-2023-0001'), ['CVE-2024-12345', 'CVE-2023-0001']);
});
