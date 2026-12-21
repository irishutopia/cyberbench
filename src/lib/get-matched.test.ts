import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as matching from './get-matched.ts';

const provider = { id: 'provider-1', name: 'Example', slug: 'example', description: null,
  contact_email: 'provider@example.test', is_founding: false, is_featured: false,
  is_verified: false, state_code: 'TX' };
const buyer = { name: 'Buyer', email: 'buyer@example.test', company: null,
  stateCode: 'TX', budget: null, need: 'Looking for advisory support', categoryName: 'Advisory' };

for (const status of [429, 500]) {
  test(`email ${status} is rejected, not reported as accepted`, async (t) => {
    t.mock.method(globalThis, 'fetch', async () => new Response('', { status }));
    await assert.rejects(matching.sendResendEmail('test', buyer.email, 'Test', 'Test'), new RegExp(String(status)));
  });
}

test('mixed notifications distinguish missing addresses, failure, acceptance and truthful buyer copy', async () => {
  const sent: { to: string; html: string }[] = [];
  const result = await matching.sendMatchEmails('test', buyer, [provider,
    { ...provider, id: 'missing', contact_email: null },
    { ...provider, id: 'failed', contact_email: 'failed@example.test' }],
  async (_key, to, _subject, html) => {
    sent.push({ to, html });
    if (to === 'failed@example.test') throw new Error('fixture rejection');
  });
  assert.deepEqual(result.providerNotifications, { 'provider-1': 'accepted', missing: 'missing_email', failed: 'failed' });
  assert.equal(result.buyerNotification, 'accepted');
  const html = sent.find((m) => m.to === buyer.email)!.html;
  assert.match(html, /Introductions have been requested for 1 of 3 providers/);
  assert.match(html, /Some introductions need follow-up/);
  assert.doesNotMatch(html, /will reach out directly|we&apos;ve notified/);
});

// Compile the real route with only external boundaries replaced. All requests stay offline.
function routeFixture(options: { insertError?: boolean; providers?: typeof provider[]; queryError?: boolean; statusError?: boolean } = {}) {
  const calls: { table: string; action: string; payload?: unknown }[] = [];
  let notifications = 0;
  const db = { from(table: string) {
    let action = 'select';
    const chain = {
      select() { return chain; }, eq() { return chain; }, in() { return chain; },
      insert(payload: unknown) { action = 'insert'; calls.push({ table, action, payload }); return chain; },
      update(payload: unknown) { action = 'update'; calls.push({ table, action, payload }); return chain; },
      maybeSingle() { return chain; }, single() { return chain; },
      then(resolve: (value: unknown) => unknown) {
        if (table === 'service_categories') return Promise.resolve(resolve({ data: { id: 'category', name: 'Advisory' } }));
        if (table === 'provider_services') return Promise.resolve(resolve(options.queryError ? { error: new Error('read failed') } : { data: [{ provider_id: provider.id }] }));
        if (table === 'providers') return Promise.resolve(resolve({ data: options.providers ?? [provider] }));
        if (table === 'match_requests' && action === 'update' && options.statusError) return Promise.resolve(resolve({ error: new Error('status write failed') }));
        if (table === 'match_requests' && action === 'insert') return Promise.resolve(resolve(options.insertError ? { error: new Error('insert failed') } : { data: { id: 'request-1' } }));
        return Promise.resolve(resolve({ data: null, error: null }));
      },
    };
    return chain;
  } };
  const source = readFileSync(new URL('../app/api/get-matched/route.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports: { POST?: (request: Request) => Promise<Response> } = {};
  new Function('require', 'exports', compiled)((name: string) => {
    if (name === 'next/server') return { NextResponse: Response };
    if (name === '@/lib/supabase/server') return { createAdminClient: () => db };
    if (name === '@/lib/get-matched') return { ...matching, sendMatchEmails: async (...args: Parameters<typeof matching.sendMatchEmails>) => {
      notifications++;
      return matching.sendMatchEmails(...args);
    } };
    throw new Error(`Unexpected dependency ${name}`);
  }, exports);
  return { calls, notificationCalls: () => notifications, post: () => exports.POST!(new Request('http://localhost/api/get-matched', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...buyer, categorySlug: 'advisory', turnstileToken: 'test' }),
  })) };
}

function isolate(t: Parameters<Parameters<typeof test>[1]>[0]) {
  const oldKey = process.env.RESEND_API_KEY;
  const oldTurnstile = process.env.TURNSTILE_SECRET_KEY;
  process.env.RESEND_API_KEY = 'test-only';
  delete process.env.TURNSTILE_SECRET_KEY;
  t.after(() => {
    if (oldKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = oldKey;
    if (oldTurnstile === undefined) delete process.env.TURNSTILE_SECRET_KEY; else process.env.TURNSTILE_SECRET_KEY = oldTurnstile;
  });
}

test('database insert failure returns 503 and never emails', async (t) => {
  isolate(t);
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected network access'); });
  const fixture = routeFixture({ insertError: true });
  const response = await fixture.post();
  assert.equal(response.status, 503);
  assert.equal(fixture.notificationCalls(), 0);
  assert.match((await response.json()).error, /could not be saved/);
});

test('query failure is not disguised as a zero-match receipt', async (t) => {
  isolate(t);
  const fixture = routeFixture({ queryError: true });
  assert.equal((await fixture.post()).status, 500);
  assert.equal(fixture.calls.length, 0);
});

for (const scenario of ['zero', 'missing email', 'accepted', 'email failure', 'unconfigured'] as const) {
  test(`saved request with ${scenario} reports accurate notification counts`, async (t) => {
    isolate(t);
    if (scenario === 'unconfigured') delete process.env.RESEND_API_KEY;
    t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: scenario === 'email failure' ? 500 : 200 }));
    const fixture = routeFixture({ providers: scenario === 'zero' ? [] : [{ ...provider, contact_email: scenario === 'missing email' ? null : provider.contact_email }] });
    const response = await fixture.post();
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.matchCount, scenario === 'zero' ? 0 : 1);
    assert.equal(data.providerNotificationsAccepted, scenario === 'accepted' ? 1 : 0);
    assert.equal(data.buyerNotificationAccepted, !['email failure', 'unconfigured'].includes(scenario));
    assert.equal(data.requestId, 'request-1');
    assert.ok(fixture.calls.some((call) => call.table === 'match_requests' && call.action === 'update'));
  });
}


test('notification timeout preserves saved receipt and does not retry email attempts', async (t) => {
  isolate(t);
  let attempts = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    attempts++;
    throw new DOMException('Timed out', 'TimeoutError');
  });
  const fixture = routeFixture();
  const response = await fixture.post();
  assert.equal(response.status, 200);
  assert.equal((await response.json()).requestId, 'request-1');
  assert.equal(attempts, 3); // One provider, one buyer, one admin; no retries.
});

test('status persistence failure after email acceptance preserves receipt', async (t) => {
  isolate(t);
  t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 200 }));
  const fixture = routeFixture({ statusError: true });
  const response = await fixture.post();
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.requestId, 'request-1');
  assert.equal(data.providerNotificationsAccepted, 1);
});
