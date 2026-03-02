import axios from 'axios';

const args = process.argv.slice(2);
const BASE_URL = args[0] || 'http://localhost:8080';
const COLORS = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  bold: '\x1b[1m'
};

const log = (msg, color = COLORS.reset) => console.log(`${color}${msg}${COLORS.reset}`);
const success = (msg) => log(`✅ ${msg}`, COLORS.green);
const fail = (msg) => log(`❌ ${msg}`, COLORS.red);
const info = (msg) => log(`ℹ️  ${msg}`, COLORS.cyan);
const warn = (msg) => log(`⚠️  ${msg}`, COLORS.yellow);

async function verifyDeployment() {
  log(`\n🔍 Starting Deployment Verification for ${BASE_URL}...\n`, COLORS.bold);
  let hasErrors = false;

  // 1. Check Root (Health/Static Files)
  try {
    const res = await axios.get(BASE_URL);
    if (res.status === 200 && res.data.includes('<title>')) {
      success('Root URL (Dashboard) is reachable and serving HTML');
    } else {
      fail(`Root URL returned status ${res.status}`);
      hasErrors = true;
    }
  } catch (e) {
    fail(`Failed to reach Root URL: ${e.message}`);
    hasErrors = true;
  }

  // 2. Check Market Data API
  let assets = [];
  try {
    const apiBase = BASE_URL.includes('8080') ? 'http://localhost:3001' : BASE_URL;
    const res = await axios.get(`${apiBase}/api/market-data`);
    if (res.status === 200 && typeof res.data === 'object') {
      // API returns an object map { "xau": {...}, ... }, convert to array for verification
      assets = Object.entries(res.data).map(([key, val]) => ({ ...val, id: key, symbol: key.toUpperCase() }));
      success(`Market Data API is reachable (${assets.length} assets found)`);
      
      // Verify Categories
      const categories = [...new Set(assets.map(a => a.category))];
      info(`Categories found: ${categories.join(', ')}`);
      // info(`Asset IDs: ${assets.map(a => a.id).join(', ')}`);

      // Verify Every Asset Box
      let missingDataCount = 0;
      assets.forEach(asset => {
        const isPriceValid = typeof asset.price === 'number' && !isNaN(asset.price);
        const has52Week = asset.week52High !== null && asset.week52Low !== null;
        
        // Detailed check for "real-time" aspects (non-zero price)
        if (!isPriceValid || asset.price === 0) {
          fail(`Asset [${asset.symbol}] ${asset.name}: Invalid Price (${asset.price})`);
          missingDataCount++;
        }

        // Check 52-Week Data
        if (!has52Week) {
          // Some assets might legitimately lack 52w data, but we flag it if expected
          warn(`Asset [${asset.symbol}] ${asset.name}: Missing 52-Week Data`);
        }
      });

      if (missingDataCount === 0) {
        success('All assets have valid real-time price data');
      } else {
        hasErrors = true;
      }

    } else {
      fail('Market Data API returned invalid format (expected object)');
      hasErrors = true;
    }
  } catch (e) {
    fail(`Failed to fetch Market Data: ${e.message}`);
    hasErrors = true;
    return; // Cannot proceed without assets
  }

  // 3. Test Graph/Chart Data (5 Years) for Representative Assets
  // We'll pick one from each major category to test
  const testAssets = [
    { id: 'xau', name: 'Gold (24K)' },      // Commodities
    { id: 'nifty50', name: 'Nifty 50' },    // Indices
    { id: 'usd-inr', name: 'USD/INR' },     // Currencies
    { id: 'petrol', name: 'Petrol (Chennai)' } // Fuel
  ];

  log('\n📈 Verifying 5-Year Chart Data...', COLORS.bold);

  for (const item of testAssets) {
    // Find asset ID in the fetched list (some ids might differ slightly, verify first)
    // The API uses specific IDs for chart data. Based on earlier logs: xau, nifty, etc.
    // We'll assume the IDs are correct or look them up.
    
    // Actually, let's try to look up the ID from our assets list if possible, 
    // but the chart API IDs usually match the asset IDs.
    const assetExists = assets.find(a => a.id === item.id);
    if (!assetExists) {
        warn(`Skipping chart check for ${item.name} (Asset ID '${item.id}' not found in list)`);
        continue;
    }

    try {
      const apiBase = BASE_URL.includes('8080') ? 'http://localhost:3001' : BASE_URL;
      const url = `${apiBase}/api/chart-data/${item.id}?range=5Y`;
      const start = Date.now();
      const res = await axios.get(url);
      const duration = Date.now() - start;

      if (res.status === 200 && res.data.points && Array.isArray(res.data.points)) {
        const points = res.data.points;
        if (points.length > 0) {
          success(`${item.name} 5Y Chart: ${points.length} points fetched in ${duration}ms`);
          
          // Verify data integrity of points
          const validPoints = points.every(p => p.time && typeof p.price === 'number');
          if (!validPoints) {
             fail(`${item.name} 5Y Chart: Contains invalid data points`);
             hasErrors = true;
          }
        } else {
          warn(`${item.name} 5Y Chart: API returned 0 points (Empty)`);
        }
      } else {
        fail(`${item.name} 5Y Chart: Invalid response structure`);
        hasErrors = true;
      }
    } catch (e) {
      fail(`${item.name} 5Y Chart: Request Failed - ${e.message}`);
      if (e.response) {
        console.log(`   Status: ${e.response.status}, Data:`, e.response.data);
      }
      hasErrors = true;
    }
  }

  log('\n────────────────────────────────────────', COLORS.bold);
  if (hasErrors) {
    log('⚠️  Verification Completed with ERRORS. Please review above.', COLORS.yellow);
    process.exit(1);
  } else {
    success('🎉 Verification SUCCESSFUL! All systems GO.');
    process.exit(0);
  }
}

verifyDeployment();
