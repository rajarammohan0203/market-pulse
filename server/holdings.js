// What a mutual fund really owns, for the Fund Overlap page.
// Every fund house must publish this each month. Capital Friends collects the files and shares them (CC BY 4.0).
import { getHoldingsFile } from './sources.js';
import { FundError, askedFunds } from './funds.js';
import { createBudget, parseHoldings } from './lib.js';

const HOUR = 3600_000;
const KEEP_FOR = 12 * HOUR;
const RETRY_AFTER = 30_000;
const MAX_WAIT = 9000;
const MAX_SAVED = 300; // so strange requests cannot fill the memory

const takeCall = createBudget(60);
const saved = new Map(); // code -> { promise, value, until }

const isMissing = (err) => /HTTP 404/.test(err.message);

async function load(code) {
  const { scheme } = await getHoldingsFile(`latest/funds/${code}.json`);
  if (!/^latest\/[a-z0-9-]+\/[a-z0-9-]+\.json$/.test(scheme?.path)) throw new Error('strange address');
  return parseHoldings(await getHoldingsFile(scheme.path));
}

function holdingsOf(code) {
  const old = saved.get(code);
  if (old?.until > Date.now()) return old.promise;
  takeCall();
  const entry = { value: old?.value, until: Date.now() + KEEP_FOR };
  entry.promise = load(code).then((value) => (entry.value = value)).catch((err) => {
    if (isMissing(err) && !entry.value) return null; // this fund is not in the collection
    console.error(`❌ holdings of ${code}: ${err.message}`);
    entry.until = Date.now() + RETRY_AFTER;
    if (entry.value) return entry.value; // last month's list is still useful, and shows its month
    throw err;
  });
  entry.promise.catch(() => {}); // the visitor may stop waiting before this fails
  saved.delete(code);
  saved.set(code, entry);
  if (saved.size > MAX_SAVED) saved.delete(saved.keys().next().value);
  return entry.promise;
}

/** The shares inside one to three funds. A fund without a list has holdings: null. */
export async function getHoldings(input) {
  const funds = await askedFunds(input);
  const jobs = funds.map(({ code }) => holdingsOf(code));
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new FundError('The lists of shares need more time. Please try again in a moment.', 503)), MAX_WAIT);
  });
  try {
    const lists = await Promise.race([Promise.all(jobs), late]);
    return { funds: funds.map(({ code, name, plan, category }, i) => ({ code, name, plan, category, holdings: lists[i] })) };
  } catch (err) {
    if (err.status) throw err;
    throw new FundError('The lists of shares are not available right now. Please try again soon.', 502);
  } finally {
    clearTimeout(timer);
  }
}
