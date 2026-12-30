import { Asset } from "@/lib/market";
import { BOND_FUNDS } from "../../server/bonds.js";
import { US_LIST, usId } from "../../server/us.js";
import { isAddedStock } from "@/lib/stocks";

// Simple explanations for people who are new to the market.

const ABOUT: Record<string, string> = {
  xau: "24K is pure gold (99.9%), used for coins and bars. It usually rises when people are worried about the economy or when the rupee becomes weaker.",
  xau22k: "22K is about 91.6% gold mixed with stronger metal. Most Indian jewellery uses it. Shops also add making charges and GST.",
  xag: "Silver is used in jewellery, electronics and solar panels. Its price usually moves more sharply than gold.",
  "gold-usd": "The world price of pure gold for one ounce (31.1 grams), in dollars. Shop prices are higher: they include tax, import duty and making charges, and differ in each country.",
  "silver-usd": "The world price of silver for one ounce (31.1 grams), in dollars. Shop prices are higher.",
  platinum: "A rare metal used in car parts and jewellery. It depends a lot on demand from car makers.",
  palladium: "A rare metal used mainly in petrol car exhaust systems.",
  copper: "Used in wires, buildings and electric vehicles. People watch it because demand often grows when the world economy grows.",
  steel: "Used in buildings, cars and machines. This is the Chinese price for steel bars, per tonne in yuan.",
  diamond: "An average shop price for a common small diamond. Real prices depend on cut, colour, clarity and carat.",
  coal: "Used for electricity and steel. India imports a lot of it, so it affects power companies.",
  crude: "WTI, the US oil price per barrel. India imports most of its oil, so high prices can push up fuel costs and inflation.",
  brent: "The oil price used by most of the world, including India. It affects petrol, diesel, airlines and paint companies.",
  "natural-gas": "The US natural gas price. It changes quickly with weather and storage levels.",
  nifty50: "The average move of 50 of India's largest companies on the NSE. When news says \"the market is up\", it usually means Nifty or Sensex.",
  sensex: "The average move of 30 large companies on the BSE, India's oldest stock exchange.",
  niftybank: "Follows large Indian banks. It reacts strongly to RBI interest rate decisions.",
  niftyit: "Follows large Indian IT companies. They earn a lot in dollars, so the US economy matters to them.",
  nifty100: "India's 100 largest companies: Nifty 50 plus the next 50.",
  niftymidcap: "100 medium-size companies. They can grow faster than large ones, but they also fall more.",
  niftysmallcap: "Smaller companies. Bigger possible gains, and much bigger risk.",
  niftypharma: "Follows large Indian medicine companies.",
  "india-vix": "The \"fear meter\". It shows how much movement traders expect in Nifty over the next 30 days. A higher number means more nervous traders.",
  petrol: "The pump price in Chennai. It includes central and state taxes, so it is different in each city.",
  diesel: "The pump price in Chennai. Diesel moves trucks and buses, so its price affects the cost of most goods.",
  btc: "The first and largest cryptocurrency. It trades all day, every day, and its price can change very fast. India taxes crypto gains at a high rate.",
  eth: "The second-largest cryptocurrency. It is also used to run apps on its own network. Its price can change very fast.",
  "dow-futures": "Shows where traders expect the Dow Jones to open. Useful before the US market opens.",
  dow: "30 large US companies.",
  sp500: "500 large US companies. Often used as the measure of the whole US market.",
  nasdaq: "Many US technology companies, such as Apple, Microsoft and Nvidia.",
  nikkei: "225 large Japanese companies.",
  hangseng: "Large companies on the Hong Kong exchange, including many Chinese ones.",
  dax: "40 large German companies.",
  ftse: "100 large companies on the London exchange.",
  aex: "The largest companies on the Amsterdam exchange, such as ASML and ING.",
  iseq: "Companies on the Irish exchange in Dublin, such as Ryanair and Bank of Ireland.",
  shanghai: "Companies on the Shanghai exchange in China.",
  reliance: "Oil and chemicals, Jio telecom and retail shops.",
  hdfcbank: "One of India's largest private banks.",
  bhartiartl: "Airtel: mobile and internet services in India and Africa.",
  icicibank: "One of India's largest private banks.",
  sbin: "State Bank of India: the largest government-owned bank.",
  tcs: "Tata Consultancy Services: IT services for companies around the world.",
  bajfinance: "Loans for consumers and small businesses.",
  lt: "Larsen & Toubro: builds roads, metros, power plants and factories.",
  sunpharma: "India's largest medicine company.",
  kotakbank: "A large private bank.",
  hindunilvr: "Daily products such as Surf Excel, Dove, Lux and Horlicks.",
  infy: "Infosys: IT services for companies around the world.",
  axisbank: "A large private bank.",
  titan: "Tanishq jewellery, watches and eyewear. Part of the Tata group.",
  maruti: "Maruti Suzuki: India's largest car maker.",
  eternal: "Owner of Zomato (food delivery) and Blinkit (quick delivery).",
  itc: "Cigarettes, packaged food such as Aashirvaad and Sunfeast, paper and farming.",
  ntpc: "Government-owned company and India's largest electricity producer.",
  asianpaint: "India's largest paint company. Oil prices affect its costs.",
  tatasteel: "One of India's largest steel makers.",
  "abb": "Electrical equipment, motors and automation for factories.",
  "adaniensol": "Carries electricity over long lines and supplies homes in Mumbai.",
  "adanient": "The main Adani company: airports, coal trading and new energy.",
  "adanigreen": "Makes electricity from solar and wind.",
  "adaniports": "India's largest private port company.",
  "adanipower": "Makes electricity, mostly from coal.",
  "ambujacem": "A large cement maker. Part of the Adani group.",
  "apollohosp": "Hospitals, pharmacies and online health services.",
  "dmart": "DMart supermarkets, known for low prices.",
  "bse": "Runs the Bombay Stock Exchange. It earns more when people trade more.",
  "bajaj-auto": "Pulsar and other bikes, and three-wheelers. It also exports a lot.",
  "bajajfinsv": "Owns Bajaj Finance and insurance businesses.",
  "bajajhldng": "Holds shares of other Bajaj companies.",
  "bankbaroda": "A large government-owned bank.",
  "bel": "Government-owned maker of radars and electronics for defence.",
  "bpcl": "Government-owned company with refineries and petrol pumps.",
  "boschltd": "Parts for cars and trucks. Part of the German Bosch group.",
  "britannia": "Biscuits such as Good Day and Marie Gold, bread and dairy.",
  "cgpower": "Motors, transformers and railway equipment.",
  "canbk": "A large government-owned bank, based in Bengaluru.",
  "cholafin": "Vehicle and home loans. Part of the Murugappa group, Chennai.",
  "cipla": "A large medicine company, strong in breathing medicines.",
  "coalindia": "Government-owned. It mines most of India's coal.",
  "cumminsind": "Diesel engines and power generators.",
  "dlf": "One of India's largest property builders.",
  "divislab": "Makes the active ingredients used in medicines.",
  "drreddy": "A large medicine company that sells a lot in the US.",
  "eichermot": "Royal Enfield motorcycles, and trucks with Volvo.",
  "gail": "Government-owned company that moves natural gas through pipelines.",
  "godrejcp": "Soap, hair colour and Good Knight mosquito products.",
  "grasim": "Fibre, chemicals and Birla Opus paint. It also owns most of UltraTech Cement.",
  "hcltech": "IT services and software for companies around the world.",
  "hdfcamc": "Runs HDFC mutual funds. It earns more when markets rise.",
  "hdfclife": "Life insurance. Part of the HDFC Bank group.",
  "hindalco": "Aluminium and copper. Part of the Aditya Birla group.",
  "hal": "Government-owned maker of aircraft and helicopters such as Tejas.",
  "hindzinc": "India's largest zinc maker, and a large silver producer.",
  "powerindia": "Equipment for electricity grids.",
  "hyundai": "Cars such as Creta and i20.",
  "ioc": "Government-owned. India's largest fuel seller, with refineries and pumps.",
  "irfc": "Government-owned company that raises money for Indian Railways.",
  "indigo": "India's largest airline.",
  "jswsteel": "One of India's largest steel makers.",
  "jindalstel": "A large steel maker, based on its own mines and plants.",
  "jiofin": "Loans, payments and mutual funds. Separated from Reliance.",
  "ltm": "IT services, formerly LTIMindtree. Part of the Larsen & Toubro group.",
  "m&m": "SUVs such as Scorpio and Thar, and India's largest tractor maker.",
  "maxhealth": "A large hospital chain, mainly in north India.",
  "mazdock": "Government-owned. Builds warships and submarines in Mumbai.",
  "muthootfin": "India's largest gold loan company. The gold price affects it.",
  "nestleind": "Maggi, Nescafe, KitKat and baby food.",
  "ongc": "Government-owned. India's largest oil and gas producer.",
  "pidilitind": "Fevicol, Fevikwik and Dr. Fixit.",
  "polycab": "Wires, cables and fans.",
  "pfc": "Government-owned company that lends to power projects.",
  "powergrid": "Government-owned. Carries most of India's electricity between states.",
  "pnb": "Punjab National Bank: a large government-owned bank.",
  "sbilife": "Life insurance. Part of State Bank of India.",
  "motherson": "Mirrors, wiring and other parts for car makers around the world.",
  "shriramfin": "Loans for used trucks, vehicles and small businesses.",
  "enrin": "Power equipment. Separated from Siemens India in 2025.",
  "siemens": "Automation, railways and electrical equipment.",
  "solarinds": "Explosives for mining, and ammunition for defence. Not solar panels!",
  "tvsmotor": "Apache, Jupiter and iQube bikes and scooters. Based in Chennai.",
  "tatacap": "Loans for people and businesses. Part of the Tata group.",
  "tataconsum": "Tata Tea, Tata Salt and Tata Sampann foods.",
  "tmcv": "The truck and bus part of Tata Motors.",
  "tmpv": "The car part of Tata Motors: Nexon, Punch, and Jaguar Land Rover.",
  "tatapower": "Makes and supplies electricity, with a growing solar business.",
  "techm": "IT services, strong in telecom. Part of the Mahindra group.",
  "torntpharm": "Medicines for heart, brain and stomach problems.",
  "trent": "Zudio and Westside fashion shops. Part of the Tata group.",
  "ultracemco": "India's largest cement maker.",
  "unionbank": "A large government-owned bank.",
  "vbl": "Makes and sells Pepsi drinks in India and other countries.",
  "vaml": "The aluminium business separated from Vedanta.",
  "vedl": "Mining and metals. Known for large dividends and also debt.",
  "idea": "The Vi mobile network. It has a very large debt, so the risk is high.",
  "wipro": "IT services for companies around the world.",
  "zyduslife": "A large medicine and vaccine company from Ahmedabad.",
};

