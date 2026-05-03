/**
 * 智谱 GLM LLM 客户端
 */
import 'dotenv/config';

const API_KEY = process.env.ZHIPU_API_KEY;
const BASE_URL = process.env.ZHIPU_BASE_URL || 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
const MODEL = process.env.ZHIPU_MODEL || 'glm-5-turbo';

const MAX_RETRIES = 2;
const RETRY_DELAYS = [2000, 5000];
const RETRY_STATUS_CODES = [429, 502, 503, 504];

/**
 * 调用智谱GLM API（带自动重试）
 * @param {Array} messages 消息数组 [{role, content}]
 * @param {object} options 可选参数
 * @returns {Promise<string>} 助手回复文本
 */
async function chat(messages, options = {}) {
  const {
    temperature = 0.85,
    max_tokens = 16384,
    top_p = 0.9
  } = options;

  let lastError;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      if (attempt > 0) {
        const delay = RETRY_DELAYS[attempt - 1];
        console.log(`[重试] 第${attempt}次重试，等待 ${delay}ms...`);
        await new Promise(r => setTimeout(r, delay));
      }

      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
          model: MODEL,
          messages,
          temperature,
          max_tokens,
          top_p
        })
      });

      if (!response.ok) {
        const errorText = await response.text();

        // 可重试的状态码：自动重试
        if (RETRY_STATUS_CODES.includes(response.status) && attempt < MAX_RETRIES) {
          console.warn(`[重试] HTTP ${response.status}，准备第${attempt + 1}次重试`);
          lastError = new Error(`GLM API error ${response.status}: ${errorText}`);
          continue;
        }

        throw new Error(`GLM API error ${response.status}: ${errorText}`);
      }

      const data = await response.json();

      if (data.error) {
        const errMsg = data.error.message || JSON.stringify(data.error);
        // 上游返回的限流类错误也重试
        if ((errMsg.includes('rate') || errMsg.includes('limit') || errMsg.includes('busy')) && attempt < MAX_RETRIES) {
          console.warn(`[重试] 上游错误(${errMsg.slice(0,80)})，准备第${attempt + 1}次重试`);
          lastError = new Error(`GLM API error: ${errMsg}`);
          continue;
        }
        throw new Error(`GLM API error: ${errMsg}`);
      }

      // coding端点：大部分token用于推理，content可能为空
      // 优先取 content，为空则取 reasoning_content
      const msg = data.choices?.[0]?.message;
      const raw = (msg?.content || '').trim() || (msg?.reasoning_content || '').trim();

      if (!raw) {
        // 空响应也尝试重试（可能是临时问题）
        if (attempt < MAX_RETRIES) {
          console.warn(`[重试] 空响应(finish_reason=${data.choices?.[0]?.finish_reason})，准备第${attempt + 1}次重试`);
          lastError = new Error(`GLM API 返回空响应. finish_reason=${data.choices?.[0]?.finish_reason}`);
          continue;
        }
        throw new Error(`GLM API 返回空响应. finish_reason=${data.choices?.[0]?.finish_reason}`);
      }

      if (attempt > 0) {
        console.log(`[重试] 第${attempt}次重试成功`);
      }
      return raw;

    } catch (err) {
      // 网络层错误（DNS、连接拒绝、超时等）也重试
      if (attempt < MAX_RETRIES && (
        err.code === 'ECONNRESET' ||
        err.code === 'ECONNREFUSED' ||
        err.code === 'ETIMEDOUT' ||
        err.code === 'ENOTFOUND' ||
        err.cause?.code === 'ECONNRESET' ||
        err.name === 'TypeError' // fetch 在网络错误时抛 TypeError
      )) {
        console.warn(`[重试] 网络错误(${err.code || err.name})，准备第${attempt + 1}次重试`);
        lastError = err;
        continue;
      }
      // 非可重试错误或已耗尽重试次数，直接抛出
      if (!(err.message?.includes('GLM API'))) throw err;
      lastError = err;
    }
  }

  throw lastError;
}

/**
 * 从LLM响应中提取JSON（处理可能的markdown代码块包裹、截断）
 */
