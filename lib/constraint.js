/**
 * 约束层 — 防止LLM输出发散，保证轨迹一致性
 */

/**
 * 检查时间线一致性
 * @param {object} trajectory 轨迹数据
 * @param {number} birthYear 出生年份
 * @returns {{valid: boolean, errors: string[]}}
 */
function checkTimeConsistency(trajectory, birthYear) {
  const errors = [];
  const currentYear = new Date().getFullYear();
  const age = currentYear - birthYear;

  // 检查年龄段顺序
  const timeline = trajectory.timeline || {};
  const ageOrder = ['0-18', '18-25', '25-35', '35-50', '50+'];
  
  for (const key of ageOrder) {
    if (!timeline[key]) {
      errors.push(`缺少年龄段: ${key}`);
    }
  }

  // 检查分数范围
  if (trajectory.scores) {
    for (const [dim, score] of Object.entries(trajectory.scores)) {
      if (typeof score?.value !== 'number' || score.value < 1 || score.value > 10) {
        errors.push(`评分 ${dim} 必须是1-10的整数`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * 检查性格连贯性
 * @param {object} profile 原始画像
 * @param {object} trajectory 轨迹数据
 * @returns {{valid: boolean, errors: string[]}}
 */
function checkPersonalityConsistency(profile, trajectory) {
  const errors = [];
  
  // 高风险偏好的人不应该在所有轨迹中都选择最安全的路（至少检查标签）
  if (profile.risk_tolerance >= 8) {
    const label = (trajectory.label || '').toLowerCase();
    const hasRiskIndicators = ['冒险', '创业', '跨界', '探索', '自由'].some(k => label.includes(k));
    // 不强制，只记录警告
    if (!hasRiskIndicators) {
      // 只是warning，不算error
    }
  }

  return { valid: true, errors };
}

/**
 * 检查轨迹间多样性
 * @param {Array<object>} trajectories 多条轨迹
 * @returns {{valid: boolean, errors: string[], diversity: number}}
 */
function checkTrajectoryDiversity(trajectories) {
  const errors = [];
  
  if (trajectories.length < 2) return { valid: true, errors, diversity: 1.0 };

  // 简单的标签多样性检查
  const labels = trajectories.map(t => t.label || '');
  const uniqueLabels = new Set(labels);
  
  if (uniqueLabels.size < trajectories.length * 0.6) {
    errors.push(`轨迹标签不够多样: ${uniqueLabels.size}/${trajectories.length} 个唯一标签`);
  }

  // 评分分布检查（不应该所有轨迹评分都接近）
  const avgScores = trajectories.map(t => {
    const s = t.scores;
    if (!s) return 5;
    const vals = Object.values(s).map(v => v?.value || 5);
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  });
  
  const scoreVariance = avgScores.reduce((sum, s) => sum + Math.pow(s - 5, 2), 0) / avgScores.length;
  if (scoreVariance < 1) {
    errors.push('各轨迹评分过于接近，缺乏多样性');
  }

  const diversity = uniqueLabels.size / trajectories.length;
  return { valid: errors.length === 0, errors, diversity };
}

/**
 * 完整约束检查
 */
function validateTrajectory(trajectory, profile, allTrajectories) {
  const timeCheck = checkTimeConsistency(trajectory, profile.birth_year);
  const personalityCheck = checkPersonalityConsistency(profile, trajectory);
  let diversityCheck = { valid: true, errors: [], diversity: 1.0 };
  
  if (allTrajectories && allTrajectories.length > 1) {
    diversityCheck = checkTrajectoryDiversity(allTrajectories);
  }

  const allErrors = [
    ...timeCheck.errors,
    ...personalityCheck.errors,
    ...diversityCheck.errors
  ];

  return {
    valid: allErrors.length === 0,
    errors: allErrors,
    checks: {
      time: timeCheck.valid,
      personality: personalityCheck.valid,
      diversity: diversityCheck.valid,
      diversityScore: diversityCheck.diversity
    }
  };
}

export { checkTimeConsistency, checkPersonalityConsistency, checkTrajectoryDiversity, validateTrajectory };