const US_ABOUT = new Map((US_LIST as [string, string, string, string][]).map(([symbol, , , about]) => [usId(symbol), about]));

const BONDS_ABOUT = new Map((BOND_FUNDS as [string, string, string][]).map(([id, , about]) => [id, about]));

export function aboutAsset(asset: Asset) {
  if (BONDS_ABOUT.has(asset.id)) return BONDS_ABOUT.get(asset.id)!;
  if (asset.id.endsWith(".US")) {
    if (/\b-?[1-9](\.\d+)?x\b/i.test(asset.name)) return "Careful: this fund multiplies daily gains and losses. It can lose most of its value quickly and is made for expert traders, not for keeping.";
    return `${asset.fee !== null ? "A fund" : "A share"} listed in the US, priced in dollars. Before you buy, read what it does and check its risk. Your result in rupees also depends on the dollar rate.`;
  }
  if (isAddedStock(asset.id)) {
    return `Listed on ${asset.id.endsWith(".BO") ? "BSE" : "NSE"}, one of India's two main share markets. Before you buy, read what the company does and check its profit and debt. Small companies can rise and fall very fast.`;
  }
  if (ABOUT[asset.id]) return ABOUT[asset.id];
  if (US_ABOUT.has(asset.id)) return US_ABOUT.get(asset.id)!;
  if (asset.category === "currencies") {
    return `How many rupees you pay for one ${asset.name}. If this number goes up, the rupee is weaker: imports and foreign travel cost more, but exporters earn more.`;
  }
  return "";
}

