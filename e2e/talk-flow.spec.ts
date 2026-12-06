import { expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';

import { copy } from '../src/copy';
import { resetLocalTalk } from './local-stack';

// The whole talk as the audience lives it (DV-07, SPEC S15): a presenter and two phones.

const phone: BrowserContextOptions = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
};
// A 320×568 phone with text at 200%: page zoom halves the CSS viewport, as it does in a browser.
const smallPhoneAt200: BrowserContextOptions = { ...phone, viewport: { width: 160, height: 284 } };
const bigScreen: BrowserContextOptions = { viewport: { width: 1440, height: 900 } };

const offLimits: string[] = [];

// Any request to a hosted Supabase project fails the run: the talk's data is never touched.
async function open(browser: Browser, options: BrowserContextOptions, path = '/') {
  const context = await browser.newContext(options);
  await context.route(
    (url) => url.hostname.endsWith('supabase.co'),
    (route) => {
      offLimits.push(route.request().url());
      return route.abort();
    },
  );
  const page = await context.newPage();
  await page.goto(path);
  return page;
}

function presenterCode() {
  const code = process.env.E2E_PRESENTER_CODE;
  if (!code) throw new Error('E2E_PRESENTER_CODE missing: set by e2e/global-setup.ts');
  return code;
}

const openPresenter = (browser: Browser) =>
  open(browser, bigScreen, `/#presenter=${presenterCode()}`);

async function openPhone(browser: Browser, options = phone) {
  const page = await open(browser, options);
  await expect(page.getByRole('heading', { name: copy.waiting.title })).toBeVisible();
  // Survives only if the page is never reloaded.
  await page.evaluate(() => Object.assign(window, { e2eSamePage: true }));
  return page;
}

const command = (big: Page, label: string) => big.getByRole('button', { name: label, exact: true }).click();

async function nextPhase(big: Page, phones: Page[], heading: string) {
  await command(big, copy.presenter.next);
  for (const p of phones) await expect(p.getByRole('heading', { name: heading })).toBeVisible();
}

async function vote(p: Page, label: string) {
  await p.getByRole('radio', { name: label, exact: true }).click();
  await expect(p.getByText(copy.vote.saved)).toBeVisible();
  await expect(p.getByRole('radio', { name: label, exact: true })).toHaveAttribute('aria-checked', 'true');
}

// SPEC S9: a phone shows its own vote only, never counts or percentages.
async function expectNoResults(p: Page) {
  // Anchored: the big screen's «2 voti» and «50%» are whole texts of their own.
  await expect(p.getByText(/^\d+ vot[oi]$|^\d+%$/)).toHaveCount(0);
  await expect(p.getByLabel(/: \d+%$/)).toHaveCount(0);
}

const expectVotes = (big: Page, count: number) =>
  expect(big.getByText(copy.presenter.votes(count), { exact: true })).toBeVisible();

const expectShare = (big: Page, label: string, percent: number) =>
  expect(big.getByLabel(copy.presenter.optionShare(label, percent), { exact: true })).toBeVisible();

// Every text and control can be scrolled fully into view, and nothing spills past the screen sides.
async function expectReadable(p: Page) {
  const problems = await p.evaluate(() => {
    const found: string[] = [];
    const { innerWidth: width, innerHeight: height } = window;
    const page = document.scrollingElement ?? document.documentElement;
    if (page.scrollWidth > width) found.push(`page scrolls sideways (${page.scrollWidth}px)`);
    const ownText = (el: Element) =>
      [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    const targets = [...document.querySelectorAll('body *')].filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement && (ownText(el) || ['button', 'radio'].includes(el.getAttribute('role') ?? '')),
    );
    for (const el of targets) {
      const name = (el.textContent ?? '').trim().slice(0, 40);
      if (el.getBoundingClientRect().width === 0) continue;
      if (el.scrollWidth > el.clientWidth + 1) found.push(`«${name}» is cut on the side`);
      el.scrollIntoView({ block: 'start', inline: 'nearest' });
      const top = el.getBoundingClientRect();
      el.scrollIntoView({ block: 'end', inline: 'nearest' });
      const bottom = el.getBoundingClientRect();
      const fits =
        top.top >= -1 && top.top < height && bottom.bottom <= height + 1 && bottom.bottom > 0 &&
        bottom.left >= -1 && bottom.right <= width + 1;
      if (!fits) found.push(`«${name}» cannot be scrolled fully into view`);
    }
    return found;
  });
  expect(problems).toEqual([]);
}

