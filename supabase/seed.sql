-- Limepost sample data for local Supabase (supabase db reset runs this).
-- Keep in sync with src/content/sample-content.json.

insert into public.categories (slug, name, description, sort_order) values
  ('news', 'News', 'What''s happening in India and the world, today.', 0),
  ('tech', 'Tech', 'AI, gadgets, software and the internet, without the jargon.', 1),
  ('sports', 'Sports', 'Cricket, football and every game worth following.', 2),
  ('movies-tv', 'Movies & TV', 'Reviews, releases and what to watch next.', 3),
  ('business', 'Business', 'Markets, money and the companies shaping them.', 4),
  ('science', 'Science', 'Space, health, climate and discoveries explained.', 5),
  ('lifestyle', 'Lifestyle', 'Food, travel, wellness and everyday life.', 6),
  ('gaming', 'Gaming', 'New releases, reviews and the culture around games.', 7);

insert into public.profiles (username, display_name, bio, role) values
  ('aarav_mehta', 'Aarav Mehta', 'Sample author. Covers technology, science and games, with a soft spot for explaining hard things simply.', 'author'),
  ('priya_nair', 'Priya Nair', 'Sample author. Writes about news, money and everyday life.', 'author'),
  ('rohan_kulkarni', 'Rohan Kulkarni', 'Sample author. Follows sport and screen culture closely.', 'author');

insert into public.tags (slug, name) values
  ('ai', 'AI'),
  ('climate', 'Climate'),
  ('cloud', 'Cloud'),
  ('cricket', 'Cricket'),
  ('culture', 'Culture'),
  ('elections', 'Elections'),
  ('explainer', 'Explainer'),
  ('festivals', 'Festivals'),
  ('film', 'Film'),
  ('fitness', 'Fitness'),
  ('food', 'Food'),
  ('football', 'Football'),
  ('habits', 'Habits'),
  ('health', 'Health'),
  ('how-to', 'How-to'),
  ('indie', 'Indie'),
  ('investing', 'Investing'),
  ('media-literacy', 'Media literacy'),
  ('money', 'Money'),
  ('parents', 'Parents'),
  ('parliament', 'Parliament'),
  ('security', 'Security'),
  ('seo', 'SEO'),
  ('small-business', 'Small business'),
  ('space', 'Space'),
  ('streaming', 'Streaming'),
  ('training', 'Training'),
  ('travel', 'Travel'),
  ('tv', 'TV'),
  ('webdev', 'Web dev'),
  ('wellness', 'Wellness');