export const FIRST_STEPS = [
  ["Protect yourself first", "Emergency savings and insurance come before investing. See the list at the bottom of this page."],
  ["Know what you are buying", "A share is a small part of a real company. Learn how the company earns money before you buy."],
  ["Start with the whole market", "An index fund follows an index such as Nifty 50. Your money is spread over many companies, not just one."],
  ["Invest a fixed amount every month", "This is called a SIP. You buy more units when prices are low and fewer when prices are high."],
  ["Give it time", "Prices jump up and down every day. For shares, many people plan for 5 years or more."],
  ["Spread your money", "Do not put everything in one share or one type of investment. Open \"Diversify\" above to see how."],
] as const;

/** What to have before the first investment, in this order. */
export const BEFORE_INVESTING = [
  ["Emergency savings", "Keep money for 6 to 12 months of expenses in a bank account, fixed deposit or liquid fund. If you spend ₹30,000 a month, that is at least ₹1,80,000. It helps when you lose a job or need money quickly."],
  ["Health insurance for yourself", "One hospital stay can eat up years of savings. SEBI's money check suggests at least ₹5 lakh, or half of your yearly income if that is more. Have your own policy too: the one from your company usually ends when you leave the job."],
  ["Family health insurance", "A family floater is one policy that all members share. If one person uses it all, less is left for the others that year. For parents, a separate policy is often better, because the price depends on the oldest person."],
  ["Term insurance", "Needed if someone depends on your income. Your family gets a large amount if you die in the chosen years. You get nothing back if you live, and that is why it is cheap. A common rule: 10 to 15 times your yearly income, until you plan to retire."],
  ["Pay back costly loans", "Credit card debt can cost more than 35% a year. No investment gives that safely, so pay it back first. The Loan Planner shows the best order."],
  ["A minimum to save, and a plan", "Decide a fixed amount for every month, such as 20% of your salary, or less at the start. Write down what the money is for, how much you need and when. The date decides where to invest."],
] as const;