test.beforeEach(() => {
  resetLocalTalk();
  offLimits.length = 0;
});

test.afterEach(async () => {
  expect(offLimits, 'requests to a hosted Supabase project').toEqual([]);
});

test('presenter leads two phones through every phase, votes and reset', async ({ browser }) => {
  const big = await openPresenter(browser);
  await expect(big.getByRole('heading', { name: copy.presenter.scanHint })).toBeVisible();
  const phones = [await openPhone(browser), await openPhone(browser)];
  const [a, b] = phones;
  await expect(big.getByText(copy.presenter.connectedDevices(2))).toBeVisible();

  await nextPhase(big, phones, copy.survey.question);
  await vote(a, copy.survey.options.never);
  await vote(b, copy.survey.options.daily);
  await expectVotes(big, 2);
  for (const p of phones) await expectNoResults(p);
  await command(big, copy.presenter.close);
  for (const p of phones) await expect(p.getByText(copy.vote.closed)).toBeVisible();
  await expectShare(big, copy.survey.options.never, 50);
  await expectShare(big, copy.survey.options.daily, 50);
  await expectShare(big, copy.survey.options.sometimes, 0);
  for (const p of phones) await expectNoResults(p);

  await nextPhase(big, phones, copy.candidates.question);
  await expectVotes(big, 0);
  await vote(a, copy.candidates.options.candidate_2);
  await vote(b, copy.candidates.options.candidate_2);
  await expectVotes(big, 2);
  await command(big, copy.presenter.close);
  for (const p of phones) await expect(p.getByText(copy.vote.closed)).toBeVisible();
  await expectShare(big, copy.candidates.options.candidate_2, 100);
  await expectShare(big, copy.candidates.options.candidate_1, 0);
  for (const p of phones) await expectNoResults(p);

  await nextPhase(big, phones, copy.reveal);

  await command(big, copy.presenter.reset);
  await command(big, copy.presenter.resetConfirm);
  for (const p of phones) await expect(p.getByRole('heading', { name: copy.waiting.title })).toBeVisible();
  await expect(big.getByRole('heading', { name: copy.presenter.scanHint })).toBeVisible();

  // Votes back to zero: the big screen counts none, the phones show no choice.
  await nextPhase(big, phones, copy.survey.question);
  await expectVotes(big, 0);
  for (const p of phones) await expect(p.locator('[role=radio][aria-checked=true]')).toHaveCount(0);
  await nextPhase(big, phones, copy.candidates.question);
  await expectVotes(big, 0);
  for (const p of phones) await expect(p.locator('[role=radio][aria-checked=true]')).toHaveCount(0);

  for (const p of phones) expect(await p.evaluate(() => 'e2eSamePage' in window)).toBe(true);
});

test('every phone screen stays readable at 320×568 with text at 200%', async ({ browser }) => {
  const big = await openPresenter(browser);
  await expect(big.getByRole('heading', { name: copy.presenter.scanHint })).toBeVisible();
  const p = await openPhone(browser, smallPhoneAt200);
  await expectReadable(p);

  await nextPhase(big, [p], copy.survey.question);
  await vote(p, copy.survey.options.cant_live_without);
  await expectReadable(p);

  await nextPhase(big, [p], copy.candidates.question);
  await vote(p, copy.candidates.options.candidate_2);
  await command(big, copy.presenter.close);
  await expect(p.getByText(copy.vote.closed)).toBeVisible();
  await expectReadable(p);

  await nextPhase(big, [p], copy.reveal);
  await expectReadable(p);
});
