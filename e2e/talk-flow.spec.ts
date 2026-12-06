import { expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';

import { copy } from '../src/copy';
import { resetLocalTalk } from './local-stack';

// The whole talk as the audience lives it (DV-07, SPEC S15): a presenter and two phones.

const phone: BrowserContextOptions = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
};
// A 320×568 phone with text at 200%, both ways a phone gets there.
const smallPhone: BrowserContextOptions = { ...phone, viewport: { width: 320, height: 568 } };
const textAt200 = [
  // Page zoom halves the CSS viewport, as it does in a browser.
  { name: 'page zoom', options: { ...phone, viewport: { width: 160, height: 284 } }, css: '' },
  // Text-only scaling (Android font size) keeps the layout width: the candidate cards stay side by side.
  // !important: react-native-web pins html to 100%.
  {
    name: 'text scaling',
    options: smallPhone,
    css: 'html { -webkit-text-size-adjust: 200% !important; text-size-adjust: 200% !important; }',
  },
];
const bigScreen: BrowserContextOptions = { viewport: { width: 1440, height: 900 } };

// Shared by the pages of the running test; safe because the tests run one at a time (workers: 1).
const offLimits: string[] = [];
const hosted = (url: URL) => url.hostname.endsWith('supabase.co');

// Any request or realtime socket to a hosted Supabase project fails the run: the talk's data is
// never touched.
async function open(browser: Browser, options: BrowserContextOptions, path = '/', css = '') {
  const context = await browser.newContext(options);
  await context.route(hosted, (route) => {
    offLimits.push(route.request().url());
    return route.abort();
  });
  await context.routeWebSocket(hosted, (socket) => {
    offLimits.push(socket.url());
    return socket.close();
  });
  const page = await context.newPage();
  await page.goto(path);
  if (css) await page.addStyleTag({ content: css });
  return page;
}

function presenterCode() {
  const code = process.env.E2E_PRESENTER_CODE;
  if (!code) throw new Error('E2E_PRESENTER_CODE missing: set by e2e/global-setup.ts');
  return code;
}

const openPresenter = (browser: Browser) =>
  open(browser, bigScreen, `/#presenter=${presenterCode()}`);

async function openPhone(browser: Browser, options = phone, css = '') {
  const page = await open(browser, options, '/', css);
  await expect(page.getByRole('heading', { name: copy.waiting.title })).toBeVisible();
  // Survives only if the page is never reloaded.
  await page.evaluate(() => Object.assign(window, { e2eSamePage: true }));
  return page;
}

const press = (big: Page, label: string) => big.getByRole('button', { name: label, exact: true }).click();

async function nextPhase(big: Page, phones: Page[], heading: string) {
  await press(big, copy.presenter.next);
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

const expectClosed = (phones: Page[]) =>
  Promise.all(phones.map((p) => expect(p.getByText(copy.vote.closed)).toBeVisible()));

const expectNoChoice = (phones: Page[]) =>
  Promise.all(phones.map((p) => expect(p.locator('[role=radio][aria-checked=true]')).toHaveCount(0)));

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
  await press(big, copy.presenter.close);
  await expectClosed(phones);
  await expectShare(big, copy.survey.options.never, 50);
  await expectShare(big, copy.survey.options.daily, 50);
  await expectShare(big, copy.survey.options.sometimes, 0);
  for (const p of phones) await expectNoResults(p);

  await nextPhase(big, phones, copy.candidates.question);
  await expectVotes(big, 0);
  await vote(a, copy.candidates.options.candidate_2);
  await vote(b, copy.candidates.options.candidate_2);
  await expectVotes(big, 2);
  for (const p of phones) await expectNoResults(p);
  await press(big, copy.presenter.close);
  await expectClosed(phones);
  await expectShare(big, copy.candidates.options.candidate_2, 100);
  await expectShare(big, copy.candidates.options.candidate_1, 0);
  for (const p of phones) await expectNoResults(p);

  await nextPhase(big, phones, copy.reveal);

  await press(big, copy.presenter.reset);
  await press(big, copy.presenter.resetConfirm);
  for (const p of phones) await expect(p.getByRole('heading', { name: copy.waiting.title })).toBeVisible();
  await expect(big.getByRole('heading', { name: copy.presenter.scanHint })).toBeVisible();

  // Votes back to zero: one new vote counts as 1, the old ones would make it 2. «0 voti» alone
  // proves nothing, the big screen shows it before its first read.
  await nextPhase(big, phones, copy.survey.question);
  await vote(a, copy.survey.options.never);
  await expectVotes(big, 1);
  await expectNoChoice([b]);
  await nextPhase(big, phones, copy.candidates.question);
  await vote(a, copy.candidates.options.candidate_2);
  await expectVotes(big, 1);
  await expectNoChoice([b]);

  for (const p of phones) expect(await p.evaluate(() => 'e2eSamePage' in window)).toBe(true);
});

for (const { name, options, css } of textAt200) {
  test(`every phone screen stays readable at 320×568 with text at 200% (${name})`, async ({ browser }) => {
    const big = await openPresenter(browser);
    await expect(big.getByRole('heading', { name: copy.presenter.scanHint })).toBeVisible();
    const p = await openPhone(browser, options, css);
    if (css) {
      const adjust = await p.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('-webkit-text-size-adjust'),
      );
      expect(adjust, 'text scaling applied').toBe('200%');
    }
    await expectReadable(p);

    await nextPhase(big, [p], copy.survey.question);
    await expectReadable(p);
    await vote(p, copy.survey.options.cant_live_without);
    await press(big, copy.presenter.close);
    await expectClosed([p]);
    await expectReadable(p);

    await nextPhase(big, [p], copy.candidates.question);
    await expectReadable(p);
    await vote(p, copy.candidates.options.candidate_2);
    await press(big, copy.presenter.close);
    await expectClosed([p]);
    await expectReadable(p);

    await nextPhase(big, [p], copy.reveal);
    await expectReadable(p);
  });
}