export const INSURANCE_TIPS = [
  "Tell the insurance company about every illness, and about smoking. Hidden facts are a common reason why a claim is refused.",
  "Illnesses that you already have can be covered only after a waiting time, of up to 3 years. So buy while you are young and healthy.",
  "You can return a new policy within 30 days if you do not like the rules in it.",
  "Do not mix insurance and investment. Plans that promise both usually give little insurance and low growth for a high price.",
  "Check the limit for room rent, the part you must pay yourself (co-pay), and which hospitals near you are cashless.",
  "Add a nominee to every policy, bank account and Demat account, and tell your family where the papers are.",
];

export const BEFORE_SOURCES: Source[] = [
  ["SEBI investor website", "https://investor.sebi.gov.in/"],
  ["NISM: financial planning", "https://www.nism.ac.in/financial-planning-a-journey-to-financial-freedom-security-and-prosperity"],
  ["IRDAI: health insurance", "https://policyholder.gov.in/web/guest/health-dept"],
];

export const WORDS = [
  ["Share (stock)", "A small part of a company. If the company does well, your part can become more valuable. It can also lose value."],
  ["Index", "One number that shows how a group of companies is moving. Example: Nifty 50."],
  ["NSE and BSE", "India's two main stock exchanges, where shares are bought and sold. Normal hours are 9:15 am to 3:30 pm, Monday to Friday, except holidays."],
  ["Demat account", "An online account that holds your shares. You need one to buy shares in India."],
  ["Day range", "The lowest and highest price today."],
  ["52-week range (52W)", "The lowest and highest price in the last year. Near the high does not mean \"sell\", and near the low does not mean \"cheap\"."],
  ["P/E ratio", "The share price divided by the company's yearly profit per share. A P/E of 20 means you pay ₹20 for ₹1 of yearly profit. Compare it only with similar companies."],
  ["Market cap", "The total value of all shares of a company. It shows how big the company is."],
  ["Bull and bear market", "Bull: prices keep rising. Bear: prices keep falling, usually 20% or more from the top."],
  ["Large, mid and small cap", "Large, medium and small companies, by market cap. Smaller companies can grow faster, but they also fall more."],
  ["ETF", "A fund you can buy and sell like one share. One ETF can hold hundreds of companies, or gold. Example: Invesco QQQ holds 100 large Nasdaq companies."],
  ["Yearly fee (expense ratio)", "What a fund takes every year for its work. With 0.20%, you pay about 20 cents a year for every $100. If two funds hold the same things, the lower fee is usually better."],
  ["Mutual fund", "Many people put money together, and a company buys shares or bonds with it. You own a small part of everything in the fund."],
  ["NAV", "The price of one unit of a mutual fund. It changes once a day. A low NAV does not mean the fund is cheap: compare the growth in %."],
  ["Arbitrage", "Buying a thing where it is cheaper and selling it at the same time where it costs more. The profit is small, but it does not depend on the price going up."],
  ["Diversification", "Spreading your money over different things, so that one bad result does not hurt you much."],
  ["Direct and Regular plan", "The same fund with two prices. Direct: you buy it yourself and pay a lower fee. Regular: a seller gets a part of the fee every year."],
  ["Growth and IDCW", "Growth: the profit stays in the fund and grows. IDCW: the fund pays out some money at times, and its price falls by the same amount."],
  ["Bond", "A loan that you give to the government or a company. You get interest, and the money comes back on a fixed date."],
  ["Yield", "What a bond earns in one year at today's price, in %. When the price of a bond falls, its yield rises."],
  ["Repo rate", "The interest that banks pay when they borrow from the Reserve Bank of India. It moves the interest of loans and deposits."],
  ["Inflation", "How fast prices in shops rise. With 5% inflation, things for ₹100 cost ₹105 one year later."],
  ["GDP", "The value of everything a country makes in one year. It shows how big the economy is."],
  ["Dividend", "A part of the profit that some companies pay to their shareholders."],
  ["Volatility", "How fast and how much a price moves. More volatility means more risk."],
  ["Futures", "An agreement to buy or sell later at a price fixed now. Futures and options are very risky for beginners. SEBI studies found that most individual traders lose money in them."],
] as const;

