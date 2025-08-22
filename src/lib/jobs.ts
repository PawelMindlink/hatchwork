import { type UserProfile } from '@/app/page';

export type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  salary: string;
  description: string;
  tags: string[];
  reason?: string;
  score?: number;
};

export const mockJobs: Job[] = [
  {
    id: '1',
    title: 'Senior Frontend Engineer',
    company: 'Innovate Inc.',
    location: 'Remote',
    salary: '$150,000 - $180,000',
    description: 'Join our team to build next-gen user interfaces.',
    tags: ['react', 'typescript', 'frontend', 'senior', 'engineer'],
  },
  {
    id: '2',
    title: 'Backend Developer (Python)',
    company: 'DataCorp',
    location: 'New York, NY',
    salary: '$130,000 - $160,000',
    description: 'Design and implement scalable backend services.',
    tags: ['python', 'django', 'backend', 'mid-level', 'developer'],
  },
  {
    id: '3',
    title: 'Full Stack Engineer',
    company: 'Solutions LLC',
    location: 'San Francisco, CA',
    salary: '$140,000 - $175,000',
    description: 'Work across the stack on our flagship product.',
    tags: ['react', 'nodejs', 'fullstack', 'senior', 'engineer'],
  },
  {
    id: '4',
    title: 'Junior React Developer',
    company: 'StartupX',
    location: 'Austin, TX',
    salary: '$80,000 - $100,000',
    description: 'An exciting opportunity for a developer early in their career.',
    tags: ['react', 'javascript', 'frontend', 'junior', 'developer'],
  },
  {
    id: '5',
    title: 'DevOps Engineer',
    company: 'CloudScale',
    location: 'Remote',
    salary: '$160,000 - $190,000',
    description: 'Manage and improve our cloud infrastructure.',
    tags: ['aws', 'kubernetes', 'devops', 'senior', 'engineer'],
  },
  {
    id: '6',
    title: 'Data Scientist',
    company: 'AI Forward',
    location: 'Boston, MA',
    salary: '$145,000 - $170,000',
    description: 'Analyze large datasets to extract meaningful insights.',
    tags: ['python', 'machine learning', 'data science', 'senior', 'scientist'],
  },
  {
    id: '7',
    title: 'UI/UX Designer',
    company: 'PixelPerfect',
    location: 'Remote',
    salary: '$110,000 - $130,000',
    description: 'Create beautiful and intuitive user experiences.',
    tags: ['figma', 'ui', 'ux', 'designer', 'mid-level'],
  },
  {
    id: '8',
    title: 'Node.js Backend Engineer',
    company: 'Speedy Services',
    location: 'Chicago, IL',
    salary: '$125,000 - $155,000',
    description: 'Build fast and reliable APIs with Node.js.',
    tags: ['nodejs', 'typescript', 'backend', 'mid-level', 'engineer'],
  },
];

export function getRecommendedJobs(profile: UserProfile): Job[] {
  if (!profile.skills && !profile.desiredRole) {
    return mockJobs.slice(0, 5).map(job => ({ ...job, reason: "Here's a popular job to get you started." }));
  }

  const recommendations = mockJobs.map(job => {
    let score = 0;
    let reasons: string[] = [];

    const profileSkills = (profile.skills || []).map(s => s.toLowerCase());
    const jobTags = job.tags.map(t => t.toLowerCase());

    const matchedSkills = jobTags.filter(tag => profileSkills.some(profileSkill => tag.includes(profileSkill) || profileSkill.includes(tag)));
    if (matchedSkills.length > 0) {
      score += matchedSkills.length * 20;
      const displaySkills = [...new Set(matchedSkills)];
      reasons.push(`Matches your skills in ${displaySkills.slice(0,2).join(', ')}.`);
    }

    if (profile.desiredRole) {
      const role = profile.desiredRole.toLowerCase().replace(/developer|engineer|scientist/g, '').trim();
      if (job.title.toLowerCase().includes(role) || jobTags.some(tag => role.includes(tag))) {
        score += 50;
        reasons.push(`Matches your desired role of ${profile.desiredRole}.`);
      }
    }

    const years = profile.yearsOfExperience;
    if (years !== undefined) {
      if ((years >= 5 && jobTags.includes('senior')) || (years >= 2 && years < 5 && jobTags.includes('mid-level')) || (years < 2 && jobTags.includes('junior'))) {
        score += 30;
        reasons.push(`Fits your ${years > 1 ? `${years} years` : `${years} year`} of experience.`);
      }
    }
    
    if (score === 0) {
      return { ...job, score: 0, reason: "A potential opportunity for you." };
    }

    return { ...job, score, reason: reasons.join(' ') };
  });

  return recommendations
    .filter(job => job.score > 0)
    .sort((a, b) => (b.score || 0) - (a.score || 0));
}