function extractJSON(text) {
  if (!text || typeof text !== 'string') {
    throw new Error(`无法从LLM响应中提取有效JSON: 输入为空或非字符串`);
  }

  // 尝试直接解析
  try { return JSON.parse(text); } catch {}

  // 尝试提取 ```json ... ``` 中的内容
  const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonMatch) {
    try { return JSON.parse(jsonMatch[1].trim()); } catch {}
  }

  // 尝试找到最外层的 {...}
  const braceMatch = text.match(/\{[\s\S]*/);
  if (braceMatch) {
    let candidate = braceMatch[0];
    // 尝试修复截断的JSON：补全未闭合的括号
    try { return JSON.parse(candidate); } catch {}
    // 尝试补全括号
    const repaired = repairTruncatedJSON(candidate);
    try { return JSON.parse(repaired); } catch {}
  }

  throw new Error(`无法从LLM响应中提取有效JSON (长度:${text.length}, 前200字符: ${text.slice(0,200)})`);
}

/**
 * 尝试修复截断的JSON（补全未闭合的括号和引号）
 */
function repairTruncatedJSON(str) {
  let s = str.trimEnd();
  // 统计未闭合的括号
  let stack = [];
  let inString = false;
  let escape = false;
  
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (escape) { escape = false; continue; }
    if (c === '\\') { escape = true; continue; }
    if (c === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (c === '{' || c === '[') stack.push(c);
    else if (c === '}') { if (stack[stack.length-1] === '{') stack.pop(); }
    else if (c === ']') { if (stack[stack.length-1] === '[') stack.pop(); }
  }
  
  // 如果在字符串中，关闭引号
  if (inString) s += '"';
  // 补全未闭合的括号（反序）
  while (stack.length) {
    const open = stack.pop();
    s += (open === '{' ? '}' : ']');
    // 如果是对象，可能还需要补值
    if (open === '{') {
      // 检查最后一个字符是否需要补值
      const lastChar = s.trimEnd().slice(-1);
      if (lastChar !== '}' && lastChar !== ']' && lastChar !== '"' && lastChar !== ':') {
        // 简单截断修复：可能需要补一个默认值
      }
    }
  }
  
  return s;
}

/**
 * 降级方案：两阶段生成（单次调用失败或截断时使用）
 */
