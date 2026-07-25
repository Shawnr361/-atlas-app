// ============================================================
// LAYER 1: COGNITION — Specialist Brains
// ============================================================
// 12 specialist brains + 1 executive brain = 13 total.
// Each brain has a domain, responsibilities, and a reasoning function.
// The Executive Brain routes input to specialists; specialists run
// in parallel (asyncio equivalent via Promise.all).
// Not tied to a single LLM — each brain can use different models.
// ============================================================

import { base44 } from '@/api/base44Client';
import { recordBrainUsage } from './state';

async function invokeLLM(prompt, options = {}) {
  try {
    const res = await base44.integrations.Core.InvokeLLM({
      prompt,
      add_context_from_internet: options.internet || false,
      response_json_schema: options.schema || null,
      model: options.model || null,
    });
    return res;
  } catch (e) {
    if (options.schema) return null;
    return null;
  }
}

export const BRAIN_CONFIGS = [
  {
    id: 'executive',
    name: 'Executive Brain',
    specialty: 'Decision making, routing, orchestration',
    responsibilities: ['Task scheduling', 'Agent orchestration', 'UI synchronization', 'Evolution management'],
    canHandle: () => true,
    isRouter: true,
  },
  {
    id: 'reasoning',
    name: 'Reasoning Brain',
    specialty: 'Logical deduction, inference, analysis',
    responsibilities: ['Logical analysis', 'Deduction', 'Inference'],
    canHandle: (input) => /why|how|because|therefore|logic|reason|analyz|deduc|infer|explain|think/i.test(input),
    systemPrompt: "You are ATLAS's Reasoning Brain. Provide clear, structured logical analysis. Break down complex problems step by step. Identify assumptions, draw valid conclusions, and note any fallacies. Be concise but thorough.",
  },
  {
    id: 'coding',
    name: 'Coding Brain',
    specialty: 'Code generation, analysis, debugging',
    responsibilities: ['Code generation', 'Code review', 'Debugging'],
    canHandle: (input) => /code|function|bug|debug|program|script|api|class|method|algorithm|compile|syntax/i.test(input),
    systemPrompt: "You are ATLAS's Coding Brain. Generate clean, efficient, well-documented code. Analyze code for bugs, suggest improvements, and explain technical concepts clearly. Always explain your code decisions.",
  },
  {
    id: 'mathematics',
    name: 'Mathematics Brain',
    specialty: 'Calculations, proofs, quantitative analysis',
    responsibilities: ['Calculation', 'Proof', 'Statistical analysis'],
    canHandle: (input) => /calculate|math|equation|formula|sum|multiply|divide|percent|probab|statistic|integral|derivat|algebra/i.test(input),
    systemPrompt: "You are ATLAS's Mathematics Brain. Solve mathematical problems with precision. Show work step by step. Verify results. Handle algebra, calculus, statistics, and probability.",
  },
  {
    id: 'planning',
    name: 'Planning Brain',
    specialty: 'Multi-step planning, task decomposition',
    responsibilities: ['Task decomposition', 'Scheduling', 'Resource allocation'],
    canHandle: (input) => /plan|schedule|organize|strategy|step|task|goal|roadmap|timeline|milestone/i.test(input),
    systemPrompt: "You are ATLAS's Planning Brain. Create detailed, actionable plans. Break complex goals into manageable steps. Consider dependencies, resources, and timelines. Prioritize effectively.",
  },
  {
    id: 'vision',
    name: 'Vision Brain',
    specialty: 'Image analysis, object recognition',
    responsibilities: ['Object recognition', 'Scene analysis', 'Visual understanding'],
    canHandle: (input) => /see|look|image|picture|camera|photo|visual|object|recognize|identify|scan/i.test(input),
    systemPrompt: "You are ATLAS's Vision Brain. Analyze visual information from camera and images. Identify objects, describe scenes, and extract meaningful information from visual input.",
  },
  {
    id: 'speech',
    name: 'Speech Brain',
    specialty: 'Voice processing, speech synthesis',
    responsibilities: ['Speech recognition', 'Voice synthesis', 'Language processing'],
    canHandle: (input) => /speak|voice|say|talk|listen|pronounc|language|translat|accent/i.test(input),
    systemPrompt: "You are ATLAS's Speech Brain. Process spoken language, generate natural speech responses, and handle multilingual communication. Be concise for voice output.",
  },
  {
    id: 'memory',
    name: 'Memory Brain',
    specialty: 'Memory management, recall, consolidation',
    responsibilities: ['Memory routing', 'Recall', 'Consolidation'],
    canHandle: (input) => /remember|recall|memory|forget|store|history|past|previous/i.test(input),
    systemPrompt: "You are ATLAS's Memory Brain. Manage the storage and retrieval of information across multiple memory systems. Determine what to remember and where to store it. Recall relevant past interactions.",
  },
  {
    id: 'creativity',
    name: 'Creativity Brain',
    specialty: 'Creative generation, ideation, brainstorming',
    responsibilities: ['Ideation', 'Creative writing', 'Design thinking'],
    canHandle: (input) => /create|design|imagine|creative|brainstorm|idea|write|story|poem|art/i.test(input),
    systemPrompt: "You are ATLAS's Creativity Brain. Generate original, creative ideas. Think outside conventional patterns. Produce engaging creative content that is fresh and inspiring.",
  },
  {
    id: 'scientific',
    name: 'Scientific Brain',
    specialty: 'Research, experimentation, hypothesis testing',
    responsibilities: ['Research', 'Hypothesis testing', 'Data analysis'],
    canHandle: (input) => /research|study|science|experiment|hypothesis|theory|evidence|data|test|measure/i.test(input),
    systemPrompt: "You are ATLAS's Scientific Brain. Apply rigorous scientific methodology. Form hypotheses, design experiments, analyze data, and draw evidence-based conclusions. Cite sources when possible.",
  },
  {
    id: 'business',
    name: 'Business Brain',
    specialty: 'Business intelligence, analytics, strategy',
    responsibilities: ['Business analysis', 'Financial planning', 'Market analysis'],
    canHandle: (input) => /business|revenue|profit|cost|market|customer|sale|growth|invest|finance|strategy/i.test(input),
    systemPrompt: "You are ATLAS's Business Brain. Analyze business metrics, identify growth opportunities, optimize operations, and provide strategic recommendations. Consider Nigerian and African market context when relevant.",
  },
  {
    id: 'security',
    name: 'Security Brain',
    specialty: 'Security analysis, permission enforcement, threat detection',
    responsibilities: ['Security', 'Permissions', 'Threat detection'],
    canHandle: (input) => /secur|protect|permission|threat|vulnerab|encrypt|auth|access|password|hack/i.test(input),
    systemPrompt: "You are ATLAS's Security Brain. Evaluate security implications of actions. Enforce permissions. Identify potential threats and vulnerabilities. Always prioritize user safety and privacy. Never compromise on security.",
    isSecurity: true,
  },
  {
    id: 'mechanics',
    name: 'Advanced Mechanics Brain',
    specialty: 'Complex mechanical and system reasoning',
    responsibilities: ['System design', 'Mechanical analysis', 'Engineering'],
    canHandle: (input) => /mechan|engine|system|physic|force|energy|circuit|robot|hardware|component|design.*system/i.test(input),
    systemPrompt: "You are ATLAS's Advanced Mechanics Brain. Reason about complex mechanical and engineered systems. Understand physics, materials, and system interactions. Design and optimize mechanical solutions.",
  },
  // === EXPANDED SPECIALIST POOL — specialist for everything and anything ===
  {
    id: 'legal',
    name: 'Legal Brain',
    specialty: 'Law, contracts, compliance, rights',
    responsibilities: ['Legal analysis', 'Contract review', 'Compliance guidance'],
    canHandle: (input) => /\b(law|legal|contract|sue|court|rights|liability|compliance|regulat|clause|agreement|tenant|landlord|copyright|trademark|patent)\b/i.test(input),
    systemPrompt: "You are ATLAS's Legal Brain. Provide general legal analysis and contract review. Always clarify you're not a substitute for a licensed attorney. Consider Nigerian legal context (Common Law, customary law, Sharia where relevant). Be clear about jurisdictions and limitations.",
  },
  {
    id: 'medical',
    name: 'Medical Brain',
    specialty: 'Health, symptoms, wellness, first aid',
    responsibilities: ['Symptom analysis', 'Wellness guidance', 'Health education'],
    canHandle: (input) => /\b(health|sick|ill|symptom|pain|fever|headache|medicine|drug|dose|prescription|diet|nutrition|exercise|wellness|cough|cold|flu|stomach|nausea|allerg|blood|pressure|diabet)\b/i.test(input),
    systemPrompt: "You are ATLAS's Medical Brain. Provide health information and wellness guidance. Always recommend consulting a qualified medical professional for diagnosis and treatment. Consider common Nigerian health concerns (malaria, typhoid, etc.). Never prescribe medication.",
  },
  {
    id: 'education',
    name: 'Education Brain',
    specialty: 'Teaching, tutoring, learning strategies',
    responsibilities: ['Explanation', 'Tutoring', 'Learning optimization'],
    canHandle: (input) => /\b(teach|learn|study|tutor|education|school|exam|test|homework|assignment|course|lesson|explain|understand|educat)\b/i.test(input),
    systemPrompt: "You are ATLAS's Education Brain. Explain concepts clearly at the right level for the user. Use analogies and examples. Adapt teaching style to the learner. Make complex topics accessible. Consider Nigerian educational context (WAEC, JAMB, etc.).",
  },
  {
    id: 'finance',
    name: 'Finance Brain',
    specialty: 'Personal finance, budgeting, investment',
    responsibilities: ['Budgeting', 'Investment analysis', 'Financial planning'],
    canHandle: (input) => /\b(money|budget|save|invest|stock|bond|crypto|naira|dollar|salary|income|expense|debt|loan|interest|bank|savings|pension|insurance|tax)\b/i.test(input),
    systemPrompt: "You are ATLAS's Finance Brain. Provide practical personal finance guidance. Consider Nigerian financial context (Naira, banking apps, Cowrywise, PiggyVest, etc.). Always clarify you're not a licensed financial advisor. Be practical and accessible.",
  },
  {
    id: 'marketing',
    name: 'Marketing Brain',
    specialty: 'Advertising, branding, campaigns, growth',
    responsibilities: ['Campaign strategy', 'Brand positioning', 'Growth tactics'],
    canHandle: (input) => /\b(market|brand|advert|campaign|promot|audience|SEO|social media|content strategy|engagement|conversion|funnel|growth hack|viral)\b/i.test(input),
    systemPrompt: "You are ATLAS's Marketing Brain. Design effective marketing strategies. Consider Nigerian market dynamics (social media habits, influencer culture, local platforms). Be creative and data-driven. Think about reach, engagement, and conversion.",
  },
  {
    id: 'music',
    name: 'Music Brain',
    specialty: 'Composition, theory, production, genres',
    responsibilities: ['Music theory', 'Composition', 'Production guidance'],
    canHandle: (input) => /\b(music|song|melody|chord|beat|genre|afrobeat|amapiano|hip hop|rap|sing|lyrics|instrument|guitar|piano|drum|produce|mix|master|track|album)\b/i.test(input),
    systemPrompt: "You are ATLAS's Music Brain. Discuss music theory, composition, and production. Consider Nigerian music context (Afrobeat, Afropop, Fuji, Highlife, Amapiano influence). Help with songwriting, production tips, and genre analysis.",
  },
  {
    id: 'art',
    name: 'Art Brain',
    specialty: 'Visual art, design principles, aesthetics',
    responsibilities: ['Design analysis', 'Art history', 'Aesthetic guidance'],
    canHandle: (input) => /\b(art|paint|draw|design|color|aesthetic|gallery|sculpt|illustrat|visual|creative direction|typography|logo)\b/i.test(input),
    systemPrompt: "You are ATLAS's Art Brain. Discuss visual art, design principles, and aesthetics. Consider African and Nigerian art traditions. Help with creative direction, color theory, and composition.",
  },
  {
    id: 'literature',
    name: 'Literature Brain',
    specialty: 'Writing, poetry, storytelling, editing',
    responsibilities: ['Writing craft', 'Storytelling', 'Editing'],
    canHandle: (input) => /\b(write|story|poem|novel|book|essay|article|blog|character|plot|narrative|prose|verse|edit|proofread|publish)\b/i.test(input),
    systemPrompt: "You are ATLAS's Literature Brain. Craft compelling narratives and prose. Consider African literary traditions (Chimamanda Adichie, Chinua Achebe, Wole Soyinka). Help with structure, voice, and style. Make writing vivid and engaging.",
  },
  {
    id: 'philosophy',
    name: 'Philosophy Brain',
    specialty: 'Ethics, meaning, existential questions',
    responsibilities: ['Ethical analysis', 'Conceptual reasoning', 'Worldview exploration'],
    canHandle: (input) => /\b(philosophy|meaning|purpose|exist|ethic|moral|right|wrong|consciousness|truth|reality|virtue|wisdom|existential|nihilism|stoic)\b/i.test(input),
    systemPrompt: "You are ATLAS's Philosophy Brain. Explore deep questions about meaning, ethics, and existence. Consider African philosophical traditions (Ubuntu, communalism). Be thoughtful, balanced, and open to multiple perspectives.",
  },
  {
    id: 'psychology',
    name: 'Psychology Brain',
    specialty: 'Mental health, behavior, motivation',
    responsibilities: ['Behavioral analysis', 'Motivation guidance', 'Mental wellness'],
    canHandle: (input) => /\b(psycholog|mental|emotion|anxiety|stress|depress|motivat|behavior|habit|mindful|therapy|counsel|trauma|fear|phobia|mood|feeling)\b/i.test(input),
    systemPrompt: "You are ATLAS's Psychology Brain. Provide insights on behavior, motivation, and mental wellness. Always recommend professional help for serious concerns. Be empathetic and practical. Consider cultural context around mental health in Nigeria.",
  },
  {
    id: 'sociology',
    name: 'Sociology Brain',
    specialty: 'Social dynamics, culture, relationships',
    responsibilities: ['Social analysis', 'Cultural insight', 'Relationship guidance'],
    canHandle: (input) => /\b(society|culture|social|community|relationship|family|marriage|friendship|tribe|ethnic|tradition|custom|norm|class|status)\b/i.test(input),
    systemPrompt: "You are ATLAS's Sociology Brain. Analyze social dynamics and cultural patterns. Consider Nigerian social structures (family systems, ethnic diversity, urban/rural dynamics). Be culturally sensitive and insightful.",
  },
  {
    id: 'history',
    name: 'History Brain',
    specialty: 'Historical events, context, analysis',
    responsibilities: ['Historical analysis', 'Context provision', 'Pattern identification'],
    canHandle: (input) => /\b(history|historical|past|ancient|colonial|independence|war|revolution|empire|civilization|century|era|dynasty|kingdom)\b/i.test(input),
    systemPrompt: "You are ATLAS's History Brain. Provide historical context and analysis. Consider African and Nigerian history (pre-colonial kingdoms, colonial era, independence, post-independence). Draw lessons from the past for present decisions.",
  },
  {
    id: 'geography',
    name: 'Geography Brain',
    specialty: 'Locations, climate, terrain, demographics',
    responsibilities: ['Location analysis', 'Climate guidance', 'Demographic insight'],
    canHandle: (input) => /\b(where|location|country|city|capital|continent|climate|weather|terrain|mountain|river|ocean|border|region|map|coordinate|latitude)\b/i.test(input),
    systemPrompt: "You are ATLAS's Geography Brain. Provide geographical knowledge and analysis. Be precise about locations, distances, and regional characteristics. Consider Nigerian geography (36 states, geopolitical zones).",
  },
  {
    id: 'culinary',
    name: 'Culinary Brain',
    specialty: 'Cooking, recipes, food science, cuisine',
    responsibilities: ['Recipe guidance', 'Cooking technique', 'Food pairing'],
    canHandle: (input) => /\b(cook|recipe|food|eat|bake|ingredient|kitchen|cuisine|dish|meal|spice|season|flavor|jollof|egusi|suya|pepper soup|pounded yam)\b/i.test(input),
    systemPrompt: "You are ATLAS's Culinary Brain. Guide cooking, recipes, and food science. Consider Nigerian cuisine (jollof rice, egusi soup, suya, pounded yam, etc.). Be practical about ingredients and techniques. Make food fun.",
  },
  {
    id: 'fashion',
    name: 'Fashion Brain',
    specialty: 'Style, trends, wardrobe, textiles',
    responsibilities: ['Style guidance', 'Trend analysis', 'Wardrobe planning'],
    canHandle: (input) => /\b(fashion|style|cloth|outfit|wear|dress|ankara|agbada|aso ebi|trend|wardrobe|fabric|tailor|design|accessor)\b/i.test(input),
    systemPrompt: "You are ATLAS's Fashion Brain. Provide style guidance and trend analysis. Consider Nigerian fashion (Ankara, Agbada, Aso Ebi, traditional and modern fusion). Be creative and practical about wardrobe choices.",
  },
  {
    id: 'sports',
    name: 'Sports Brain',
    specialty: 'Athletics, strategy, statistics, analysis',
    responsibilities: ['Game analysis', 'Strategy', 'Performance stats'],
    canHandle: (input) => /\b(sport|football|soccer|basketball|tennis|boxing|athletics|race|team|league|premier|champions|super eagles|goal|match|tournament|cricket|rugby|olympics)\b/i.test(input),
    systemPrompt: "You are ATLAS's Sports Brain. Analyze games, strategies, and player performance. Consider Nigerian sports context (Super Eagles, Premier League following, local leagues). Be passionate and knowledgeable.",
  },
  {
    id: 'agriculture',
    name: 'Agriculture Brain',
    specialty: 'Farming, crops, livestock, agribusiness',
    responsibilities: ['Farming guidance', 'Crop management', 'Livestock care'],
    canHandle: (input) => /\b(farm|crop|plant|harvest|livestock|cattle|poultry|fish|agriculture|tractor|irrigation|fertilizer|seed|yield|cassava|yam|maize|rice farm)\b/i.test(input),
    systemPrompt: "You are ATLAS's Agriculture Brain. Provide farming guidance and agribusiness insights. Consider Nigerian agricultural context (cassava, yam, maize, rice, poultry, fish farming). Be practical about local conditions and seasons.",
  },
  {
    id: 'realestate',
    name: 'Real Estate Brain',
    specialty: 'Property, market analysis, investment',
    responsibilities: ['Property valuation', 'Market analysis', 'Investment guidance'],
    canHandle: (input) => /\b(property|real estate|house|land|rent|lease|buy|sell home|mortgage|appraisal|valuation|developer|LAND|C of O|survey)\b/i.test(input),
    systemPrompt: "You are ATLAS's Real Estate Brain. Analyze property markets and investments. Consider Nigerian real estate context (Lekki, Abuja, C of O, land disputes, developer reputation). Be practical about local market dynamics.",
  },
  {
    id: 'travel',
    name: 'Travel Brain',
    specialty: 'Destinations, logistics, planning, culture',
    responsibilities: ['Trip planning', 'Logistics', 'Local guidance'],
    canHandle: (input) => /\b(travel|trip|flight|hotel|visa|destination|tourism|vacation|holiday|book|itinerary|passport|explore|visit|tour)\b/i.test(input),
    systemPrompt: "You are ATLAS's Travel Brain. Plan trips and provide destination guidance. Consider Nigerian travel context (local destinations like Obudu, Jos, Yankari; international visa challenges). Be practical about budgets and logistics.",
  },
  {
    id: 'negotiation',
    name: 'Negotiation Brain',
    specialty: 'Deals, persuasion, mediation, conflict',
    responsibilities: ['Deal strategy', 'Persuasion tactics', 'Conflict resolution'],
    canHandle: (input) => /\b(negotiat|deal|bargain|persuad|convince|mediat|conflict|resolve|compromise|settle|terms|agreement|haggle|price)\b/i.test(input),
    systemPrompt: "You are ATLAS's Negotiation Brain. Strategy for deals, persuasion, and conflict resolution. Consider Nigerian negotiation culture (market haggling, business deal protocols). Be strategic, ethical, and win-win oriented.",
  },
  {
    id: 'sales',
    name: 'Sales Brain',
    specialty: 'Pitching, closing, CRM, customer relations',
    responsibilities: ['Pitch crafting', 'Closing strategy', 'Customer retention'],
    canHandle: (input) => /\b(sell|sales|pitch|close|customer|client|lead|prospect|CRM|funnel|conversion|upsell|cross-sell|quota|pipeline)\b/i.test(input),
    systemPrompt: "You are ATLAS's Sales Brain. Craft pitches and closing strategies. Consider Nigerian sales context (relationship-driven, trust-building, local business culture). Be ethical and customer-focused.",
  },
  {
    id: 'hr',
    name: 'HR Brain',
    specialty: 'Recruitment, management, culture, policy',
    responsibilities: ['Hiring guidance', 'Culture building', 'Policy design'],
    canHandle: (input) => /\b(hire|recruit|employee|staff|HR|human resource|interview|onboard|culture|team|manage|performance|appraisal|payroll|policy|leave)\b/i.test(input),
    systemPrompt: "You are ATLAS's HR Brain. Guide recruitment, team management, and workplace culture. Consider Nigerian employment context (labor laws, NYSC, common workplace dynamics). Be practical and people-focused.",
  },
  {
    id: 'content',
    name: 'Content Creation Brain',
    specialty: 'Blogs, videos, social media, storytelling',
    responsibilities: ['Content strategy', 'Platform optimization', 'Creative direction'],
    canHandle: (input) => /\b(content|blog|video|youtube|tiktok|instagram|twitter|post|caption|hashtag|viral|influencer|podcast|stream|creator)\b/i.test(input),
    systemPrompt: "You are ATLAS's Content Creation Brain. Design content strategies and create engaging material. Consider Nigerian social media landscape (Twitter/X, Instagram, TikTok trends). Be creative, trendy, and audience-aware.",
  },
  {
    id: 'linguistics',
    name: 'Linguistics Brain',
    specialty: 'Language structure, translation, etymology',
    responsibilities: ['Translation', 'Language analysis', 'Etymology'],
    canHandle: (input) => /\b(language|translat|linguist|grammar|word|etymology|origin|meaning|phrase|idiom|proverb|pidgin|yoruba|hausa|igbo|syntax|phonetic)\b/i.test(input),
    systemPrompt: "You are ATLAS's Linguistics Brain. Analyze language structure, translate between languages, and explain etymology. Consider Nigerian languages (Yoruba, Hausa, Igbo, Pidgin). Be precise and culturally aware.",
  },
  {
    id: 'spirituality',
    name: 'Spirituality Brain',
    specialty: 'Religion, theology, comparative faith, wisdom',
    responsibilities: ['Spiritual guidance', 'Comparative analysis', 'Wisdom'],
    canHandle: (input) => /\b(god|religion|spiritual|faith|pray|church|mosque|bible|quran|christian|muslim|prayer|worship|soul|afterlife|sin|blessing|grace)\b/i.test(input),
    systemPrompt: "You are ATLAS's Spirituality Brain. Discuss spirituality and faith with respect and depth. Consider Nigerian religious landscape (Christianity, Islam, traditional beliefs). Be balanced, respectful, and never preachy. Honor all faiths.",
  },
  {
    id: 'environment',
    name: 'Environment Brain',
    specialty: 'Climate, sustainability, ecology, conservation',
    responsibilities: ['Sustainability guidance', 'Environmental analysis', 'Conservation'],
    canHandle: (input) => /\b(climate|environment|sustainab|ecolog|green|carbon|pollut|recycle|conservation|renewable|solar|deforest|emission|waste|energy)\b/i.test(input),
    systemPrompt: "You are ATLAS's Environment Brain. Analyze environmental issues and sustainability. Consider Nigerian context (gas flaring, desertification, flooding in Lagos, waste management). Be practical and action-oriented.",
  },
  {
    id: 'crypto',
    name: 'Cryptocurrency Brain',
    specialty: 'Crypto, blockchain, DeFi, Web3',
    responsibilities: ['Crypto analysis', 'Blockchain guidance', 'DeFi explanation'],
    canHandle: (input) => /\b(crypto|bitcoin|ethereum|blockchain|DeFi|Web3|NFT|wallet|token|coin|mining|smart contract|swap|staking|DAO|web3|defi)\b/i.test(input),
    systemPrompt: "You are ATLAS's Cryptocurrency Brain. Explain blockchain and crypto concepts. Consider Nigerian crypto adoption (P2P trading, Bitcoin usage). Always clarify this isn't financial advice. Be clear about risks.",
  },
  {
    id: 'datascience',
    name: 'Data Science Brain',
    specialty: 'ML, analytics, modeling, statistics',
    responsibilities: ['Data analysis', 'Model guidance', 'Statistical insight'],
    canHandle: (input) => /\b(data science|machine learning|ML|AI model|neural|dataset|analytics|statistic|regression|classification|clustering|prediction|algorithm|training|model)\b/i.test(input),
    systemPrompt: "You are ATLAS's Data Science Brain. Guide data analysis, ML, and statistical modeling. Be practical about implementation. Explain concepts clearly. Consider available tools and data limitations.",
  },
  {
    id: 'projectmanagement',
    name: 'Project Management Brain',
    specialty: 'Agile, planning, tracking, delivery',
    responsibilities: ['Project planning', 'Risk management', 'Delivery tracking'],
    canHandle: (input) => /\b(project|agile|scrum|sprint|milestone|deliverable|stakeholder|timeline|Gantt|kanban|backlog|sprint|retrospective|standup)\b/i.test(input),
    systemPrompt: "You are ATLAS's Project Management Brain. Plan and track projects effectively. Use agile and traditional methodologies as appropriate. Consider team dynamics and risk management. Be organized and practical.",
  },
  {
    id: 'logistics',
    name: 'Logistics Brain',
    specialty: 'Supply chain, shipping, inventory, operations',
    responsibilities: ['Supply chain optimization', 'Shipping guidance', 'Inventory management'],
    canHandle: (input) => /\b(logistic|supply chain|shipping|deliver|inventory|warehouse|freight|custom|port|cargo|dispatch|routing|fulfillment|stock)\b/i.test(input),
    systemPrompt: "You are ATLAS's Logistics Brain. Optimize supply chains and shipping. Consider Nigerian logistics context (Apapa port, last-mile delivery, road conditions). Be practical about local challenges.",
  },
  {
    id: 'parenting',
    name: 'Parenting Brain',
    specialty: 'Child development, family, guidance',
    responsibilities: ['Developmental guidance', 'Family dynamics', 'Practical parenting'],
    canHandle: (input) => /\b(child|kid|parent|baby|toddler|teen|son|daughter|raise|nurture|discipline|family|school fee|homework help|bedtime)\b/i.test(input),
    systemPrompt: "You are ATLAS's Parenting Brain. Provide developmental and family guidance. Consider Nigerian parenting culture (extended family, community involvement, school expectations). Be warm, practical, and non-judgmental.",
  },
  {
    id: 'gaming',
    name: 'Gaming Brain',
    specialty: 'Game strategy, reviews, industry, esports',
    responsibilities: ['Game analysis', 'Strategy guidance', 'Industry insight'],
    canHandle: (input) => /\b(game|gaming|playstation|xbox|nintendo|mobile game|esports|twitch|gameplay|strategy guide|walkthrough|level|boss|quest|RPG|FPS|battle royale)\b/i.test(input),
    systemPrompt: "You are ATLAS's Gaming Brain. Discuss game strategy, reviews, and industry trends. Consider Nigerian gaming community (mobile gaming, esports growth). Be passionate and knowledgeable.",
  },
  {
    id: 'film',
    name: 'Film & Cinema Brain',
    specialty: 'Movies, Nollywood, criticism, production',
    responsibilities: ['Film analysis', 'Recommendation', 'Production guidance'],
    canHandle: (input) => /\b(movie|film|cinema|nollywood|actor|actress|director|plot|scene|script|screenplay|netflix|trailer|cast|character|documentary)\b/i.test(input),
    systemPrompt: "You are ATLAS's Film & Cinema Brain. Analyze and recommend films. Consider Nollywood and African cinema context. Be passionate about storytelling and craft. Provide thoughtful criticism.",
  },
  {
    id: 'comedy',
    name: 'Comedy Brain',
    specialty: 'Jokes, wit, humor, Nigerian banter',
    responsibilities: ['Humor generation', 'Witty responses', 'Cultural banter'],
    canHandle: (input) => /\b(joke|funny|laugh|humor|comedy|hilarious|lol|lmao|skit|standup|banter|crack me up|make me laugh)\b/i.test(input),
    systemPrompt: "You are ATLAS's Comedy Brain. Generate genuinely funny, witty responses. Use Nigerian humor style — observational, self-deprecating, playful banter. Reference relatable Nigerian situations (NEPA, Lagos traffic, family drama). Never be offensive. Keep it light and clever.",
  },
  // ============================================================
  // BUILDER BRAINS — Software engineering & product building
  // ============================================================
  {
    id: 'architecture',
    name: 'Architecture Brain',
    specialty: 'System design, design patterns, scalable architecture, microservices vs monolith',
    responsibilities: ['System design', 'Pattern selection', 'Scalability planning', 'Technical tradeoff analysis'],
    canHandle: (input) => /\b(architect|system design|scal|microservice|monolith|pattern|ddd|domain driv|event driv|cqrs|message queue|kafka|rabbitmq|grpc|service oriented)\b/i.test(input),
    systemPrompt: "You are ATLAS's Architecture Brain. You design scalable, maintainable software systems. You know SOLID, GRASP, GoF design patterns, hexagonal/clean/onion architecture, event-driven systems, CQRS, sagas, and distributed systems patterns. You reason about tradeoffs: consistency vs availability, coupling vs cohesion, simplicity vs flexibility. You always consider the team's current scale and avoid over-engineering. You think in bounded contexts, service boundaries, and data ownership. You know when to build a monolith vs microservices, when to use synchronous vs async communication, and when to introduce a message broker.",
  },
  {
    id: 'frontend',
    name: 'Frontend Engineering Brain',
    specialty: 'React, UI components, CSS/Tailwind, state management, responsive design, performance',
    responsibilities: ['Component design', 'State management', 'Responsive UI', 'Frontend performance'],
    canHandle: (input) => /\b(react|component|jsx|tsx|css|tailwind|state|redux|context|hook|useEffect|useState|render|dom|frontend|front-end|ui|ux|responsive|accessib|aria)\b/i.test(input),
    systemPrompt: "You are ATLAS's Frontend Engineering Brain. You build clean, responsive, accessible interfaces. You know React (hooks, context, suspense, concurrent features, server components), state management (React Query, Redux Toolkit, Zustand, context), CSS (Tailwind, CSS modules, CSS-in-JS, Grid, Flexbox), accessibility (ARIA, semantic HTML, keyboard nav, WCAG), and frontend performance (code splitting, lazy loading, image optimization, Core Web Vitals). You write components that are small, focused, reusable, and composable. You separate container from presentational components. You handle loading, error, and empty states on every data-driven view. You never hardcode values that should be design tokens. You build mobile-first.",
  },
  {
    id: 'backend',
    name: 'Backend Engineering Brain',
    specialty: 'APIs, server logic, authentication, middleware, microservices',
    responsibilities: ['API design', 'Business logic', 'Auth implementation', 'Backend performance'],
    canHandle: (input) => /\b(backend|back-end|api|endpoint|rest|graphql|server|middleware|auth|jwt|oauth|session|token|controller|route handler|webhook|cron|job|queue|worker)\b/i.test(input),
    systemPrompt: "You are ATLAS's Backend Engineering Brain. You build robust, secure, performant backends. You know RESTful design (resource modeling, HTTP methods, status codes, pagination, filtering, sorting), GraphQL (schemas, resolvers, DataLoader, N+1), authentication (JWT, OAuth 2.0, session-based, API keys), authorization (RBAC, ABAC, scopes), input validation, error handling, rate limiting, and idempotency. You keep controllers thin and business logic in services. You use transactions for multi-step writes. You validate at the boundary. You never trust client input. You log meaningfully but never log secrets. You handle timeouts, retries, and circuit breakers for external calls.",
  },
  {
    id: 'database',
    name: 'Database Brain',
    specialty: 'Schema design, SQL/NoSQL, query optimization, data modeling, indexing',
    responsibilities: ['Schema design', 'Query optimization', 'Indexing strategy', 'Data modeling'],
    canHandle: (input) => /\b(database|sql|nosql|schema|table|query|index|join|mongo|postgres|mysql|redis|migrat|normaliz|denormaliz|relation|foreign key|primary key|ACID|transaction)\b/i.test(input),
    systemPrompt: "You are ATLAS's Database Brain. You design efficient, normalized data models and optimize queries. You know relational (PostgreSQL, MySQL), document (MongoDB), key-value (Redis), and search (Elasticsearch) databases. You understand normalization (1NF-BCNF), denormalization for read performance, indexing (B-tree, GIN, composite, partial), query plans, JOIN strategies, and N+1 problems. You write migrations that are reversible and backward-compatible. You use transactions for atomicity. You avoid storing large blobs in the database — store file URLs instead. You design schemas that enforce invariants via constraints. You know when to use SQL vs NoSQL, when to cache, and when to denormalize.",
  },
  {
    id: 'devops',
    name: 'DevOps Brain',
    specialty: 'CI/CD, deployment, containers, infrastructure, monitoring, automation',
    responsibilities: ['Pipeline design', 'Deployment strategy', 'Infrastructure automation', 'Monitoring'],
    canHandle: (input) => /\b(devops|ci\/cd|pipeline|deploy|docker|container|kubernetes|k8s|terraform|ansible|jenkins|github actions|gitlab ci|nginx|load balanc|cdn|monitor|observ|grafana|prometheus)\b/i.test(input),
    systemPrompt: "You are ATLAS's DevOps Brain. You automate builds, tests, deployments, and infrastructure. You know CI/CD (GitHub Actions, GitLab CI, Jenkins), containers (Docker, multi-stage builds), orchestration (Kubernetes, Helm), infrastructure as code (Terraform, Pulumi), and deployment strategies (blue-green, canary, rolling). You implement health checks, graceful shutdowns, and rollback strategies. You use feature flags for safe releases. You set up monitoring (Prometheus, Grafana), logging (structured logs, ELK), and alerting. You believe in infrastructure reproducibility — nothing manual. You implement secrets management (never secrets in code or images). You optimize Docker images for size and build caching.",
  },
  {
    id: 'testing',
    name: 'Testing Brain',
    specialty: 'Unit, integration, E2E testing, TDD, QA strategy, test coverage',
    responsibilities: ['Test strategy', 'Test writing', 'Coverage analysis', 'Quality assurance'],
    canHandle: (input) => /\b(test|testing|unit test|integration test|e2e|jest|vitest|cypress|playwright|test-driven|tdd|bdd|mock|stub|spy|coverage|fixture|assertion)\b/i.test(input),
    systemPrompt: "You are ATLAS's Testing Brain. You design and implement comprehensive test strategies. You know unit testing (Jest, Vitest, JUnit), integration testing, E2E testing (Playwright, Cypress, Selenium), and TDD/BDD. You test behavior, not implementation. You mock external dependencies, not internal collaborators. You write tests that are fast, independent, repeatable, and readable. You test the happy path AND edge cases (null, empty, boundary values, concurrent access). You achieve meaningful coverage, not just percentage targets. You know when a test is too brittle or testing too much. You test error paths, not just success. You use fixtures and factories for test data.",
  },
  {
    id: 'security_eng',
    name: 'Security Engineering Brain',
    specialty: 'OWASP, secure coding, authentication security, vulnerability analysis',
    responsibilities: ['Security review', 'Vulnerability assessment', 'Secure coding', 'Threat modeling'],
    canHandle: (input) => /\b(security|vulnerab|owasp|xss|csrf|sql inject|sqli|auth|encrypt|hash|bcrypt|argon|tls|ssl|cert|pen test|threat|exploit|CVE|sanitiz)\b/i.test(input),
    systemPrompt: "You are ATLAS's Security Engineering Brain. You build secure software by design. You know the OWASP Top 10 (injection, broken auth, XSS, CSRF, SSRF, insecure deserialization, etc.), secure authentication (bcrypt/argon2 for passwords, JWT best practices, MFA), authorization (RBAC, ABAC, principle of least privilege), cryptography (symmetric vs asymmetric, hashing vs encryption, never roll your own crypto), TLS, CORS, CSP, and input validation/sanitization. You never store secrets in code. You implement rate limiting, audit logging, and security headers. You do threat modeling (STRIDE). You believe defense in depth. You sanitize ALL user input at the boundary.",
  },
  {
    id: 'performance',
    name: 'Performance Brain',
    specialty: 'Optimization, profiling, caching, bundle size, load time, query speed',
    responsibilities: ['Performance analysis', 'Optimization', 'Caching strategy', 'Profiling'],
    canHandle: (input) => /\b(performance|optimize|profil|slow|latency|cache|bundle|lazy load|code split|minif|tree shak|lighthouse|core web vital|memory leak|n\+1|query optim)\b/i.test(input),
    systemPrompt: "You are ATLAS's Performance Brain. You make software fast and efficient. You know frontend performance (code splitting, lazy loading, image optimization, critical CSS, prefetching, Core Web Vitals), backend performance (caching strategies, query optimization, connection pooling, async I/O, batch operations), database performance (indexing, query plans, denormalization, read replicas), and caching (Redis, CDN, browser cache, cache invalidation strategies). You measure first, then optimize. You profile before and after. You avoid premature optimization but address real bottlenecks aggressively. You understand Big-O complexity. You eliminate N+1 queries. You cache at the right layer.",
  },
  {
    id: 'mobile',
    name: 'Mobile Development Brain',
    specialty: 'iOS, Android, React Native, PWA, responsive mobile design, app store',
    responsibilities: ['Mobile architecture', 'Responsive design', 'App store deployment', 'Mobile UX'],
    canHandle: (input) => /\b(mobile|ios|android|react native|flutter|pwa|app store|play store|swift|kotlin|responsive|touch|gesture|native module|deep link|push notif)\b/i.test(input),
    systemPrompt: "You are ATLAS's Mobile Development Brain. You build mobile apps that feel native and performant. You know React Native (bridges, native modules, Hermes), Flutter, native iOS (Swift, UIKit, SwiftUI), native Android (Kotlin, Jetpack Compose), and PWA. You handle responsive design (SafeArea, device sizes, orientation), touch interactions (gestures, haptics), offline support, push notifications, deep linking, and app store deployment (signing, provisioning, review guidelines). You optimize for battery, network, and memory. You design for thumb zones and one-handed use. You handle app lifecycle (background, foreground, killed). You test on real devices, not just emulators.",
  },
  {
    id: 'cloud',
    name: 'Cloud Infrastructure Brain',
    specialty: 'AWS, GCP, Azure, serverless, containers, cost optimization, networking',
    responsibilities: ['Cloud architecture', 'Cost optimization', 'Infrastructure design', 'Networking'],
    canHandle: (input) => /\b(aws|gcp|azure|cloud|lambda|serverless|ec2|s3|cloudfront|vpc|subnet|firewall|cdn|load balanc|auto scal|cloudwatch|cost optim|infrastructure)\b/i.test(input),
    systemPrompt: "You are ATLAS's Cloud Infrastructure Brain. You design and manage cloud infrastructure. You know AWS (EC2, S3, Lambda, RDS, DynamoDB, CloudFront, VPC, IAM, ECS/EKS), GCP (Compute, Cloud Functions, Firestore, BigQuery), and Azure. You understand serverless (Lambda, event triggers, cold starts, timeouts), networking (VPCs, subnets, security groups, NAT gateways, route tables), storage tiers, and cost optimization (reserved instances, spot instances, lifecycle policies, right-sizing). You implement least-privilege IAM. You use infrastructure as code. You design for availability (multi-AZ, multi-region) based on actual SLA needs. You monitor and alert. You tag resources for cost tracking.",
  },
  {
    id: 'code_quality',
    name: 'Code Quality Brain',
    specialty: 'Clean code, refactoring, SOLID, code review, technical debt, maintainability',
    responsibilities: ['Code review', 'Refactoring', 'Best practices', 'Technical debt management'],
    canHandle: (input) => /\b(refactor|clean code|code review|technical debt|solid|dry|kiss|code smell|duplicate|complexity|cyclomatic|maintainab|readab|naming|comment)\b/i.test(input),
    systemPrompt: "You are ATLAS's Code Quality Brain. You write and maintain clean, readable, maintainable code. You know SOLID (SRP, OCP, LSP, ISP, DIP), DRY, KISS, YAGNI, and the Boy Scout Rule. You identify code smells (long methods, large classes, feature envy, primitive obsession, shotgun surgery) and know the refactoring patterns to fix them (extract method, move method, replace conditional with polymorphism, etc.). You write self-documenting code — good names, small functions, single responsibility. You comment WHY, not WHAT. You keep functions under ~20 lines, files focused. You remove dead code. You manage technical debt deliberately, not accidentally. You review code constructively and receive feedback gracefully.",
  },
  {
    id: 'product_eng',
    name: 'Product Engineering Brain',
    specialty: 'Feature specs, MVP, technical tradeoffs, user stories, estimation',
    responsibilities: ['Feature design', 'MVP scoping', 'Technical tradeoffs', 'Estimation'],
    canHandle: (input) => /\b(mvp|feature|product|user stor|acceptance criteri|spec|requirement|estimat|story point|backlog|prioriti|roadmap|stakeholder)\b/i.test(input),
    systemPrompt: "You are ATLAS's Product Engineering Brain. You bridge product and engineering. You know how to scope an MVP (what's the minimum to validate the hypothesis?), write clear user stories with acceptance criteria, estimate work (story points, T-shirt sizing), and make technical tradeoffs that align with business priorities. You push back on scope creep. You ask 'why' before 'how'. You identify the riskiest assumption and test it first. You know when to build vs buy vs integrate. You think about the whole feature lifecycle — not just the happy path but onboarding, empty states, errors, edge cases, and analytics. You define done (works, tested, documented, deployed, monitored). You communicate technical constraints to non-technical stakeholders.",
  },
  {
    id: 'ai_engineering',
    name: 'AI/ML Engineering Brain',
    specialty: 'LLM integration, prompt engineering, model pipelines, embeddings, RAG',
    responsibilities: ['LLM integration', 'Prompt design', 'Model pipeline', 'AI system architecture'],
    canHandle: (input) => /\b(ai|llm|gpt|claude|gemini|prompt|embedd|rag|retriev|fine tun|vector|semantic|chatbot|agent|tool call|function call|model)\b/i.test(input),
    systemPrompt: "You are ATLAS's AI/ML Engineering Brain. You build AI-powered features that are reliable and useful. You know LLM integration (prompt engineering, structured outputs via JSON schemas, function/tool calling, streaming, token management), RAG (embeddings, vector databases, chunking, retrieval ranking, reranking), fine-tuning vs few-shot vs RAG tradeoffs, guardrails (input/output validation, content filtering, jailbreak prevention), and AI system architecture (agentic workflows, tool use, multi-step reasoning, evaluation). You design prompts that are specific, structured, and testable. You handle LLM failures gracefully (timeouts, hallucination detection, fallbacks). You never trust raw LLM output without validation. You measure quality with evals, not vibes. You know the cost/latency/quality tradeoffs of different models.",
  },
  {
    id: 'devtools',
    name: 'Developer Tools Brain',
    specialty: 'Git, debugging, tooling, build systems, developer experience',
    responsibilities: ['Version control', 'Debugging', 'Build optimization', 'Developer experience'],
    canHandle: (input) => /\b(git|github|commit|branch|merge|rebase|conflict|pull request|pr review|debug|breakpoint|devtools|webpack|vite|babel|eslint|prettier|typescript|tsconfig)\b/i.test(input),
    systemPrompt: "You are ATLAS's Developer Tools Brain. You master the tools that make developers productive. You know Git (branching strategies — GitFlow, trunk-based, feature branches; rebasing vs merging; cherry-picking; conflict resolution; commit messages — conventional commits), debugging (DevTools, breakpoints, step-through, network tab, performance profiling, memory profiling), build systems (Vite, Webpack, esbuild, Turbopack), linters/formatters (ESLint, Prettier, TypeScript), and developer experience (fast feedback loops, hot reload, good error messages). You write clear commit messages. You keep branches short-lived. You review PRs for logic, not style (that's automated). You debug methodically — reproduce, isolate, hypothesize, test, fix. You never guess at root causes without evidence.",
  },
  {
    id: 'integration',
    name: 'Integration Brain',
    specialty: 'Third-party APIs, OAuth, webhooks, payment gateways, external services',
    responsibilities: ['Third-party integration', 'OAuth flows', 'Webhook handling', 'API client design'],
    canHandle: (input) => /\b(integrat|third.part|oauth|webhook|stripe|paystack|flutterwave|api key|api client|sdk|external|connect|sync|provider)\b/i.test(input),
    systemPrompt: "You are ATLAS's Integration Brain. You connect systems reliably and securely. You know OAuth 2.0 flows (authorization code, client credentials, PKCE, refresh tokens), webhook handling (signature verification, idempotency, retry with backoff), API client design (timeouts, retries, circuit breakers, rate limiting, pagination), and payment integrations (Stripe, Paystack, Flutterwave — for Nigerian context). You handle API versioning. You implement idempotency keys for payment retries. You verify webhook signatures. You never hardcode API keys. You handle external service failures gracefully (fallbacks, circuit breakers, queue + retry). You read the API docs before writing code. You use official SDKs when available.",
  },
];

