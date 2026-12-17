// End-to-end checks of the whole payment flow. Run: npm run build && npm run e2e
// BROWSER=firefox|chromium (default chromium), NO_VT=1 simulates a browser without View Transitions.
import { spawn } from 'node:child_process';
import { chromium, firefox } from 'playwright';

const PORT = 4173;
const BASE = `http://127.0.0.1:${PORT}/?nointro`;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));

const browser = await (process.env.BROWSER === 'firefox' ? firefox : chromium).launch();
const results = [];
const check = (name, pass, extra = '') => results.push({ name, pass, extra });

async function page() {
  const p = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  if (process.env.NO_VT) await p.addInitScript(() => { document.startViewTransition = undefined; });
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.errors = errors;
  return p;
}
const fill = async (p, cvv = '123') => {
  await p.getByLabel('Cardholder name').fill('Asha Rao');
  await p.getByLabel('Card number').fill('4242424242424242');
  await p.getByLabel('Expiry (MM/YY)').fill('1230');
  await p.getByLabel('CVV').fill(cvv);
  await p.getByRole('button', { name: /^Pay/ }).click();
};
const code = async (p, c = '123456') => {
  const i = p.locator('input[autocomplete=one-time-code]');
  await i.waitFor();
  await i.fill(c);
  await p.getByRole('button', { name: 'Verify and pay' }).click();
};
const heading = (p, name) => p.getByRole('heading', { name }).waitFor({ timeout: 10000 });

try {
  // happy path through the bank page, receipt, back to home
  let p = await page();
  await p.goto(`${BASE}&outcome=success`);
  check('submit is disabled until the form is valid', await p.getByRole('button', { name: /^Pay/ }).isDisabled());
  await fill(p);
  await p.locator('input[autocomplete=one-time-code]').waitFor();
  await code(p, '000000');
  await p.getByText(/Incorrect code\. 2 attempts left/).waitFor({ timeout: 5000 }).then(() => check('wrong code shows attempts left', true), () => check('wrong code shows attempts left', false));
  await p.getByRole('button', { name: /bank's website/ }).click();
  check('bank page opens', await p.getByText('secure.examplebank.example').first().isVisible());
  await code(p);
  await heading(p, 'Payment successful');
  check('success hides the summary pane', (await p.locator('.summary').count()) === 0);
  check('receipt shows the total', await p.getByText('Total paid').isVisible());
  await p.getByRole('button', { name: 'Back to home' }).click();
  check('back to home shows a cleared form', (await p.getByLabel('Cardholder name').inputValue()) === '');
  check('no page errors (happy path)', p.errors.length === 0, p.errors.join('|'));

  // three wrong codes fail with no charge; retry asks for a new code
  p = await page();
  await p.goto(`${BASE}&outcome=success`);
  await fill(p);
  for (let i = 0; i < 3; i++) await code(p, '111111');
  await p.getByText(/Too many incorrect codes/).waitFor();
  await p.getByRole('button', { name: 'Retry payment' }).click();
  await heading(p, 'Verify your payment');
  check('retry after OTP failure returns to OTP', true);

  // wrong CVV: re-enter instead of retry, same transaction
  p = await page();
  await p.goto(`${BASE}&outcome=failed&decline=cvv`);
  await fill(p);
  await code(p);
  await heading(p, 'Payment failed');
  check('wrong CVV offers no Retry', (await p.getByRole('button', { name: 'Retry payment' }).count()) === 0);
  await p.getByRole('button', { name: 'Re-enter CVV' }).click();
  await p.getByText(/Attempt 2 of 3/).waitFor();
  check('CVV field is empty and focused', await p.evaluate(() => document.activeElement?.id === 'field-cvv' && document.activeElement.value === ''));
  await p.getByLabel('CVV').fill('456');
  await p.getByRole('button', { name: /^Pay/ }).click();
  await code(p);
  await heading(p, 'Payment failed');
  const rows = await p.evaluate(() => JSON.parse(localStorage.getItem('payment-history-v1')).state.history.length);
  check('CVV re-entry keeps one history row', rows === 1, String(rows));

  // other declines: Retry asks for a fresh code
  for (let i = 0; i < 10; i++) {
    p = await page();
    await p.goto(`${BASE}&outcome=failed`);
    await fill(p);
    await code(p);
    await heading(p, 'Payment failed');
    const retry = p.getByRole('button', { name: 'Retry payment' });
    if (await retry.count()) {
      await retry.click();
      await heading(p, 'Verify your payment');
      check('retry after a decline asks for a new code', true);
      break;
    }
    if (i === 9) check('retry after a decline asks for a new code', false, 'only CVV declines rolled');
  }

  // intro: plays on the first visit of a session, unmounts, and doesn't replay
  p = await page();
  await p.goto(`http://127.0.0.1:${PORT}/`);
  check('intro plays on first load', (await p.locator('.intro').count()) === 1);
  await p.locator('.intro').waitFor({ state: 'detached', timeout: 5000 }).then(() => check('intro unmounts by itself', true), () => check('intro unmounts by itself', false));
  check('form is usable after the intro', await p.getByLabel('Cardholder name').isEnabled());
  await p.reload();
  check('intro does not replay in the same session', (await p.locator('.intro').count()) === 0);

  // currency conversion and per-currency cap
  p = await page();
  await p.goto(BASE);
  await p.getByLabel('Currency').selectOption('USD');
  check('INR to USD converts at 92', (await p.getByLabel('Amount').inputValue()) === '46.52');
  await p.getByLabel('Currency').selectOption('INR');
  check('and back restores the exact amount', (await p.getByLabel('Amount').inputValue()) === '4280.00');
  await p.getByLabel('Currency').selectOption('USD');
  await p.getByLabel('Amount').fill('20000');
  await p.getByLabel('Amount').blur();
  check('USD cap message', await p.getByText('Maximum is $10,000.00').isVisible());

  // history filter
  p = await page();
  await p.goto(`${BASE}&outcome=success`);
  await fill(p); await code(p); await heading(p, 'Payment successful');
  await p.getByRole('button', { name: 'Back to home' }).click();
  await p.goto(`${BASE}&outcome=failed&decline=cvv`);
  await fill(p); await code(p); await heading(p, 'Payment failed');
  await p.getByRole('button', { name: /History/ }).click();
  await p.getByRole('button', { name: 'Succeeded' }).click();
  check('history filter shows only successes', (await p.locator('.history-row').count()) === 1);
} finally {
  await browser.close();
  server.kill();
}
for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.name} ${r.extra}`);
process.exit(results.every((r) => r.pass) ? 0 : 1);