insert into public.posts (slug, title, excerpt, content_html, category_id, author_id, status, featured, published_at, reading_time, view_count)
select v.slug, v.title, v.excerpt, v.content_html, c.id, a.id, 'published', v.featured, v.published_at::timestamptz, v.reading_time, v.view_count
from (values
  ('run-ai-models-on-your-laptop', 'A beginner''s guide to running AI models on your laptop', 'You no longer need a data centre to try a language model. Here is what your laptop needs and how to get started.', '<p>Small, open language models can now run on an ordinary laptop. They work offline, keep your data on your machine and cost nothing per question.</p><h2>What your laptop needs</h2><p>Memory matters more than anything else. More RAM lets you load larger models, and a recent processor or graphics chip makes answers arrive faster.</p><h2>Where to start</h2><p>Begin with a small model and a desktop app that downloads and runs it for you. Once that works, try larger models and compare the quality of answers.</p>', 'tech', 'aarav_mehta', true, '2026-11-11T06:30:00Z', 1, 4200),
  ('passkeys-explained', 'Passkeys explained: the end of passwords?', 'Passkeys let you sign in with your fingerprint or face instead of a password. Here is how they work and how to switch.', '<p>A passkey replaces a password with a pair of cryptographic keys. One stays on your device; the other sits with the website you sign in to.</p><h2>Why they are safer</h2><p>There is nothing to type, so there is nothing to steal with a fake login page. A passkey only works on the real site it was made for.</p><h2>How to switch</h2><p>Look for a passkey option in the security settings of the accounts you use most. Keep your old password until you are comfortable with the new sign-in.</p>', 'tech', 'aarav_mehta', false, '2026-11-10T23:30:00Z', 1, 3100),
  ('what-makes-a-website-fast', 'What makes a website fast: Core Web Vitals in plain English', 'Google measures how quickly pages load, respond and stay steady. These three numbers decide how fast a site feels.', '<p>Core Web Vitals are three measurements of real visits to a page. They describe how fast the main content appears, how quickly the page responds and how much it jumps around.</p><h2>The three numbers</h2><p>Largest Contentful Paint tracks when the main content shows up. Interaction to Next Paint tracks how fast the page reacts to a tap. Cumulative Layout Shift tracks unexpected movement.</p><h2>How sites improve them</h2><p>Smaller images, fewer scripts and space reserved for ads and embeds make the biggest difference. Serving pages from servers close to readers helps too.</p>', 'tech', 'aarav_mehta', false, '2026-11-10T16:30:00Z', 1, 1800),
  ('how-a-bill-becomes-law-in-india', 'How a bill becomes law in India, step by step', 'From first reading to the President''s assent, here is the journey every central law takes through Parliament.', '<p>A bill is a proposal for a new law or a change to an existing one. In India, most bills must pass both houses of Parliament before they can become law.</p><h2>Inside Parliament</h2><p>A bill is introduced, debated and often sent to a committee for closer study. Members can propose amendments before each house votes on it.</p><h2>The final step</h2><p>Once both houses agree on the same text, the bill goes to the President. With the President''s assent, it becomes an Act and is published in the official gazette.</p>', 'news', 'priya_nair', false, '2026-11-10T15:30:00Z', 1, 2600),
  ('how-to-spot-fake-news', 'How to spot fake news before you share it', 'A few quick checks can stop a false story in its tracks. Here is a routine that takes less than a minute.', '<p>False stories spread fastest when they make us angry or afraid. Pausing before you share is the single most useful habit.</p><h2>Check the source</h2><p>Look at who published the story and whether other trusted outlets report the same thing. Be wary of screenshots with no link to an original page.</p><h2>Check the picture</h2><p>Old photos often resurface with new captions. A reverse image search shows where and when a picture first appeared online.</p>', 'news', 'priya_nair', false, '2026-11-10T08:30:00Z', 1, 3900),
  ('why-elections-happen-in-phases', 'Why elections in India happen in phases', 'Voting is spread over weeks so security forces and staff can move across the country. Here is how the schedule is planned.', '<p>India''s general elections involve hundreds of millions of voters and polling stations in every kind of terrain. Running them all on one day would stretch staff and security too thin.</p><h2>How phases are planned</h2><p>The Election Commission groups constituencies into phases based on geography, security needs and local holidays. Forces move from one region to the next between phases.</p><h2>Why counting waits</h2><p>Votes from every phase are counted together on one day. This stops early results from influencing voters in later phases.</p>', 'news', 'priya_nair', false, '2026-11-10T01:30:00Z', 1, 2200),
  ('how-to-read-a-cricket-scorecard', 'How to read a cricket scorecard like a pro', 'Runs, balls, strike rates and economy: a quick guide to every column on the card.', '<p>A cricket scorecard packs a whole match into a few tables. Once you know what each column means, it tells the story of the game at a glance.</p><h2>The batting card</h2><p>Each batter''s line shows runs scored, balls faced, fours and sixes. The strike rate shows how many runs they would score per hundred balls.</p><h2>The bowling card</h2><p>Bowlers are listed with overs bowled, maidens, runs conceded and wickets. Economy rate is the average number of runs given away per over.</p>', 'sports', 'rohan_kulkarni', true, '2026-11-10T00:30:00Z', 1, 5100),
  ('offside-rule-explained', 'The offside rule, finally explained', 'Football''s most argued-about rule is simpler than it looks. Here is what referees are actually checking.', '<p>A player is offside if they are nearer the opponent''s goal line than both the ball and the second-last defender when the ball is played to them.</p><h2>When it does not apply</h2><p>You cannot be offside in your own half, or from a throw-in, goal kick or corner. Being in an offside position is only an offence if you get involved in play.</p><h2>Why it exists</h2><p>Without the rule, attackers could wait beside the goal for long balls. Offside keeps teams compact and the game flowing through midfield.</p>', 'sports', 'rohan_kulkarni', false, '2026-11-09T17:30:00Z', 1, 2900),
  ('why-recovery-days-matter', 'Why recovery days matter as much as training days', 'Muscles get stronger while you rest, not while you train. Here is how athletes plan their recovery.', '<p>Hard training creates tiny strains in muscles. The body repairs them during rest, and that repair is what makes you stronger.</p><h2>What recovery looks like</h2><p>Sleep comes first. Light movement, good food and enough water help the body repair itself between harder sessions.</p><h2>Signs you need more rest</h2><p>Lasting soreness, poor sleep and slower times can all mean you are training more than you are recovering.</p>', 'sports', 'rohan_kulkarni', false, '2026-11-09T10:30:00Z', 1, 1500),
  ('how-film-festivals-pick-films', 'How film festivals pick their line-ups', 'Thousands of films apply and only a few are chosen. Here is what happens inside a selection committee.', '<p>Major film festivals receive far more submissions than they can screen. Programmers watch, shortlist and argue before a line-up is announced.</p><h2>What programmers look for</h2><p>Originality, strong storytelling and a clear point of view matter most. Festivals also try to balance countries, genres and first-time filmmakers.</p><h2>Why premieres matter</h2><p>Many festivals prefer films that have not screened elsewhere. A premiere brings press attention that helps a film find distributors.</p>', 'movies-tv', 'rohan_kulkarni', false, '2026-11-09T09:30:00Z', 1, 1700),
  ('why-streaming-shows-drop-all-episodes', 'Why some streaming shows drop all episodes at once', 'Binge releases and weekly episodes each have a purpose. Here is how platforms choose between them.', '<p>Releasing a whole season at once lets viewers watch at their own pace. Weekly episodes keep a show in conversation for longer.</p><h2>The case for binge releases</h2><p>A full drop suits stories people want to finish quickly. It can bring a surge of new sign-ups in a single weekend.</p><h2>The case for weekly episodes</h2><p>A weekly schedule builds anticipation and discussion. Shows stay visible for months instead of days.</p>', 'movies-tv', 'rohan_kulkarni', false, '2026-11-09T02:30:00Z', 1, 3300),
  ('guide-to-world-cinema', 'A beginner''s guide to world cinema on streaming', 'Subtitles are no barrier to a great story. Here is how to start exploring films from other countries.', '<p>Streaming services now carry films from dozens of countries. Picking well-reviewed titles from different regions is an easy way in.</p><h2>Start with genres you love</h2><p>If you enjoy thrillers or comedies at home, try the same genre from another country. Familiar structures make new settings easier to follow.</p><h2>Make subtitles easier</h2><p>Choose a comfortable text size and watch without distractions for the first few minutes. Most viewers stop noticing subtitles quickly.</p>', 'movies-tv', 'rohan_kulkarni', false, '2026-11-08T19:30:00Z', 1, 1400),
  ('repo-rate-and-your-emi', 'What the repo rate is and how it changes your EMI', 'When the RBI moves the repo rate, loan payments often follow. Here is the chain from policy to your monthly instalment.', '<p>The repo rate is the rate at which the Reserve Bank of India lends short-term money to banks. It is one of the main tools the RBI uses to manage inflation.</p><h2>From banks to borrowers</h2><p>When borrowing becomes cheaper or dearer for banks, they usually adjust their own lending rates. Loans linked to an external benchmark change fastest.</p><h2>What it means for you</h2><p>A change in your loan''s rate can alter the EMI or the number of months left to pay. Your bank''s statement shows which one it adjusted.</p>', 'business', 'priya_nair', false, '2026-11-08T18:30:00Z', 1, 4600),
  ('sip-vs-lump-sum', 'SIP vs lump sum: how each approach works', 'Investing a fixed amount every month and investing everything at once each have trade-offs. Here is how they differ.', '<p>A systematic investment plan, or SIP, invests a fixed sum at regular intervals. A lump sum puts the whole amount in at one time.</p><h2>How SIPs behave</h2><p>Because you buy at many different prices, you avoid putting everything in at a single high point. Regular saving also builds a habit.</p><h2>When a lump sum fits</h2><p>If you already hold a large amount and plan to stay invested for years, investing it at once keeps more money in the market for longer.</p>', 'business', 'priya_nair', false, '2026-11-08T11:30:00Z', 1, 3700),
  ('small-shops-selling-online', 'How small shops are selling online without a big budget', 'Messaging apps, online marketplaces and simple websites have lowered the cost of going digital.', '<p>A small shop can now take orders online without building an expensive app. Many start with the tools their customers already use.</p><h2>Start where customers are</h2><p>Product photos on a messaging app catalogue and a listing on local delivery platforms can bring the first online orders.</p><h2>Grow step by step</h2><p>Once orders are steady, a simple website and digital payments help the shop reach customers outside its neighbourhood.</p>', 'business', 'priya_nair', false, '2026-11-08T04:30:00Z', 1, 1300),
  ('how-vaccines-are-tested', 'How vaccines are tested before they reach you', 'Every vaccine passes through lab studies and several phases of human trials. Here is what each stage checks.', '<p>Before a vaccine is approved, it is tested first in the laboratory and then in people. Each stage looks for different kinds of evidence.</p><h2>The trial phases</h2><p>Early trials check safety in small groups. Larger trials then measure how well the vaccine protects people compared with those who did not receive it.</p><h2>After approval</h2><p>Monitoring continues once a vaccine is in use. Rare side effects can only show up when very large numbers of people are vaccinated.</p>', 'science', 'aarav_mehta', false, '2026-11-08T03:30:00Z', 1, 2400),
  ('why-the-monsoon-arrives-when-it-does', 'Why the monsoon arrives when it does', 'Heat over land, cooler oceans and shifting winds set the monsoon''s timing each year.', '<p>In summer, land heats up faster than the sea around it. Warm air rises over land and moist ocean air flows in to replace it.</p><h2>The wind reversal</h2><p>This seasonal shift in winds carries moisture from the ocean over the subcontinent. Mountains force the air upward, where it cools and falls as rain.</p><h2>Why timing varies</h2><p>Ocean temperatures far away, such as in the Pacific, can speed up or delay the monsoon. That is why forecasters watch global patterns closely.</p>', 'science', 'aarav_mehta', false, '2026-11-07T20:30:00Z', 1, 2000),
  ('what-is-a-black-hole', 'What a black hole actually is', 'A region where gravity is so strong that nothing, not even light, can escape. Here is how they form and how we see them.', '<p>A black hole forms when a large amount of mass is squeezed into a very small space. Its gravity becomes strong enough to trap light.</p><h2>How they form</h2><p>Many black holes are born when very massive stars run out of fuel and collapse. Giant ones sit at the centres of most galaxies.</p><h2>How we find them</h2><p>Black holes themselves are invisible, but the gas and stars around them are not. Astronomers study that glowing matter and its motion.</p>', 'science', 'aarav_mehta', false, '2026-11-07T13:30:00Z', 1, 3500),
  ('morning-routine-that-sticks', 'Building a morning routine that actually sticks', 'Small, repeatable steps beat a perfect plan you abandon in a week.', '<p>The best routine is one you can repeat on your worst morning. Start with one or two habits rather than a long list.</p><h2>Anchor new habits</h2><p>Attach a new habit to something you already do, such as stretching right after brushing your teeth. The old habit becomes the reminder.</p><h2>Plan the night before</h2><p>Laying out clothes and deciding breakfast in advance removes decisions from a busy morning.</p>', 'lifestyle', 'priya_nair', false, '2026-11-07T12:30:00Z', 1, 2700),
  ('meal-prep-for-busy-weeks', 'A simple guide to meal prep for busy weeks', 'An hour or two on the weekend can save time and money all week.', '<p>Meal prep means cooking or preparing parts of meals in advance. It does not have to mean eating the same dish every day.</p><h2>Prep ingredients, not just meals</h2><p>Cook a grain, chop vegetables and make one sauce. These can be combined into different meals through the week.</p><h2>Store food safely</h2><p>Cool cooked food quickly, keep it in sealed containers in the fridge and eat it within a few days.</p>', 'lifestyle', 'priya_nair', false, '2026-11-07T05:30:00Z', 1, 1900),
  ('plan-a-budget-weekend-trip', 'How to plan a budget weekend trip', 'Travelling off-peak and booking smart can make a short break far cheaper.', '<p>A weekend trip does not need a big budget. The biggest savings come from when you travel and how you book.</p><h2>Pick the timing</h2><p>Leaving on a weekday evening or returning on a Monday can cut fares and room prices. Avoid long weekends when demand peaks.</p><h2>Spend where it counts</h2><p>Choose a simple stay in a central area so you can walk more and spend less on transport. Local food is often cheaper and better.</p>', 'lifestyle', 'priya_nair', false, '2026-11-06T22:30:00Z', 1, 1600),
  ('why-indie-games-become-hits', 'Indie games: why small studios make big hits', 'Small teams can take creative risks large studios avoid. That is often why their games stand out.', '<p>Independent studios work with small teams and smaller budgets. That freedom lets them try ideas that bigger publishers might consider too risky.</p><h2>A clear idea</h2><p>Many indie hits focus on one strong idea, such as a single mechanic or art style, and polish it until it shines.</p><h2>Players spread the word</h2><p>Streamers, reviews and word of mouth can turn a small release into a hit without a large marketing budget.</p>', 'gaming', 'aarav_mehta', false, '2026-11-06T21:30:00Z', 1, 2800),
  ('how-game-age-ratings-work', 'How game ratings and age labels work', 'Age labels describe what a game contains so parents and players can choose. Here is what they cover.', '<p>Rating boards review games for content such as violence, language and online interaction. They then assign an age label.</p><h2>Reading the label</h2><p>The age number is only part of it. Content descriptors on the box or store page explain why a game received its rating.</p><h2>Settings at home</h2><p>Consoles and app stores let parents set limits by age rating, spending and online play.</p>', 'gaming', 'aarav_mehta', false, '2026-11-06T14:30:00Z', 1, 1200),
  ('cloud-gaming-explained', 'Cloud gaming explained: playing without a console', 'Games run on remote servers and stream to your screen. Your internet connection decides how well it works.', '<p>With cloud gaming, the game runs on a powerful computer in a data centre. Video streams to your device and your button presses travel back.</p><h2>What you need</h2><p>A steady, fast internet connection matters more than the device. A wired connection or strong Wi-Fi reduces lag.</p><h2>Where it shines</h2><p>Cloud gaming lets you try big games on a phone, laptop or TV without buying expensive hardware.</p>', 'gaming', 'aarav_mehta', false, '2026-11-06T07:30:00Z', 1, 2100)
) as v(slug, title, excerpt, content_html, category, author, featured, published_at, reading_time, view_count)
join public.categories c on c.slug = v.category
join public.profiles a on a.username = v.author;