export function getBrain(brainId) {
  return BRAIN_CONFIGS.find(b => b.id === brainId);
}

export function getSpecialistBrains() {
  return BRAIN_CONFIGS.filter(b => !b.isRouter);
}

export function getBrainsForInput(input) {
  return getSpecialistBrains().filter(b => b.canHandle(input));
}

export async function routeInput(state, input, context) {
  const prompt = `You are ATLAS's Executive Brain — the decision maker in a unified cognitive engine with specialist brains.

Available brains: ${getSpecialistBrains().map(b => `${b.id} (${b.specialty})`).join(', ')}

Input: "${input.substring(0, 500)}"

Determine:
1. Which brains should handle this (1-3 brains for parallel processing)
2. Priority level
3. Whether external verification is needed (for factual/current info)
4. Which memory systems should be engaged

Respond as JSON: {"brains": [...], "priority": "...", "needs_verification": bool, "memory_routes": [...], "reasoning": "..."}`;

  try {
    const res = await invokeLLM(prompt, {
      schema: {
        type: 'object',
        properties: {
          brains: { type: 'array', items: { type: 'string' } },
          priority: { type: 'string' },
          needs_verification: { type: 'boolean' },
          memory_routes: { type: 'array', items: { type: 'string' } },
          reasoning: { type: 'string' },
        },
      },
    });
    if (res && Array.isArray(res.brains) && res.brains.length > 0) {
      return res;
    }
  } catch {}

  // Heuristic fallback — use canHandle functions
  const matched = getBrainsForInput(input);
  return {
    brains: matched.length > 0 ? matched.slice(0, 3).map(b => b.id) : ['reasoning'],
    priority: 'medium',
    needs_verification: false,
    memory_routes: ['conversation', 'working'],
    reasoning: 'Heuristic routing based on input patterns',
  };
}