async function generateTrajectoryFallback(profile, forkChoices, events, trajectoryIndex) {
  const skeletonPrompt = `你是传记作家。为第${trajectoryIndex + 1}条平行人生输出JSON（不要markdown代码块）：
{
  "label":"一句话标签",
  "dominant_factor":"主导因素",
  "scores":{"income":{"value":7,"reason":""},"achievement":{"value":7,"reason":""},"happiness":{"value":7,"reason":""},"health":{"value":7,"reason":""},"relationships":{"value":7,"reason":""},"self_actualization":{"value":7,"reason":""},"life_satisfaction":{"value":7,"reason":""}},
  "key_characters":[{"name":"","role":"","description":""}],
  "reflection":"100字反思"
}
人物画像:${JSON.stringify(profile)}
分叉选择:${JSON.stringify(forkChoices)}
机遇事件:正[${(events.positive||[]).join(',')}] 负[${(events.negative||[]).join(',')}] 中[${(events.neutral||[]).join(',')}]
要求：scores总分40-70，分布合理有起伏，每条轨迹性格鲜明不同。`;

  const rawSkeleton = await chat(
    [{ role: 'user', content: skeletonPrompt }],
    { temperature: 0.9, max_tokens: 4096 }
  );
  const skeleton = extractJSON(rawSkeleton);

  const ageRanges = [
    { key: '0-18', hint: '成长环境与性格形成，150字' },
    { key: '18-25', hint: '教育与第一次重大选择，250字' },
    { key: '25-35', hint: '事业建立期关键转折，300字' },
    { key: '35-50', hint: '成熟期收获与代价，250字' },
    { key: '50+', hint: '晚年回望与总结，200字' }
  ];

  const tlPromises = ageRanges.map(async (range) => {
    const tlPrompt = `继续写"${skeleton.label}"的${range.key}岁段叙事。
人物画像:${JSON.stringify(profile)} | 分叉:${JSON.stringify(forkChoices)} | 主导因素:${skeleton.dominant_factor}
输出纯JSON（不要markdown）：{"text":"${range.hint}的详细叙述，具体场景细节","events":["事件1","事件2"]}
注意：与前文连贯，有具体场景和细节，写出代价和阴影。`;

    const rawTL = await chat([{ role: 'user', content: tlPrompt }],
      { temperature: 0.85, max_tokens: 4096 });

    try {
      return [range.key, extractJSON(rawTL)];
    } catch {
      const textMatch = rawTL.match(/"text"\s*:\s*"([\s\S]*?)"/);
      return [range.key, {
        text: textMatch ? textMatch[1].replace(/\\"/g, '"').slice(0, 300) : rawTL.slice(0, 300),
        events: []
      }];
    }
  });

  const timelineResults = await Promise.all(tlPromises);
  return {
    label: skeleton.label,
    dominant_factor: skeleton.dominant_factor,
    timeline: Object.fromEntries(timelineResults),
    key_characters: skeleton.key_characters || [],
    reflection: skeleton.reflection || '',
    scores: skeleton.scores || {}
  };
}

/**
 * 生成单条轨迹（单次调用，截断时自动降级为两阶段）
 */
async function generateTrajectory(profile, forkChoices, events, trajectoryIndex) {
  const fullPrompt = `你是传记作家。为第${trajectoryIndex + 1}条平行人生输出完整JSON（不要markdown代码块）：
{
  "label":"一句话标签（体现这条人生的独特气质）",
  "dominant_factor":"主导因素",
  "scores":{"income":{"value":7,"reason":"简短原因"},"achievement":{"value":7,"reason":""},"happiness":{"value":7,"reason":""},"health":{"value":7,"reason":""},"relationships":{"value":7,"reason":""},"self_actualization":{"value":7,"reason":""},"life_satisfaction":{"value":7,"reason":""}},
  "key_characters":[{"name":"","role":"如导师/伴侣/对手","description":""}],
  "reflection":"100字左右的人生反思",
  "timeline":{
    "0-18":{"text":"成长环境与性格形成，150-200字详细叙述，要有具体场景和细节","events":["1-2个关键事件"]},
    "18-25":{"text":"教育与第一次重大选择，250字左右","events":["事件"]},
    "25-35":{"text":"事业建立期关键转折，300字左右","events":["事件"]},
    "35-50":{"text":"成熟期收获与代价，250字左右","events":["事件"]},
    "50+":{"text":"晚年回望与总结，200字左右","events":["事件"]}
  }
}
人物画像:${JSON.stringify(profile)}
分叉选择:${JSON.stringify(forkChoices)}
机遇事件:正[${(events.positive||[]).join(',')}] 负[${(events.negative||[]).join(',')}] 中[${(events.neutral||[]).join(',')}]
要求：
1. scores总分40-70，各维度分布合理有起伏，不要全高分或全低分
2. timeline每段都要有具体场景、对话或感官细节，写出代价和阴影面
3. 叙事要连贯统一，性格标签贯穿始终
4. 每条轨迹要有鲜明的差异化人格`;

  const raw = await chat(
    [{ role: 'user', content: fullPrompt }],
    { temperature: 0.9, max_tokens: 16384 }
  );

  let result;
  try {
    result = extractJSON(raw);
  } catch {
    console.warn(`[轨迹${trajectoryIndex}] 单次调用解析失败，降级为两阶段生成`);
    return generateTrajectoryFallback(profile, forkChoices, events, trajectoryIndex);
  }

  // 检查是否缺少关键字段（可能是截断）
  const timeline = result.timeline || {};
  const requiredKeys = ['0-18', '18-25', '25-35', '35-50', '50+'];
  const missingKeys = requiredKeys.filter(k => !timeline[k] || !timeline[k].text);
  if (missingKeys.length >= 3) {
    console.warn(`[轨迹${trajectoryIndex}] 单次调用可能截断（缺${missingKeys.length}个时间段），降级为两阶段`);
    return generateTrajectoryFallback(profile, forkChoices, events, trajectoryIndex);
  }

  // 补全缺失的时间段
  for (const key of missingKeys) {
    timeline[key] = { text: '(该段落生成缺失)', events: [] };
  }

  return {
    label: result.label || '未命名轨迹',
    dominant_factor: result.dominant_factor || '未知',
    timeline,
    key_characters: result.key_characters || [],
    reflection: result.reflection || '',
    scores: result.scores || {}
  };
}

export { chat, extractJSON, generateTrajectory };
