/**
 * 分叉点生成器 — 基于画像生成关键人生分叉点
 */
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let FACTOR_LIBRARY;
try {
  FACTOR_LIBRARY = JSON.parse(
    readFileSync(join(__dirname, 'factor_library.json'), 'utf-8')
  );
} catch (e) {
  throw new Error(`无法加载因素库: ${e.message}`);
}

/**
 * 为指定轨迹生成分叉选择组合
 * 每条轨迹在关键分叉点上做不同的选择
 * @param {number} trajectoryIndex 0-9
 * @param {object} profile 用户画像
 * @returns {Array<{age: number, scenario: string, chosen: string, options: string[]}>
 */
function generateForkChoices(trajectoryIndex, profile) {
  const forks = FACTOR_LIBRARY.decision_forks;
  const choices = [];

  // 每条轨迹的"性格"：决定它在每个分叉点的倾向
  // 用 trajectoryIndex 作为种子，产生确定性的不同组合
  const riskBias = (profile.risk_tolerance + trajectoryIndex * 2 - 10) / 10; // -1 到 1
  const ambitionBias = (profile.academic_aptitude + (trajectoryIndex % 3) * 2 - 5) / 10;

  for (let i = 0; i < forks.length; i++) {
    const fork = forks[i];
    const options = [...fork.options];

    // 根据轨迹索引和画像属性，为每条轨迹选择不同的选项
    // 使用确定性算法确保同一输入总是产生相同输出
    let choiceIndex;
    
    if (i === 0) { // 18岁 升学 — 基于学术能力和轨迹变异
      choiceIndex = Math.abs(Math.floor(profile.academic_aptitude / 3 + trajectoryIndex * 1.5 - 3)) % options.length;
    } else if (i === 1) { // 22岁 职业 — 基于风险偏好和社交能力
      choiceIndex = Math.abs(Math.floor(riskBias * 3 + profile.social_aptitude / 4 + trajectoryIndex)) % options.length;
    } else if (i === 2) { // 25岁 城市 — 基于风险偏好
      choiceIndex = Math.abs(Math.floor(riskBias * 2.5 + trajectoryIndex * 2)) % options.length;
    } else if (i === 3) { // 28岁 感情 — 基于社交能力和韧性
      choiceIndex = Math.abs(Math.floor(profile.social_aptitude / 3 + trajectoryIndex * 1.7)) % options.length;
    } else if (i === 4) { // 30岁 转型 — 基于风险偏好和艺术创造力
      choiceIndex = Math.abs(Math.floor(riskBias * 2 + profile.artistic_aptitude / 4 + trajectoryIndex)) % options.length;
    } else { // 35岁 重心 — 综合因素
      choiceIndex = Math.abs(Math.floor(ambitionBias * 4 + profile.resilience / 3 + trajectoryIndex * 1.3)) % options.length;
    }

    // 确保choiceIndex在有效范围内
    choiceIndex = Math.max(0, Math.min(options.length - 1, choiceIndex));

    choices.push({
      age: fork.age,
      scenario: fork.scenario,
      context: fork.context,
      chosen: options[choiceIndex],
      options: options
    });
  }

  return choices;
}

/**
 * 为指定轨迹注入机遇事件
 * @param {number} trajectoryIndex 
 * @returns {{positive: string[], negative: string[], neutral: string[]}}
 */
function generateOpportunityEvents(trajectoryIndex) {
  const events = FACTOR_LIBRARY.random_events;
  
  // 每条轨迹注入 1-2个正面、0-1个负面、1个中性事件
  // 确定性选择基于轨迹索引
  const posCount = 1 + (trajectoryIndex % 2); // 1或2
  const negCount = trajectoryIndex === 5 ? 1 : (trajectoryIndex === 8 ? 1 : 0); // 特定轨迹有负面事件
  const neuCount = 1;

  const pick = (arr, seed, count) => {
    const result = [];
    for (let i = 0; i < count; i++) {
      const idx = (seed + i * 7) % arr.length;
      result.push(arr[idx]);
    }
    return result;
  };

  return {
    positive: pick(events.positive, trajectoryIndex * 3, posCount),
    negative: pick(events.negative, trajectoryIndex * 5 + 13, negCount),
    neutral: pick(events.neutral, trajectoryIndex * 11 + 7, neuCount)
  };
}

/**
 * 生成主导因素标签
 */
function getDominantFactor(trajectoryIndex, choices) {
  const factors = [
    '决策：选择了安稳道路',
    '决策：冒险一搏',
    '机遇：遇到贵人',
    '机遇：赶上时代风口',
    '环境：城市红利',
    '环境：家庭支持',
    '挑战：逆境成长',
    '机缘：意外转折',
    '决策：坚持初心',
    '决策：顺势而为'
  ];
  return factors[trajectoryIndex % factors.length];
}

export { generateForkChoices, generateOpportunityEvents, getDominantFactor, FACTOR_LIBRARY };
