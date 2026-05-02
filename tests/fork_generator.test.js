/**
 * fork_generator.test.js — 分叉点生成器测试
 */
import { describe, it, expect } from 'vitest';
import { generateForkChoices, generateOpportunityEvents, getDominantFactor } from '../lib/fork_generator.js';

describe('generateForkChoices', () => {
  const baseProfile = {
    name: '测试', gender: '男', birth_year: 1998, birth_place: '北京',
    academic_aptitude: 5, social_aptitude: 5, artistic_aptitude: 5,
    resilience: 5, risk_tolerance: 5,
    family_ses: '中', parenting_style: '民主型'
  };

  it('应该为每条轨迹生成分叉选择', () => {
    for (let i = 0; i < 10; i++) {
      const choices = generateForkChoices(i, baseProfile);
      expect(choices.length).toBe(6);
      choices.forEach(c => {
        expect(c).toHaveProperty('age');
        expect(c).toHaveProperty('scenario');
        expect(c).toHaveProperty('chosen');
        expect(c.options).toContain(c.chosen);
      });
    }
  });

  it('不同轨迹应该有不同的选择组合', () => {
    const c0 = generateForkChoices(0, baseProfile);
    const c5 = generateForkChoices(5, baseProfile);
    let diffCount = 0;
    for (let i = 0; i < c0.length; i++) {
      if (c0[i].chosen !== c5[i].chosen) diffCount++;
    }
    expect(diffCount).toBeGreaterThan(2);
  });
});

describe('generateOpportunityEvents', () => {
  it('应该返回包含正负中性事件的对象', () => {
    const events = generateOpportunityEvents(0);
    expect(events).toHaveProperty('positive');
    expect(events).toHaveProperty('negative');
    expect(events).toHaveProperty('neutral');
  });
});
