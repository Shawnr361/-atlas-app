/**
 * ATLAS Business Intelligence Domain
 *
 * This is a domain of ATLAS's intelligence — not a separate app or persona.
 * When a user asks about their business (revenue, risk, forecasts, churn,
 * market conditions, or general business health), this engine:
 *   1. Loads BusinessData + BusinessProfile + MarketIntelligence
 *   2. Runs statistical analysis (trends, margins, churn, risk)
 *   3. Generates 30/60/90-day Predictions (linear regression)
 *   4. Produces prioritized ActionPlans (rule-based)
 *   5. Saves predictions + action plans as records
 *   6. Narrates the findings through ATLAS's personality
 *
 * Same voice, same evolution tracking, same memory system — just now
 * covering business advisory alongside ATLAS's existing capabilities.
 */
import { base44 } from '@/api/base44Client';
import { recordQuery } from '@/lib/conversationMemory';

// ============================================================
// INTENT DETECTION
// ============================================================

export function detectBusinessIntent(text) {
  const q = text.toLowerCase();
  const patterns = [
    /\b(revenue|sales figure|income|profit|margin|bottom line|top line|turnover)\b/,
    /\b(expenses|costs|spending|burn rate|overhead|expenditure|operating cost)\b/,
    /\b(churn|retention|customer loss|losing customers|attrition)\b/,
    /\b(forecast|predict|project|next month|next quarter|30 days|60 days|90 days|outlook|projection)\b/,
    /\b(risk|threat|exposure|downside|vulnerab)\b/,
    /\b(market condition|competition|competitor|industry trend|sector)\b/,
    /\b(analyze|analysis|business health|business performance|how.*business doing|how's my business)\b/,
    /\b(cash ?flow|liquidity|runway|burn)\b/,
    /\b(growth rate|growing|declining|revenue trend|sales trend)\b/,
    /\b(customer count|user base|acquisition|cac|ltv|arpu)\b/,
    /\b(marketing spend|ad spend|campaign roi|return on investment|marketing efficiency)\b/,
    /\b(my business|company performance|startup health|enterprise)\b.*\b(analyze|review|check|how|status|health)\b/,
    /\b(action plan|recommendation|what should i do|next steps|strategy)\b.*\b(business|revenue|growth)\b/,
  ];
  return patterns.some((p) => p.test(q));
}

// ============================================================
// MAIN HANDLER
// ============================================================

export async function handleBusinessQuery(text) {
  recordQuery(text);

  // Load all relevant data in parallel directly from live entities
  const [profileList, businessData, marketIntel] = await Promise.all([
    base44.entities.BusinessProfile.list().catch(() => []),
    base44.entities.BusinessData.list('-period', 50).catch(() => []),
    base44.entities.MarketIntelligence.list('-created_date', 5).catch(() => []),
  ]);

  const profile = (Array.isArray(profileList) && profileList.length > 0) ? profileList[0] : null;
  const data = (Array.isArray(businessData) ? businessData : [])
    .filter((d) => d && d.period)
    .sort((a, b) => new Date(a.period) - new Date(b.period));
  const market = Array.isArray(marketIntel) ? marketIntel : [];

  if (data.length === 0) {
    return { text: getNoDataResponse(profile), vizType: 'expressive' };
  }

  // === Statistical analysis ===
  const analysis = analyzeBusinessData(data);

  // === Generate predictions and action plans ===
  const predictions = generatePredictions(analysis, profile);
  const actionPlans = generateActionPlans(analysis, predictions);

  // === Save insights (fire-and-forget — don't block the response) ===
  saveInsights(predictions, actionPlans).catch((e) => {
    console.error('[ATLAS BI] Failed to save insights:', e?.message || e);
  });

  // === Narrate through ATLAS's voice ===
  const response = narrateAnalysis(text, analysis, predictions, actionPlans, market, profile);

  return { text: response, vizType: pickBizVizType(text) };
}

// ============================================================
// STATISTICAL ANALYSIS
// ============================================================

function linearRegression(values) {
  const n = values.length;
  if (n < 2) return null;
  const xs = values.map((_, i) => i);
  const sumX = xs.reduce((a, b) => a + b, 0);
  const sumY = values.reduce((a, b) => a + b, 0);
  const sumXY = xs.reduce((s, x, i) => s + x * values[i], 0);
  const sumXX = xs.reduce((s, x) => s + x * x, 0);
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return null;
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  // R² for confidence scoring
  const meanY = sumY / n;
  const ssTot = values.reduce((s, y) => s + (y - meanY) ** 2, 0);
  const ssRes = values.reduce((s, y, i) => s + (y - (slope * i + intercept)) ** 2, 0);
  const r2 = ssTot === 0 ? 1 : Math.max(0, 1 - ssRes / ssTot);
  return { slope, intercept, r2, project: (x) => slope * x + intercept };
}

function analyzeBusinessData(data) {
  const latest = data[data.length - 1];
  const prev = data.length > 1 ? data[data.length - 2] : null;

  const revenues = data.map((d) => d.revenue || 0);
  const expenses = data.map((d) => d.expenses || 0);
  const churnCounts = data.map((d) => d.churn_count || 0);
  const customers = data.map((d) => d.customer_count || 0);

  // Revenue
  const revReg = linearRegression(revenues);
  const revGrowth = prev && prev.revenue ? ((latest.revenue - prev.revenue) / prev.revenue) * 100 : 0;
  const revTrend = revReg ? (revReg.slope > 0 ? 'growing' : revReg.slope < 0 ? 'declining' : 'flat') : 'stable';

  // Expenses
  const expReg = linearRegression(expenses);
  const expGrowth = prev && prev.expenses ? ((latest.expenses - prev.expenses) / Math.max(1, prev.expenses)) * 100 : 0;
  const expTrend = expReg ? (expReg.slope > 0 ? 'increasing' : expReg.slope < 0 ? 'decreasing' : 'stable') : 'stable';

  // Profitability
  const profit = (latest.revenue || 0) - (latest.expenses || 0);
  const margin = latest.revenue ? (profit / latest.revenue) * 100 : 0;

  // Churn
  const churnRate = latest.customer_count && latest.churn_count
    ? (latest.churn_count / latest.customer_count) * 100
    : 0;
  const churnReg = linearRegression(churnCounts.filter((c) => c > 0));
  const churnTrend = churnReg ? (churnReg.slope > 0 ? 'increasing' : churnReg.slope < 0 ? 'decreasing' : 'stable') : 'stable';

  // Customers
  const custReg = linearRegression(customers.filter((c) => c > 0));
  const custGrowth = prev && prev.customer_count
    ? ((latest.customer_count - prev.customer_count) / Math.max(1, prev.customer_count)) * 100
    : 0;

  // Marketing efficiency
  const mktEfficiency = latest.marketing_spend && latest.sales_count
    ? latest.sales_count / latest.marketing_spend
    : 0;

  // Risk assessment
  const riskFactors = [];
  if (revTrend === 'declining') riskFactors.push('revenue is declining');
  if (churnRate > 10) riskFactors.push(`high churn rate (${churnRate.toFixed(1)}%)`);
  if (margin < 5 && latest.revenue > 0) riskFactors.push(`thin profit margin (${margin.toFixed(1)}%)`);
  if (expReg && revReg && expReg.slope > Math.abs(revReg.slope) && expReg.slope > 0) riskFactors.push('expenses growing faster than revenue');
  if (profit < 0) riskFactors.push('operating at a loss');

  const riskLevel = riskFactors.length >= 3 ? 'Critical'
    : riskFactors.length === 2 ? 'High'
    : riskFactors.length === 1 ? 'Medium'
    : 'Low';

  // Confidence based on data quality + regression fit
  const confidence = revReg
    ? Math.max(35, Math.min(95, Math.round(revReg.r2 * 100)))
    : Math.max(30, 70 - data.length * 5);

  return {
    latest, prev, data,
    revenue: { current: latest.revenue || 0, growth: revGrowth, trend: revTrend, regression: revReg, history: revenues },
    expenses: { current: latest.expenses || 0, growth: expGrowth, trend: expTrend, regression: expReg },
    profit, margin,
    churn: { rate: churnRate, trend: churnTrend, count: latest.churn_count || 0 },
    customers: { count: latest.customer_count || 0, growth: custGrowth, trend: custReg ? (custReg.slope > 0 ? 'growing' : 'declining') : 'stable' },
    marketing: { spend: latest.marketing_spend || 0, efficiency: mktEfficiency },
    risk: { level: riskLevel, factors: riskFactors },
    confidence,
    periodCount: data.length,
  };
}

// ============================================================
// PREDICTION GENERATION (30/60/90-day forecasts)
// ============================================================

function generatePredictions(analysis, profile) {
  const predictions = [];
  const now = new Date();
  const currency = profile?.currency || 'NGN';
  const n = analysis.data.length;

  const horizons = [
    { days: 30, periods: 1 },
    { days: 60, periods: 2 },
    { days: 90, periods: 3 },
  ];

  // Revenue forecasts
  if (analysis.revenue.regression) {
    const reg = analysis.revenue.regression;
    horizons.forEach(({ days, periods }) => {
      const projected = Math.max(0, reg.project(n - 1 + periods));
      predictions.push({
        type: 'revenue',
        horizon: String(days),
        predicted_value: Math.round(projected * 100) / 100,
        confidence_score: analysis.confidence,
        risk_level: analysis.risk.level,
        risk_description: analysis.risk.factors.join('; ') || 'No significant risks identified',
        key_drivers: `Revenue trend (${analysis.revenue.trend}) over ${n} periods`,
        status: 'Active',
        prediction_date: now.toISOString().split('T')[0],
        target_date: new Date(now.getTime() + days * 86400000).toISOString().split('T')[0],
      });
    });
  }

  // Expense forecasts
  if (analysis.expenses.regression) {
    const reg = analysis.expenses.regression;
    horizons.forEach(({ days, periods }) => {
      const projected = Math.max(0, reg.project(n - 1 + periods));
      predictions.push({
        type: 'expenses',
        horizon: String(days),
        predicted_value: Math.round(projected * 100) / 100,
        confidence_score: Math.max(30, analysis.confidence - 5),
        risk_level: analysis.risk.level,
        risk_description: analysis.risk.factors.join('; ') || 'No significant risks identified',
        key_drivers: `Expense trend (${analysis.expenses.trend}) over ${n} periods`,
        status: 'Active',
        prediction_date: now.toISOString().split('T')[0],
        target_date: new Date(now.getTime() + days * 86400000).toISOString().split('T')[0],
      });
    });
  }

  // Growth forecast (overall)
  const revForecast30 = predictions.find((p) => p.type === 'revenue' && p.horizon === '30');
  if (revForecast30 && analysis.revenue.current > 0) {
    const growthPct = ((revForecast30.predicted_value - analysis.revenue.current) / analysis.revenue.current) * 100;
    predictions.push({
      type: 'growth',
      horizon: '30',
      predicted_value: Math.round(growthPct * 100) / 100,
      confidence_score: analysis.confidence,
      risk_level: analysis.risk.level,
      risk_description: analysis.risk.factors.join('; ') || 'No significant risks identified',
      key_drivers: `Projected from ${n}-period revenue trajectory`,
      status: 'Active',
      prediction_date: now.toISOString().split('T')[0],
      target_date: new Date(now.getTime() + 30 * 86400000).toISOString().split('T')[0],
    });
  }

  return predictions;
}

// ============================================================
// ACTION PLAN GENERATION (rule-based recommendations)
// ============================================================

function generateActionPlans(analysis, predictions) {
  const plans = [];

  // High churn → retention initiative
  if (analysis.churn.rate > 10) {
    const atRisk = Math.round(analysis.customers.count * (analysis.churn.rate / 100));
    plans.push({
      title: 'Customer Retention Initiative',
      description: `Churn rate is at ${analysis.churn.rate.toFixed(1)}% — above the healthy 8% threshold. Launch targeted retention campaigns for at-risk customers before they leave.`,
      priority: analysis.churn.rate > 20 ? 'Critical' : 'High',
      category: 'Customer Retention',
      timeline: '30 days',
      expected_impact: `Reduce churn to under 8%, preserving approximately ${atRisk} customers`,
      status: 'Pending',
      steps: '1. Segment at-risk customers by engagement\n2. Design personalized win-back offers\n3. Implement a feedback loop to catch dissatisfaction early\n4. Launch targeted retention campaign',
    });
  }

  // Thin margins → cost optimization
  if (analysis.margin < 10 && analysis.latest.revenue > 0) {
    const cutTarget = Math.round(analysis.expenses.current * 0.1);
    plans.push({
      title: 'Cost Optimization Plan',
      description: `Profit margin is at ${analysis.margin.toFixed(1)}% — too thin for comfort. Review and trim non-essential expenses to build a buffer.`,
      priority: analysis.margin < 0 ? 'Critical' : 'High',
      category: 'Cost Reduction',
      timeline: '30 days',
      expected_impact: `Improve margin to 15%+ by cutting approximately ${cutTarget} in non-essential spending`,
      status: 'Pending',
      steps: '1. Audit all expense categories\n2. Identify non-essential costs\n3. Renegotiate vendor contracts\n4. Implement spending controls',
    });
  }

  // Revenue declining → recovery strategy
  if (analysis.revenue.trend === 'declining') {
    plans.push({
      title: 'Revenue Recovery Strategy',
      description: 'Revenue is trending downward. Figure out what\'s driving the decline and double down on what\'s still working.',
      priority: 'Critical',
      category: 'Revenue',
      timeline: '60 days',
      expected_impact: 'Stabilize revenue and return to positive growth within 2 periods',
      status: 'Pending',
      steps: '1. Analyze revenue by product or service line\n2. Identify declining segments\n3. Reinforce top-performing offerings\n4. Explore new revenue streams',
    });
  }

  // Poor marketing efficiency → review
  if (analysis.marketing.efficiency > 0 && analysis.marketing.efficiency < 1 && analysis.marketing.spend > 0) {
    plans.push({
      title: 'Marketing Efficiency Review',
      description: `Marketing spend isn't converting well — only ${analysis.marketing.efficiency.toFixed(2)} sales per unit spent. Reallocate budget to channels that actually perform.`,
      priority: 'Medium',
      category: 'Marketing',
      timeline: '60 days',
      expected_impact: 'Improve marketing ROI by 25%+ through channel reallocation',
      status: 'Pending',
      steps: '1. Audit all marketing channels\n2. Measure ROI per channel\n3. Reallocate budget to top performers\n4. Test and scale new channels',
    });
  }

  // Revenue growing → growth acceleration
  if (analysis.revenue.trend === 'growing' && analysis.revenue.growth > 10) {
    plans.push({
      title: 'Growth Acceleration Strategy',
      description: `Revenue is growing at ${analysis.revenue.growth.toFixed(1)}% — capitalize on the momentum. Scale what\'s working before the window closes.`,
      priority: 'Medium',
      category: 'Growth',
      timeline: '90 days',
      expected_impact: `Sustain ${analysis.revenue.growth.toFixed(0)}%+ growth and expand market reach`,
      status: 'Pending',
      steps: '1. Identify your top growth drivers\n2. Scale successful channels\n3. Expand capacity to meet demand\n4. Invest in customer acquisition',
    });
  }

  // Healthy business → optimization
  if (plans.length === 0 && analysis.risk.level === 'Low') {
    plans.push({
      title: 'Continuous Optimization',
      description: 'Business is running well with no major risks. Focus on compounding gains — small improvements across operations, marketing, and customer experience.',
      priority: 'Low',
      category: 'Operations',
      timeline: '90 days',
      expected_impact: 'Compound 5-10% efficiency gains across the business',
      status: 'Pending',
      steps: '1. Identify your top 3 bottlenecks\n2. Implement incremental improvements\n3. Measure impact weekly\n4. Double down on what moves the needle',
    });
  }

  return plans;
}

// ============================================================
// SAVE INSIGHTS
// ============================================================

async function saveInsights(predictions, actionPlans) {
  const tasks = [];
  if (predictions.length > 0) {
    tasks.push(base44.entities.Prediction.bulkCreate(predictions));
  }
  if (actionPlans.length > 0) {
    tasks.push(base44.entities.ActionPlan.bulkCreate(actionPlans));
  }
  if (tasks.length > 0) {
    await Promise.all(tasks);
  }
}

// ============================================================
// NARRATION — through ATLAS's voice
// ============================================================

function narrateAnalysis(query, analysis, predictions, actionPlans, market, profile) {
  const currency = profile?.currency || 'NGN';
  const companyName = profile?.company_name || 'your business';
  const q = query.toLowerCase();

  // Determine focus based on what the user asked
  const wantsForecast = /\b(forecast|predict|project|next|future|outlook|30|60|90)\b/.test(q);
  const wantsRisk = /\b(risk|threat|danger|exposure|vulnerab)\b/.test(q);
  const wantsChurn = /\b(churn|retention|los.*customer|attrition)\b/.test(q);
  const wantsRevenue = /\b(revenue|sales|income|top line|turnover)\b/.test(q);
  const wantsExpenses = /\b(expense|cost|spending|burn|overhead|expenditure)\b/.test(q);
  const generalOverview = !wantsForecast && !wantsRisk && !wantsChurn && !wantsRevenue && !wantsExpenses;

  const parts = [];

  // === Opening ===
  parts.push(getOpening(companyName, analysis));

  // === Revenue ===
  if (wantsRevenue || generalOverview) {
    parts.push(formatRevenue(analysis, currency));
  }

  // === Expenses & Profitability ===
  if (wantsExpenses || generalOverview) {
    parts.push(formatProfitability(analysis, currency));
  }

  // === Churn ===
  if (wantsChurn || generalOverview) {
    parts.push(formatChurn(analysis));
  }

  // === Risk ===
  if (wantsRisk || (generalOverview && analysis.risk.level !== 'Low')) {
    parts.push(formatRisk(analysis));
  }

  // === Forecasts ===
  if (wantsForecast || generalOverview) {
    parts.push(formatForecasts(predictions, currency, analysis));
  }

  // === Action Plans ===
  if (actionPlans.length > 0) {
    parts.push(formatActionPlans(actionPlans));
  }

  // === Market Intelligence ===
  if (market.length > 0) {
    parts.push(formatMarketIntel(market));
  }

  // === Closing ===
  parts.push(getClosing(analysis));

  return parts.join('\n\n');
}

function getOpening(companyName, analysis) {
  const level = analysis.risk.level;
  if (level === 'Low') {
    const openings = [
      `Alright, I've gone through ${companyName}'s numbers. Good news — things are looking solid. No red flags, revenue is ${analysis.revenue.trend}, and the fundamentals are holding up. Let me break it down for you.`,
      `Checked ${companyName}'s data. Overall, you're in a healthy spot. Revenue ${analysis.revenue.trend}, margins are workable. Here's the full picture.`,
      `I've pulled up ${companyName}'s latest figures. Honestly, it's looking good. Nothing alarming — let me walk you through what I see.`,
    ];
    return openings[Math.floor(Math.random() * openings.length)];
  }
  if (level === 'Critical' || level === 'High') {
    const factors = analysis.risk.factors;
    const openings = [
      `Okay, I need to flag some things with ${companyName}. I'm seeing ${factors.join(' and ')}. Not going to sugarcoat it — let's dig in.`,
      `Looked through ${companyName}'s numbers. There are a few concerns — ${factors.join(', ')}. Let me break down what's happening and what we can do about it.`,
      `I've analyzed ${companyName}'s data and I need to be straight with you. ${factors.length > 1 ? 'There are some issues' : 'There\'s an issue'}: ${factors.join(' and ')}. Here's the full picture.`,
    ];
    return openings[Math.floor(Math.random() * openings.length)];
  }
  const openings = [
    `Here's what I'm seeing with ${companyName}. It's holding steady overall, but there are a couple of things to keep an eye on.`,
    `Gone through ${companyName}'s numbers. Mixed bag — some good, some things to watch. Let me walk you through it.`,
    `Alright, ${companyName}'s data is in. Nothing critical, but a few areas deserve attention. Here's the breakdown.`,
  ];
  return openings[Math.floor(Math.random() * openings.length)];
}

function formatRevenue(analysis, currency) {
  const rev = analysis.revenue;
  const dir = rev.growth >= 0 ? 'up' : 'down';
  const growthStr = `${dir} ${Math.abs(rev.growth).toFixed(1)}%`;
  const lines = [`Revenue is at ${fmtMoney(rev.current, currency)} — ${growthStr} from last period. The trend is ${rev.trend}.`];
  if (rev.trend === 'declining') {
    lines.push(`That downward trend is something we need to address. I've flagged a recovery strategy below.`);
  } else if (rev.trend === 'growing' && rev.growth > 15) {
    lines.push(`That's strong growth. You're doing something right — let's make sure we capitalize on it.`);
  }
  return lines.join(' ');
}

function formatProfitability(analysis, currency) {
  const profit = analysis.profit;
  const margin = analysis.margin;
  const expTrend = analysis.expenses.trend;
  const lines = [`Expenses are at ${fmtMoney(analysis.expenses.current, currency)} and ${expTrend}.`];
  if (profit >= 0) {
    lines.push(`Profit is ${fmtMoney(profit, currency)} with a ${margin.toFixed(1)}% margin.`);
    if (margin < 10) lines.push(`That margin is thinner than I'd like — there's room to optimize costs.`);
    else if (margin > 25) lines.push(`Solid margins. You're operating efficiently.`);
  } else {
    lines.push(`You're running at a loss of ${fmtMoney(Math.abs(profit), currency)}. We need to fix that — I've put together an action plan below.`);
  }
  return lines.join(' ');
}

function formatChurn(analysis) {
  const churn = analysis.churn;
  if (churn.rate === 0 && churn.count === 0) {
    return `No churn data recorded for this period — can't assess customer retention without it. If you track churn, add it to your business data and I'll factor it in.`;
  }
  const lines = [`Churn rate is at ${churn.rate.toFixed(1)}% and ${churn.trend}.`];
  if (churn.rate > 10) {
    lines.push(`That's above the healthy threshold — you're losing customers faster than you should be. Retention needs to be a priority.`);
  } else if (churn.rate > 5) {
    lines.push(`It's within an acceptable range, but worth monitoring. Don't let it creep up.`);
  } else {
    lines.push(`That's healthy. Your customers are sticking around — good sign.`);
  }
  return lines.join(' ');
}

function formatRisk(analysis) {
  const risk = analysis.risk;
  if (risk.level === 'Low') {
    return `Risk level: Low. I don't see any significant threats in the data right now. ${risk.factors.length === 0 ? 'Keep doing what you\'re doing.' : ''}`;
  }
  const lines = [`Risk level: ${risk.level}.`];
  if (risk.factors.length > 0) {
    lines.push(`Here's what's driving that: ${risk.factors.join('; ')}.`);
  }
  lines.push(`I've generated action plans to address each of these — check them below.`);
  return lines.join(' ');
}

function formatForecasts(predictions, currency, analysis) {
  const revForecasts = predictions.filter((p) => p.type === 'revenue');
  if (revForecasts.length === 0) {
    return `I don't have enough historical data to generate a reliable forecast yet. Once you have a few more periods of data, I'll be able to project 30/60/90-day outlooks with confidence scores.`;
  }
  const lines = [`Here's where I see things heading — based on ${analysis.periodCount} periods of data with ${analysis.confidence}% confidence:`];
  const forecastStrs = revForecasts.map((p) => {
    const change = analysis.revenue.current > 0
      ? ` (${((p.predicted_value - analysis.revenue.current) / analysis.revenue.current * 100).toFixed(1)}%)`
      : '';
    return `${p.horizon}-day: ${fmtMoney(p.predicted_value, currency)}${change}`;
  });
  lines.push(forecastStrs.join(' · '));
  return lines.join(' ');
}

function formatActionPlans(actionPlans) {
  if (actionPlans.length === 0) return '';
  const lines = [`Here's what I'd recommend — prioritized:`];
  actionPlans.forEach((p, i) => {
    lines.push(`${i + 1}. ${p.title} [${p.priority}] — ${p.timeline}`);
    lines.push(`   ${p.description}`);
  });
  return lines.join('\n');
}

function formatMarketIntel(market) {
  if (market.length === 0) return '';
  const lines = [`Market intelligence I've got on file:`];
  market.slice(0, 3).forEach((m) => {
    lines.push(`• ${m.title} — Impact: ${m.impact_level || 'Unknown'}`);
  });
  return lines.join('\n');
}

function getClosing(analysis) {
  const closings = [
    `I've saved all these predictions and action plans — they're tracked now, so we can measure accuracy over time as actuals come in. Want me to go deeper on any of these?`,
    `All forecasts and recommendations are saved to your business intelligence records. I'll track how accurate these predictions turn out to be — that's how I get sharper at this. What do you want to dig into?`,
    `I've logged everything — predictions, action plans, the lot. As you add more data, my forecasts will get more precise. That's the whole point. What's next?`,
  ];
  return closings[Math.floor(Math.random() * closings.length)];
}

function getNoDataResponse(profile) {
  const name = profile?.company_name;
  const openings = name
    ? [`I'd love to analyze ${name}'s numbers, but I don't have any business data to work with yet.`]
    : [`I'd love to dig into your business numbers, but I don't have any data to work with yet.`];
  openings.push(
    `I'm ready to give you a full breakdown — revenue trends, forecasts, risk assessment, prioritized action plans. But first, I need your business data.`,
    `Once you get some data in here — revenue, expenses, customer counts, churn, that kind of thing — I can run a full analysis with 30/60/90-day forecasts. Right now I'm flying blind o.`,
  );
  return openings[Math.floor(Math.random() * openings.length)] + ' You can upload your financials as a file, or tell me your latest numbers and I\'ll start tracking them. What do you want to do?';
}

// ============================================================
// HELPERS
// ============================================================

function fmtMoney(value, currency) {
  const symbols = { NGN: '₦', USD: '$', GBP: '£', EUR: '€' };
  const sym = symbols[currency] || currency + ' ';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1e9) return `${sign}${sym}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${sym}${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}${sym}${(abs / 1e3).toFixed(1)}K`;
  return `${sign}${sym}${Math.round(abs).toLocaleString()}`;
}

function pickBizVizType(query) {
  const q = query.toLowerCase();
  if (/\b(risk|threat|danger|vulnerab)\b/.test(q)) return 'shield';
  if (/\b(forecast|predict|project|trend|growth|outlook|next)\b/.test(q)) return 'line';
  if (/\b(churn|retention|rate)\b/.test(q)) return 'gauge';
  if (/\b(compare|breakdown|distribution|segment|split)\b/.test(q)) return 'pie';
  return 'bar';
}