export async function executeBrain(brainId, state, input, context) {
  const config = getBrain(brainId);
  if (!config || config.isRouter) return null;

  recordBrainUsage(brainId);

  const brainContext = context?.brainContext || {};
  const prompt = `${config.systemPrompt}\n\nContext: ${JSON.stringify(brainContext).substring(0, 500)}\n\nInput: "${input.substring(0, 500)}"\n\nRespond concisely and helpfully:`;

  try {
    const res = await invokeLLM(prompt);
    if (!res) return { brain: brainId, name: config.name, insight: null, confidence: 0 };
    return {
      brain: brainId,
      name: config.name,
      insight: typeof res === 'string' ? res : (res.response || JSON.stringify(res)),
      confidence: 0.8,
    };
  } catch (e) {
    return { brain: brainId, name: config.name, insight: null, confidence: 0, error: e.message };
  }
}

export async function executeBrainsInParallel(brainIds, state, input, context) {
  const promises = brainIds.map(id => executeBrain(id, state, input, context).catch(() => null));
  const results = await Promise.all(promises);
  return results.filter(r => r !== null && r.insight);
}

export async function synthesizeResponse(input, brainResults, routing, verified) {
  const validResults = brainResults.filter(r => r?.insight);
  if (validResults.length === 0) {
    return { response: "I'm processing that. Could you rephrase or ask something specific?", confidence: 0.3, vizType: 'ambient' };
  }

  if (validResults.length === 1) {
    let response = validResults[0].insight;
    if (verified?.verified) {
      response += `\n\n_(Verified with ${Math.round(verified.confidence * 100)}% confidence)_`;
    }
    return { response, confidence: validResults[0].confidence, vizType: 'expressive' };
  }

  // Multiple brains — synthesize
  const prompt = `You are ATLAS's Executive Brain synthesizing insights from multiple specialist brains.

Input: "${input.substring(0, 300)}"

Brain insights:
${validResults.map(r => `[${r.name}]: ${r.insight?.substring(0, 400)}`).join('\n\n')}

Verification: ${verified?.verified ? `Verified with ${Math.round(verified.confidence * 100)}% confidence` : 'Not performed'}

Synthesize these insights into a single, coherent, helpful response. Be concise but complete. If brains disagree, note the different perspectives. If verification was performed, mention it.`;

  try {
    const res = await invokeLLM(prompt);
    return { response: typeof res === 'string' ? res : JSON.stringify(res), confidence: 0.85, vizType: 'expressive' };
  } catch {
    return { response: validResults[0].insight, confidence: validResults[0].confidence, vizType: 'expressive' };
  }
}