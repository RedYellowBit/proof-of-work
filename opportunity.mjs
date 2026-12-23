const KINDS = new Set(['dashboard', 'analysis', 'automation', 'utility']);
const LIMIT = 40;
const text = (value, max) => typeof value === 'string' && value.trim() && value.length <= max ? value.trim() : '';
function contains(text,term){
  const value=text.toLowerCase(), token=term.toLowerCase()
  const word=ch=>!!ch&&/[\p{L}\p{N}_]/u.test(ch)
  let start=value.indexOf(token)
  while(start!==-1){
    if(!word(value[start-1])&&!word(value[start+token.length]))return true
    start=value.indexOf(token,start+1)
  }
  return false
}
export function profileItems(profile) {
  if (typeof profile !== 'string') return [];
  const result = [];
  let section = false;
  for (const line of profile.slice(0, 12000).split(/\r?\n/)) {
    const heading = line.match(/^\s*(?:#{1,6}\s*)?(skills|projects)\s*:\s*(\S.*|)$/i);
    const bareHeading = line.match(/^\s*(?:#{1,6}\s*)?(skills|projects)\s*$/i);
    if (heading || bareHeading) section = true;
    else if (/^\s*#{1,6}\s+|^\s*[A-Za-z][\w ]{0,40}:\s*/.test(line)) section = false;
    const explicit = section || /[,;]/.test(line) || !line.trim().includes(' ')
    const content = heading?.[2] ?? (explicit && !bareHeading ? line : '');
    for (const raw of content.split(/[,;]/)) {
      const item = raw.replace(/^\s*[-*•]\s*/, '').trim().replace(/\.$/,'');
      if (/\b(no|not|without|experience|years|never|ignore|claim|hire|lack)\b/i.test(item) || !item || item.length > 60 || /https?:|www\.|@|\b(?:certified|certification|certificate|degree|university|marker)\b/i.test(item)) continue;
      if (!/^[\p{L}\p{N}][\p{L}\p{N} .+#/_&-]*$/u.test(item) || item.split(/\s+/).length > 5) continue;
      if (!result.some(existing => existing.toLowerCase() === item.toLowerCase())) result.push(item);
      if (result.length === LIMIT) return result;
    }
  }
  return result;
}

function description(job) {
  return typeof job?.description === 'string' ? job.description.slice(0, 12000) : '';
}

function listed(items) {
  if (!Array.isArray(items)) return [];
  return [...new Set(items.map(item => text(item, 60)).filter(Boolean))].slice(0, LIMIT);
}

export function priority(job) {
  const desc = description(job);
  if (!desc.trim()) return 0;
  const matches = profileItems(job?.profile).filter(item => contains(desc, item)).length;
  const constraints = /\b(?:must|required|responsibilit(?:y|ies)|build|develop|analy[sz]e|automate|deliver)\b/i.test(desc);
  return Math.min(100, matches * 20 + (matches && constraints ? 10 : 0));
}

export function assess(job, items, source, scout) {
  const desc = description(job);
  const profile = listed(items);
  const skills = Array.isArray(scout?.skills)
    ? [...new Set(scout.skills.map(skill => text(skill, 60)).filter(skill => skill && contains(desc, skill)))].slice(0, LIMIT)
    : [];
  const matched = skills.filter(skill => profile.some(item => item.toLowerCase() === skill.toLowerCase()));
  const gaps = skills.filter(skill => !matched.includes(skill));
  const requirements = Array.isArray(scout?.requirements)
    ? [...new Set(scout.requirements.filter(value => typeof value === 'string' && value.trim() && value.length <= 240 && desc.includes(value)))].slice(0, LIMIT)
    : [];
  const ideas = [];
  const titles = new Set();
  for (const idea of Array.isArray(scout?.ideas) ? scout.ideas.slice(0, LIMIT) : []) {
    const title = text(idea?.title, 100);
    const benefit = text(idea?.benefit, 240);
    const requirement = idea?.requirement;
    if (!title || !benefit || !KINDS.has(idea?.kind) || !requirements.includes(requirement) || titles.has(title.toLowerCase())) continue;
    const references = Array.isArray(idea.skills) ? [...new Set(idea.skills)] : idea.skills ?? [];
    if (!Array.isArray(references) || references.length > LIMIT || references.some(skill => typeof skill !== 'string' || !skills.includes(skill))) continue;
    titles.add(title.toLowerCase());
    const supported = [...new Set(references)].filter(skill => matched.includes(skill)).length;
    const scores = {
      relevance: 60 + Math.min(40, references.length * 10),
      feasibility: references.length ? Math.round(40 + 60 * supported / references.length) : 50,
      usefulness: /\b(?:track|measure|prioriti[sz]e|reduce|identify|compare|monitor|report|save|improve)\b/i.test(benefit) ? 80 : 60,
      differentiation: Math.min(100, 40 + new Set(title.toLowerCase().split(' ').filter(w=>w.length>3 && contains(requirement,w))).size * 20)
    };
    const score = Math.round(Object.values(scores).reduce ( (sum, value) => sum + value, 0) / 4);
    ideas.push({ title, kind: idea.kind, requirement, benefit, scores, score });
  }
  ideas.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'en'));
  const quotes = scout?.quotes;
  const verified = source?.status === 'Retrieved' && typeof source.excerpt === 'string' && Array.isArray(quotes) && quotes.length > 0 && quotes.length <= 6 && quotes.every(quote => typeof quote === 'string' && quote.trim() && quote.length <= 400 && source.excerpt.includes(quote));
  const confidence = (desc.trim() ? 25 : 0) + (requirements.length ? 25 : 0) + (skills.length ? 25 : 0) + (verified ? 25 : 0);
  return {
    matched, gaps, requirements, ideas, selected: ideas[0] ?? null,
    complexity: ideas[0] && (requirements.length > 3 || skills.length > 5 || ideas[0].kind==='dashboard' || /\bdashboard\b/i.test(desc)) ? 'extended' : 'focused',
    confidence,
    reason: 'Scores average requirement relevance, listed-skill feasibility, practical benefit and role-specific title terms. Each evidence source adds 25 points (brief, exact requirement, named skill, page quote).'
  };
}