export const STAY_SAFE = [
  "No one can promise a fixed or guaranteed profit from shares. If someone does, it is a warning sign.",
  "Do not follow \"sure tips\" from Telegram, WhatsApp or YouTube.",
  "Use only brokers and advisers registered with SEBI. You can check them on sebi.gov.in.",
  "Never share your OTP, password or Demat PIN.",
  "Do not borrow money to buy shares.",
];

export type Source = readonly [name: string, url: string];

export interface Guide {
  id: string;
  tab: string;
  title: string;
  intro: string;
  steps: readonly (readonly [title: string, text: string])[];
  choice: { title: string; rows: readonly (readonly [name: string, text: string])[] };
  risks: readonly string[];
  sources?: readonly Source[];
}

export const GUIDES: Guide[] = [
  {
    id: "mutual-funds",
    tab: "Mutual funds",
    title: "Mutual funds in 5 minutes",
    intro: "Many people put money together. A fund company buys many shares or bonds with it. You own a small part of everything.",
    steps: [
      ["What you buy", "You buy units. The price of one unit is called NAV and changes once a day. If you invest ₹1,000 and the NAV is ₹50, you get 20 units."],
      ["How you earn", "If the shares or bonds in the fund become more valuable, the NAV rises. If they fall, the NAV falls too. Nothing is guaranteed."],
      ["Choose the time first", "Money you need within 1 year: liquid funds or a bank deposit. 1 to 3 years: short bond funds. More than 5 years: share funds can make sense."],
      ["Start simple", "An index fund copies an index such as Nifty 50 and has a low fee. Many beginners start with one index fund."],
      ["Take the Direct plan", "Direct and Regular are the same fund, but Direct has a lower yearly fee. Over many years the difference can be large."],
      ["Invest every month", "With a SIP, a fixed amount goes in every month, often from ₹100 or ₹500. You buy more units when prices are low."],
      ["What you need", "PAN, a KYC check and a bank account. You can buy on the website of the fund company or in an app registered with SEBI. No Demat account is needed."],
      ["Look once or twice a year", "Compare your fund with funds of the same type over 3 and 5 years, not over 1 week. Use the Compare button on the Mutual Funds page."],
    ],
    choice: {
      title: "Which type is for what?",
      rows: [
        ["Index fund", "Copies Nifty 50 or another index. Low fee, no guessing by a manager."],
        ["Large cap", "Big companies. Moves less than small companies, but still falls in bad years."],
        ["Flexi cap", "The manager can choose big, medium and small companies."],
        ["Mid and small cap", "Can grow faster and can fall by half. Only for a long time."],
        ["ELSS", "A share fund with a 3-year lock. It can save tax in the old tax system."],
        ["Shares + bonds (hybrid)", "A mix, so it moves less than a pure share fund."],
        ["Bond and liquid funds", "Loans to the government and companies. Calmer, with lower growth."],
        ["Arbitrage", "Earns from a small price difference. Calm, for 3 months or more."],
      ],
    },
    risks: [
      "Last year's best fund is often not next year's best fund. Do not choose only by the highest number.",
      "Five funds of the same type mostly hold the same companies. Two or three different funds are enough for many people.",
      "Some funds take an exit fee if you sell early, often within 1 year. Read it before you buy.",
      "Do not stop your SIP only because the market falls. That is when you buy at lower prices.",
      "Tax is different for share funds and bond funds, and the rules change. Check the rule of this year before you sell.",
    ],
  },
  {
    id: "arbitrage",
    tab: "Arbitrage funds",
    title: "Arbitrage funds in 5 minutes",
    intro: "Arbitrage means: buy where it is cheap and sell where it costs more, at the same time. The fund earns the small difference, and it does not matter if the market goes up or down.",
    steps: [
      ["One share, two prices", "The same share has a price for today and a price for a later date, called the futures price. The later price is often a little higher."],
      ["What the fund does", "Today it buys the share for ₹1,000 and sells the future for ₹1,005. The ₹5 difference is now fixed."],
      ["If the price rises to ₹1,100", "The share earns ₹100 and the future loses ₹95. ₹5 is left."],
      ["If the price falls to ₹900", "The share loses ₹100 and the future earns ₹105. Again ₹5 is left. On the last day both prices are the same, so this works."],
      ["What you can expect", "Usually about the same as a liquid fund, before tax. It is not made to grow fast like a share fund, and the return is not fixed."],
      ["Why people buy it: tax", "It is taxed like a share fund: 20% on the profit if you sell within 1 year. After 1 year 12.5%, and only on share profits above ₹1.25 lakh in a year. Profit from a liquid fund is taxed like your salary."],
    ],
    choice: {
      title: "Arbitrage, liquid fund or deposit?",
      rows: [
        ["Arbitrage fund", "For money you do not need for 3 months or more. Mostly useful if you pay 30% income tax."],
        ["Liquid fund", "For some days or weeks, and for emergency savings. Often better if you pay little or no income tax."],
        ["Bank deposit", "A fixed return, and up to ₹5 lakh per bank is insured. The interest is taxed like your salary."],
        ["Share fund", "For 5 years or more. Can grow much more, and can fall much more."],
      ],
    },
    risks: [
      "It can lose a little in some weeks. For the Kotak and HDFC funds, about 1 week in 20 was negative in 2024 to 2026, but no period of 3 months.",
      "When many people buy these funds, or trading taxes rise, the returns fall.",
      "There is often a small exit fee if you sell in the first weeks. Example: Kotak takes 0.25% within 30 days.",
      "The money needs a few working days to reach your bank, so do not use it for emergencies.",
      "A part of the fund is in deposits and short bonds. Look at what it holds.",
      "These are the tax rules of 2026-27. Check them again before you sell.",
    ],
    sources: [["HDFC Bank: fund tax 2026-27", "https://www.hdfc.bank.in/blogs/mutual-funds/mutual-fund-taxation-in-fy-2026-27"], ["Bajaj AMC: arbitrage tax", "https://www.bajajamc.com/knowledge-centre/arbitrage-fund-taxation"]],
  },
  {
    id: "diversify",
    tab: "Diversify",
    title: "How to diversify your portfolio",
    intro: "To diversify means to spread your money, so that one bad company, sector or country cannot hurt you much. It lowers the risk, but it does not remove it.",
    steps: [
      ["Different kinds of investment", "Shares for growth, bonds and deposits for calm, a little gold for a crisis. They often do not fall at the same time."],
      ["Many companies", "If one share is 50% of your money and falls by half, you lose 25%. If it is 5% of your money, you lose only 2.5%."],
      ["Different sectors", "Five bank shares are not diversified: one RBI decision moves them all. Mix banks, IT, medicine, daily goods and others."],
      ["Big and small companies", "Let large companies or an index fund be the main part. Keep mid and small companies as the smaller part."],
      ["More than one country", "A US or world fund helps when India has a bad year. The dollar rate also changes the result."],
      ["Different days", "Invest every month (SIP) and not everything on one day. Then you do not buy everything at the highest price."],
      ["Check once a year", "If shares grew from 60% to 75% of your money, put new money into the other parts until the mix is right again. This is called rebalancing."],
      ["See your own mix", "Add your shares and funds on the My Stocks page. The chart there shows each sector in %, and warns you when one is too big."],
    ],
    choice: {
      title: "Examples of a mix (to learn from, not advice)",
      rows: [
        ["Need it in under 3 years", "Almost all in deposits, liquid funds or short bonds. Little or nothing in shares."],
        ["3 to 5 years, careful", "About 30% shares, 60% bonds and deposits, 10% gold."],
        ["5 to 10 years, middle", "About 60% shares, 30% bonds and deposits, 10% gold."],
        ["10 years or more, can wait", "About 75% shares, 15% bonds and deposits, 10% gold."],
        ["Simple start", "One Nifty 50 index fund, a bank deposit and a small gold fund already cover three kinds."],
      ],
    },
    risks: [
      "Many funds do not mean more safety. Five large cap funds hold mostly the same companies.",
      "In a big crash almost all shares fall together. That is why bonds, deposits and emergency savings matter.",
      "The shares of the company you work for are a double risk: you could lose the job and the money together.",
      "A house is also an investment. If most of your money is in one house, you are not diversified.",
      "Thirty small shares are hard to follow. For most beginners, one or two funds do this work better.",
    ],
    sources: [["SEBI investor website", "https://investor.sebi.gov.in/"], ["NISM: financial planning", "https://www.nism.ac.in/financial-planning-a-journey-to-financial-freedom-security-and-prosperity"]],
  },
  {
    id: "bonds",
    tab: "Bonds",
    title: "Bonds in 5 minutes",
    intro: "With a share you own a part of a company. With a bond you lend money and get interest. A bond is usually calmer than a share, but it is not free of risk.",
    steps: [
      ["What a bond is", "You lend ₹10,000 to the government for 10 years at 7%. You get ₹700 every year, and after 10 years your ₹10,000 comes back."],
      ["Three words to know", "Face value: the money that comes back at the end. Coupon: the yearly interest. Maturity: the day when the money comes back."],
      ["What yield means", "Bonds are sold again every day, and the price moves. The yield is what you really earn at today's price. Pay less than the face value and your yield is higher than the coupon."],
      ["Price and interest move opposite", "New bonds pay 8% and yours pays 7%? Then nobody pays the full price for yours, so its price falls. When interest rates fall, old bonds become more valuable."],
      ["The repo rate matters", "RBI sets the repo rate about every two months. When it goes up, bond prices usually fall and new deposits pay more. When it goes down, the opposite happens."],
      ["Longer means more movement", "If interest rises by 1 percentage point, a 2-year bond loses about 2% of its price, and a 10-year bond about 7%."],
      ["How to buy government bonds", "On RBI Retail Direct (rbiretaildirect.org.in) you can buy directly from the government, without a fee, usually from ₹10,000. Share apps also sell them."],
      ["The easy way", "A bond fund or a bond ETF holds many bonds for you, and you can start with a small amount. See the Bonds page."],
    ],
    choice: {
      title: "Kinds of bonds, safest first",
      rows: [
        ["Treasury bill (T-bill)", "A loan to the government for 91, 182 or 364 days. You pay less now and get the full amount later."],
        ["Government bond (G-Sec)", "A loan to the government of India for many years. The government almost surely pays, but the price moves."],
        ["State bond (SDL)", "A loan to a state such as Tamil Nadu. It usually pays a little more than a G-Sec."],
        ["PSU bond", "A loan to a government-owned company, such as Power Finance or Railway Finance."],
        ["Company bond (AAA to A)", "A loan to a company. AAA is the best rating. A lower rating pays more because the risk is higher."],
        ["Below BBB, or no rating", "High interest and a real chance to lose your money. Not for beginners."],
      ],
    },
    risks: [
      "Very high interest is a warning. If deposits pay 7% and a bond pays 13%, the company has a higher chance of not paying back.",
      "Bonds are not covered by the bank deposit insurance.",
      "Some bonds are hard to sell before the end. Buy a bond only if you can wait until its last day.",
      "Interest from most bonds is added to your income and taxed. Compare what is left after tax.",
      "If prices in shops rise by 6% and your bond pays 6%, you have not really earned anything.",
    ],
  },
  {
    id: "economy",
    tab: "Economy & gold",
    title: "The economy in 5 minutes",
    intro: "These numbers are in the news every week. They move shares, bonds, gold and the interest on your loan.",
    steps: [
      ["GDP", "The value of everything a country makes in one year. A growing GDP usually means more jobs and more profit for companies."],
      ["GDP per person", "GDP divided by the number of people. India's GDP is one of the biggest in the world, but per person it is still low."],
      ["Inflation", "How fast prices in shops rise. RBI wants it near 4%, and between 2% and 6%."],
      ["Repo rate", "When inflation is too high, RBI raises the repo rate. Loans cost more, people spend less, and prices rise more slowly."],
      ["Why countries buy gold", "Gold does not depend on any other country, and nobody can block it. So central banks keep a part of their savings in gold."],
      ["What it means for you", "Big buying by central banks can support the gold price, but it does not promise that gold will rise."],
    ],
    choice: {
      title: "If interest rates go up, usually…",
      rows: [
        ["Home loan", "The monthly payment, or the number of years, goes up."],
        ["Bank deposit", "New deposits pay more. Old ones stay the same."],
        ["Bond prices", "Fall. Long bonds fall the most."],
        ["Shares", "Often under pressure, mainly property, car and loan companies."],
        ["Gold", "Often weaker, because gold pays no interest. In a crisis it can still rise."],
      ],
    },
    risks: [
      "\"Usually\" is not \"always\". Markets often move before the news, because people expect it.",
      "GDP numbers are estimates and are corrected later.",
      "Do not buy or sell only because of one number in the news.",
    ],
  },
];
