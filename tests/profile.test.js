/**
 * profile.test.js — 画像 Schema 校验测试
 */
import { describe, it, expect } from 'vitest';
import { validateProfile, getPreset, PERSONALITY_TAGS, INTEREST_OPTIONS } from '../lib/profile.js';

describe('validateProfile', () => {
  it('应该接受完整的有效画像', () => {
    const valid = {
      name: '测试', gender: '男', birth_year: 1998, birth_place: '北京',
      academic_aptitude: 7, social_aptitude: 5, artistic_aptitude: 6,
      resilience: 8, risk_tolerance: 4,
      family_ses: '中', parenting_style: '民主型',
      personality_tags: ['内向', '理性'],
      interests: ['科学与技术'],
      dream_career: '科学家',
      key_experiences: '高考',
      fears_and_desires: '怕失败'
    };
    const result = validateProfile(valid);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('应该拒绝空名字', () => {
    const result = validateProfile({ name: '', gender: '男', birth_year: 1998, birth_place: '北京' });
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('名字'))).toBe(true);
  });

  it('应该拒绝无效性别', () => {
    const result = validateProfile({ name: 'A', gender: '未知', birth_year: 1998, birth_place: 'B' });
    expect(result.valid).toBe(false);
  });

  it('应该拒绝超出范围的出生年份', () => {
    const result = validateProfile({ name: 'A', gender: '男', birth_year: 2030, birth_place: 'B' });
    expect(result.valid).toBe(false);
  });

  it('应该拒绝超出范围的天赋值', () => {
    const result = validateProfile({
      name: 'A', gender: '男', birth_year: 1998, birth_place: 'B',
      academic_aptitude: 11
    });
    expect(result.valid).toBe(false);
  });

  it('应该将天赋值取整', () => {
    const result = validateProfile({
      name: 'A', gender: '男', birth_year: 1998, birth_place: 'B',
      academic_aptitude: 7.6, social_aptitude: 5.3,
      resilience: 8, risk_tolerance: 4, artistic_aptitude: 6,
      family_ses: '中', parenting_style: '民主型'
    });
    expect(result.data.academic_aptitude).toBe(8);
    expect(result.data.social_aptitude).toBe(5);
  });

  it('应该过滤空字符串标签', () => {
    const result = validateProfile({
      name: 'A', gender: '男', birth_year: 1998, birth_place: 'B',
      academic_aptitude: 5, social_aptitude: 5, artistic_aptitude: 5,
      resilience: 5, risk_tolerance: 5,
      family_ses: '中', parenting_style: '民主型',
      personality_tags: ['内向', '', '理性', null]
    });
    expect(result.data.personality_tags).toEqual(['内向', '理性']);
  });
});

describe('getPreset', () => {
  it('应该返回3个预设画像', () => {
    expect(getPreset('小镇青年')).not.toBeNull();
    expect(getPreset('一线城市中产子女')).not.toBeNull();
    expect(getPreset('跨界探索者')).not.toBeNull();
  });

  it('小镇青年预设应该有特定属性', () => {
    const p = getPreset('小镇青年');
    expect(p.name).toBe('小明');
    expect(p.birth_place).toContain('襄阳');
    expect(p.resilience).toBeGreaterThanOrEqual(7);
    expect(p.personality_tags).toContain('内向');
  });

  it('不存在的预设返回null', () => {
    expect(getPreset('不存在的预设')).toBeNull();
  });

  it('所有预设都应该通过校验', () => {
    for (const name of ['小镇青年', '一线城市中产子女', '跨界探索者']) {
      const preset = getPreset(name);
      const result = validateProfile(preset);
      expect(result.valid).toBe(true);
    }
  });
});