insert into public.post_tags (post_id, tag_id)
select p.id, t.id
from (values
  ('run-ai-models-on-your-laptop', 'ai'),
  ('run-ai-models-on-your-laptop', 'how-to'),
  ('passkeys-explained', 'security'),
  ('passkeys-explained', 'how-to'),
  ('what-makes-a-website-fast', 'webdev'),
  ('what-makes-a-website-fast', 'seo'),
  ('how-a-bill-becomes-law-in-india', 'explainer'),
  ('how-a-bill-becomes-law-in-india', 'parliament'),
  ('how-to-spot-fake-news', 'media-literacy'),
  ('how-to-spot-fake-news', 'how-to'),
  ('why-elections-happen-in-phases', 'explainer'),
  ('why-elections-happen-in-phases', 'elections'),
  ('how-to-read-a-cricket-scorecard', 'cricket'),
  ('how-to-read-a-cricket-scorecard', 'explainer'),
  ('offside-rule-explained', 'football'),
  ('offside-rule-explained', 'explainer'),
  ('why-recovery-days-matter', 'fitness'),
  ('why-recovery-days-matter', 'training'),
  ('how-film-festivals-pick-films', 'film'),
  ('how-film-festivals-pick-films', 'festivals'),
  ('why-streaming-shows-drop-all-episodes', 'streaming'),
  ('why-streaming-shows-drop-all-episodes', 'tv'),
  ('guide-to-world-cinema', 'film'),
  ('guide-to-world-cinema', 'streaming'),
  ('repo-rate-and-your-emi', 'money'),
  ('repo-rate-and-your-emi', 'explainer'),
  ('sip-vs-lump-sum', 'money'),
  ('sip-vs-lump-sum', 'investing'),
  ('small-shops-selling-online', 'small-business'),
  ('small-shops-selling-online', 'how-to'),
  ('how-vaccines-are-tested', 'health'),
  ('how-vaccines-are-tested', 'explainer'),
  ('why-the-monsoon-arrives-when-it-does', 'climate'),
  ('why-the-monsoon-arrives-when-it-does', 'explainer'),
  ('what-is-a-black-hole', 'space'),
  ('what-is-a-black-hole', 'explainer'),
  ('morning-routine-that-sticks', 'habits'),
  ('morning-routine-that-sticks', 'wellness'),
  ('meal-prep-for-busy-weeks', 'food'),
  ('meal-prep-for-busy-weeks', 'how-to'),
  ('plan-a-budget-weekend-trip', 'travel'),
  ('plan-a-budget-weekend-trip', 'how-to'),
  ('why-indie-games-become-hits', 'indie'),
  ('why-indie-games-become-hits', 'culture'),
  ('how-game-age-ratings-work', 'parents'),
  ('how-game-age-ratings-work', 'explainer'),
  ('cloud-gaming-explained', 'cloud'),
  ('cloud-gaming-explained', 'explainer')
) as v(post, tag)
join public.posts p on p.slug = v.post
join public.tags t on t.slug = v.tag;
