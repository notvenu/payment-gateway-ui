/** Who is being paid and for what. Edit here to rebrand the page. */
export const MERCHANT = {
  name: 'Brightwater Studio',
  initials: 'BW',
  invoice: 'INV-20418',
  description: 'Website design, December',
  due: '28 Dec 2026',
  amount: '4280.00',
} as const;

/** Fixed demo rate used when the currency selector changes the amount. */
export const INR_PER_USD = 92;

/** The issuing bank used by the simulated verification step. Fictional; nothing here is a real bank. */
export const BANK = {
  name: 'Example Bank',
  initials: 'EB',
  host: 'secure.examplebank.example', // reserved .example TLD: cannot resolve to a real site
  otp: '123456', // the simulation accepts only this code
} as const;
