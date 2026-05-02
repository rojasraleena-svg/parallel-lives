/**
 * constraint.test.js — 约束层测试
 */
import { describe, it, expect } from 'vitest';
import { checkTimeConsistency, checkTrajectoryDiversity, validateTrajectory } from '../lib/constraint.js';

describe('checkTimeConsistency', () => {
  it('应该通过完整的时间线', () => {
    const trajectory = {
      timeline: {
        '0-18': { text: '...' },
        '18-25': { text: '...' },
        '25-35': { text: '...' },
        '35-50': { text: '...' },
        '50+': { text: '...' }
      },
      scores: {
        income: { value: 7 },
        achievement: { value: 6 },
        happiness: { value: 8 }
      }
    };
    const result = checkTimeConsistency(trajectory, 1998);
    expect(result.valid).toBe(true);
  });

  it('应该检测缺失的年龄段', () => {
    const trajectory = {
      timeline: { '0-18': {}, '18-25': {} },
      scores: {}
    };
    const result = checkTimeConsistency(trajectory, 1998);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('应该检测超出范围的分数', () => {
    const trajectory = {
      timeline: { '0-18': {}, '18-25': {}, '25-35': {}, '35-50': {}, '50+': {} },
      scores: { income: { value: 15 } }
    };
    const result = checkTimeConsistency(trajectory, 1998);
    expect(result.valid).toBe(false);
  });
});

describe('checkTrajectoryDiversity', () => {
  it('单条轨迹应返回100%多样性', () => {
    const result = checkTrajectoryDiversity([{ label: '轨迹1' }]);
    expect(result.valid).toBe(true);
    expect(result.diversity).toBe(1);
  });

  it('多条相同标签应检测为多样性不足', () => {
    const trajectories = [
      { label: '相同', scores: {} },
      { label: '相同', scores: {} },
      { label: '相同', scores: {} }
    ];
    const result = checkTrajectoryDiversity(trajectories);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});
