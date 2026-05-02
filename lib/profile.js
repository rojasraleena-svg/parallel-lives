/**
 * 画像 Schema 定义与校验
 */

const VALID_GENDERS = ['男', '女', '其他'];
const VALID_SES = ['低', '中低', '中', '中高', '高'];
const VALID_PARENTING = ['权威型', '民主型', '放任型', '专制型'];

const PERSONALITY_TAGS = [
  '内向', '外向', '理性', '感性', '理想主义', '实用主义',
  '执着', '随和', '竞争心强', '谨慎', '乐观', '悲观',
  '独立', '依赖', '有创造力', '守规矩', '冒险', '稳重'
];

const INTEREST_OPTIONS = [
  '科学与技术', '艺术与创作', '商业与金融', '社会服务',
  '教育与学术', '体育与运动', '媒体与传播', '法律与政治',
  '医学与健康', '工程与制造', '自然与环境', '哲学与思考'
];

/**
 * 校验画像数据
 * @param {object} profile 
 * @returns {{ valid: boolean, errors: string[], data: object }}
 */
function validateProfile(profile) {
  const errors = [];
  const data = {};

  // 基础信息
  if (!profile.name || typeof profile.name !== 'string' || profile.name.trim().length === 0) {
    errors.push('名字不能为空');
  } else {
    data.name = profile.name.trim();
  }

  if (!profile.gender || !VALID_GENDERS.includes(profile.gender)) {
    errors.push(`性别必须是: ${VALID_GENDERS.join('/')}`);
  } else {
    data.gender = profile.gender;
  }

  if (!profile.birth_year || profile.birth_year < 1950 || profile.birth_year > 2020) {
    errors.push('出生年份必须在1950-2020之间');
  } else {
    data.birth_year = profile.birth_year;
  }

  if (!profile.birth_place || typeof profile.birth_place !== 'string') {
    errors.push('出生地不能为空');
  } else {
    data.birth_place = profile.birth_place.trim();
  }

  // 天赋 (1-10)
  const talentFields = ['academic_aptitude', 'social_aptitude', 'artistic_aptitude', 'resilience', 'risk_tolerance'];
  for (const field of talentFields) {
    const val = profile[field];
    if (typeof val !== 'number' || val < 1 || val > 10) {
      errors.push(`${field} 必须是1-10的整数`);
    } else {
      data[field] = Math.round(val);
    }
  }

  // 家庭环境
  if (!profile.family_ses || !VALID_SES.includes(profile.family_ses)) {
    errors.push(`家庭社会经济地位必须是: ${VALID_SES.join('/')}`);
  } else {
    data.family_ses = profile.family_ses;
  }

  if (!profile.parenting_style || !VALID_PARENTING.includes(profile.parenting_style)) {
    errors.push(`教养方式必须是: ${VALID_PARENTING.join('/')}`);
  } else {
    data.parenting_style = profile.parenting_style;
  }

  // 性格标签
  const tags = Array.isArray(profile.personality_tags) ? profile.personality_tags : [];
  data.personality_tags = tags.filter(t => typeof t === 'string' && t.trim());

  // 兴趣
  const interests = Array.isArray(profile.interests) ? profile.interests : [];
  data.interests = interests.filter(t => typeof t === 'string' && t.trim());

  // 自由文本字段
  data.dream_career = (profile.dream_career || '').trim();
  data.key_experiences = (profile.key_experiences || '').trim();
  data.fears_and_desires = (profile.fears_and_desires || '').trim();

  return {
    valid: errors.length === 0,
    errors,
    data
  };
}

/**
 * 获取预设画像
 */
function getPreset(name) {
  const presets = {
    '小镇青年': {
      name: '小明',
      gender: '男',
      birth_year: 1998,
      birth_place: '湖北襄阳',
      academic_aptitude: 7,
      social_aptitude: 5,
      artistic_aptitude: 4,
      resilience: 8,
      risk_tolerance: 4,
      family_ses: '中',
      parenting_style: '权威型',
      personality_tags: ['内向', '执着', '理性', '独立'],
      interests: ['科学与技术', '哲学与思考'],
      dream_career: '做有意义的研究工作',
      key_experiences: '高中成绩年级前10%，高考发挥失常去了本地一本，大二接触编程后沉迷',
      fears_and_desires: '害怕平庸一生碌碌无为；渴望做出真正有价值的发现'
    },
    '一线城市中产子女': {
      name: '林萱',
      gender: '女',
      birth_year: 2000,
      birth_place: '上海',
      academic_aptitude: 8,
      social_aptitude: 7,
      artistic_aptitude: 6,
      resilience: 5,
      risk_tolerance: 5,
      family_ses: '中高',
      parenting_style: '民主型',
      personality_tags: ['外向', '理想主义', '有创造力', '竞争心强'],
      interests: ['艺术与创作', '社会服务', '教育与学术'],
      dream_career: '教育心理学家或艺术家',
      key_experiences: '从小被安排各种兴趣班，钢琴十级但不喜欢弹琴，大学选了心理学但父母希望读商科',
      fears_and_desires: '害怕让父母失望也害怕让自己失望；渴望找到真正属于自己的路而不是别人期待的路'
    },
    '跨界探索者': {
      name: '阿飞',
      gender: '男',
      birth_year: 1996,
      birth_place: '广东深圳',
      academic_aptitude: 6,
      social_aptitude: 8,
      artistic_aptitude: 7,
      resilience: 7,
      risk_tolerance: 9,
      family_ses: '中低',
      parenting_style: '放任型',
      personality_tags: ['冒险', '独立', '有创造力', '乐观', '不守规矩'],
      interests: ['科学与技术', '艺术与创作', '商业与金融', '媒体与传播'],
      dream_career: '不知道，想尝试所有有趣的事',
      key_experiences: '大学退学做过外卖、直播、摆摊、写代码，每份工作都不超过一年但认识了很多有意思的人',
      fears_and_desires: '害怕被困在格子间里过一模一样的每一天；渴望自由地探索世界的每一个角落'
    }
  };
  return presets[name] || null;
}

export { validateProfile, getPreset, VALID_GENDERS, VALID_SES, VALID_PARENTING, PERSONALITY_TAGS, INTEREST_OPTIONS };
