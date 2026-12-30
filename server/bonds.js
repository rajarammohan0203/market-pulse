// Bond funds that trade on NSE like a share. The server and the browser both use this list.
// Checked against Yahoo on 28 December 2026: these five trade every day.

/** [id, name, simple explanation] */
export const BOND_FUNDS = [
  ['EBBETF0430.NS', 'Bharat Bond ETF 2030', 'Holds bonds of government-owned companies until April 2030, then pays the money back. If you keep it until then, small price moves in between matter less.'],
  ['EBBETF0431.NS', 'Bharat Bond ETF 2031', 'Holds bonds of government-owned companies until April 2031, then pays the money back. If you keep it until then, small price moves in between matter less.'],
  ['EBBETF0433.NS', 'Bharat Bond ETF 2033', 'Holds bonds of government-owned companies until April 2033, then pays the money back. A longer time means bigger price moves on the way.'],
  ['GILT5YBEES.NS', 'Nippon 5-Year Government Bonds', 'Holds Indian government bonds of about 5 years. The government will almost surely pay, but the price still falls when interest rates rise.'],
  ['LTGILTBEES.NS', 'Nippon 8-13 Year Government Bonds', 'Holds long Indian government bonds. The price moves more than with short bonds: it falls when interest rates rise, and rises when they fall.'],
];

/** Every change of the RBI repo rate since 2020. Source: BIS and RBI. The app always reads the rate of today from RBI. */
export const REPO_CHANGES = [
  ['2020-03', 4.4], ['2020-05', 4], ['2022-05', 4.4], ['2022-06', 4.9], ['2022-08', 5.4], ['2022-09', 5.9], ['2022-12', 6.25],
  ['2023-02', 6.5], ['2025-02', 6.25], ['2025-04', 6], ['2025-06', 5.5], ['2025-12', 5.25], ['2026-10', 5.5], ['2026-12', 6],
];
