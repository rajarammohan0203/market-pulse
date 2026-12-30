// The money of each country, by ISO country code. Used for salaries.
const COUNTRIES = {
  EUR: 'AND AUT BEL BGR CYP DEU ESP EST FIN FRA GRC HRV IRL ITA KOS LTU LUX LVA MLT MNE NLD PRT SMR SVK SVN',
  USD: 'USA ECU SLV PRI TLS FSM MHL PLW', XOF: 'BEN BFA CIV GNB MLI NER SEN TGO', XAF: 'CMR CAF TCD COG GNQ GAB', XCD: 'ATG DMA GRD KNA LCA VCT', AUD: 'AUS KIR NRU TUV', CHF: 'CHE LIE',
  AED: 'ARE', AFN: 'AFG', ALL: 'ALB', AMD: 'ARM', AOA: 'AGO', ARS: 'ARG', AWG: 'ABW', AZN: 'AZE', BAM: 'BIH', BBD: 'BRB', BDT: 'BGD', BHD: 'BHR', BIF: 'BDI', BND: 'BRN', BOB: 'BOL', BRL: 'BRA', BSD: 'BHS',
  BTN: 'BTN', BWP: 'BWA', BYN: 'BLR', BZD: 'BLZ', CAD: 'CAN', CDF: 'COD', CLP: 'CHL', CNY: 'CHN', COP: 'COL', CRC: 'CRI', CVE: 'CPV', CZK: 'CZE', DJF: 'DJI', DKK: 'DNK', DOP: 'DOM', DZD: 'DZA', EGP: 'EGY',
  ETB: 'ETH', FJD: 'FJI', GBP: 'GBR', GEL: 'GEO', GHS: 'GHA', GMD: 'GMB', GNF: 'GIN', GTQ: 'GTM', GYD: 'GUY', HKD: 'HKG', HNL: 'HND', HTG: 'HTI', HUF: 'HUN', IDR: 'IDN', ILS: 'ISR', INR: 'IND', IQD: 'IRQ',
  ISK: 'ISL', JMD: 'JAM', JOD: 'JOR', JPY: 'JPN', KES: 'KEN', KGS: 'KGZ', KHR: 'KHM', KMF: 'COM', KRW: 'KOR', KWD: 'KWT', KZT: 'KAZ', LAK: 'LAO', LKR: 'LKA', LSL: 'LSO', LYD: 'LBY', MAD: 'MAR', MDL: 'MDA',
  MGA: 'MDG', MKD: 'MKD', MMK: 'MMR', MNT: 'MNG', MOP: 'MAC', MRU: 'MRT', MUR: 'MUS', MVR: 'MDV', MWK: 'MWI', MXN: 'MEX', MYR: 'MYS', MZN: 'MOZ', NAD: 'NAM', NGN: 'NGA', NIO: 'NIC', NOK: 'NOR', NPR: 'NPL',
  NZD: 'NZL', OMR: 'OMN', PAB: 'PAN', PEN: 'PER', PGK: 'PNG', PHP: 'PHL', PKR: 'PAK', PLN: 'POL', PYG: 'PRY', QAR: 'QAT', RON: 'ROU', RSD: 'SRB', RUB: 'RUS', RWF: 'RWA', SAR: 'SAU', SBD: 'SLB', SCR: 'SYC',
  SDG: 'SDN', SEK: 'SWE', SGD: 'SGP', SLE: 'SLE', SRD: 'SUR', STN: 'STP', SZL: 'SWZ', THB: 'THA', TJS: 'TJK', TMT: 'TKM', TND: 'TUN', TOP: 'TON', TRY: 'TUR', TTD: 'TTO', TWD: 'TWN', TZS: 'TZA', UAH: 'UKR',
  UGX: 'UGA', UYU: 'URY', UZS: 'UZB', VND: 'VNM', VUV: 'VUT', WST: 'WSM', YER: 'YEM', ZAR: 'ZAF', ZMW: 'ZMB',
};

export const CURRENCY_OF = Object.fromEntries(Object.entries(COUNTRIES).flatMap(([currency, codes]) => codes.split(' ').map((code) => [code, currency])));
export const CURRENCIES = Object.keys(COUNTRIES);
