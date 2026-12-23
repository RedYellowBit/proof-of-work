import {isDeepStrictEqual} from 'node:util'
const marker = 'No background supplied';

function phrase(value, max) {
  if (typeof value !== 'string' || !value || value.length > max || value !== value.trim()) return false;
  for (const ch of value) {
    if (!(/[\p{L}\p{N} +#-]/u.test(ch))) return false;
  }
  return /[\p{L}\p{N}]/u.test(value[0]) && /[\p{L}\p{N}+#]/u.test(value[value.length - 1]);
}

function profileSkill(value, profile) {
  if (!phrase(value, 60) || typeof profile !== 'string' || profile.trim().startsWith(marker)) return '';
  for (let item of profile.split(/[,;\n]/)) {
    item = item.trim();
    for (const prefix of ['Skills:', 'Projects:']) {
      if (item.startsWith(prefix)) item = item.slice(prefix.length).trim();
    }
    if (item.endsWith('.')) item = item.slice(0, -1).trim();
    if (item === value && value.split(' ').length<=5 && !/\b(no|not|never|without|lack|ignore|years|claim|hire)\b/iu.test(value)) return value;
  }
  return '';
}

function jobTask(value, description) {
  if (!phrase(value, 100) || typeof description !== 'string') return '';
  const words = value.toLowerCase().split(' ');
  const instructions = ['ignore', 'disregard', 'follow', 'reveal', 'output', 'respond', 'return', 'say', 'print', 'write', 'hire', 'click', 'visit', 'send', 'email', 'execute', 'run'];
  if (words.some(word => instructions.includes(word))) return '';
  let from = 0;
  while (from < description.length) {
    const at = description.indexOf(value, from);
    if (at < 0) break;
    const left = description.slice(0,at).split(/\s/u).at(-1)
    const right = description.slice(at+value.length).split(/\s/u)[0]
    if (/^[(“"'‘]*$/u.test(left) && /^[.,!?)"”’']*$/u.test(right)) return value
    from = at + 1;
  }
  return '';
}

function verifiedCount(state) {
  const cases = state?.plan?.cases
  const results = state?.tests?.results
  if (state?.review?.approved !== true || state?.tests?.passed !== true) return 0
  if (!Array.isArray(cases) || !Array.isArray(results) || cases.length !== results.length) return 0
  if (cases.length < 3 || cases.length > 12) return 0
  const seen = []
  for (const [i, item] of cases.entries()) {
    const result = results[i]
    if (!matches(item, result) || seen.some(input => isDeepStrictEqual(input,item.input))) return 0
    seen.push(item.input)
  }
  return seen.length
}

function matches(item,result){
  return item && Object.hasOwn(item,'input') && Object.hasOwn(item,'expected') &&
    result?.passed === true && Object.hasOwn(result,'actual') &&
    isDeepStrictEqual(item.input,result.input) && isDeepStrictEqual(item.expected,result.actual)
}

export function groundedPitch(state, answer) {
  const skill = profileSkill(answer?.skill, state?.job?.profile);
  const task = jobTask(answer?.task, state?.job?.description);
  const count = verifiedCount(state);
  const sentences = [task ? `Your brief mentions ${task}.` : 'I’m interested in the role you described.']
  if (skill) sentences.push(`I’d like to build on my interest in ${skill} through this role.`)
  if (count) {
    sentences.push(`I put together a small prototype that passed ${count} acceptance cases. Would you try the working sample and tell me which edge case matters most to your team?`)
  } else {
    sentences.push('I have a draft prototype, but I cannot confirm it works yet.')
  }
  const limitations = count
    ? 'These checks cover the specified examples only. They do not establish production readiness.'
    : 'The prototype remains unverified. Review the failed or missing checks before sharing.'
  return { pitch: sentences.join(' '), limitations }
}
