
export type UserProfile = {
  role?: string;
  seniority?: string;
  tools?: string[];
  minSalary?: number;
  currency?: 'USD' | 'EUR' | 'GBP' | 'PLN';
  regions?: string[];
  [key: string]: any;
};

export type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  salary: { min: number, max?: number, currency: 'USD' | 'EUR' | 'GBP' | 'PLN' };
  hiringRegions: string[];
  description: string;
  tags: string[];
  reasons?: string[];
  score?: number;
  active: boolean;
  remote: boolean;
  employmentType: 'permanent';
  sourceUrl?: string;
};

export type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

export type Application = {
  id: string;
  userId: string;
  jobId: string;
  status: 'applied' | 'matched';
  appliedAt: any; // Firestore Timestamp
  jobDetails?: {
    title: string;
    company: string;
  };
  userEmail?: string;
};

// Types for Cloud Functions
export type ProfileIntakeInput = {
  message: string;
  history: ChatMessage[];
};

export type ProfileIntakeOutput = {
  reply: string;
  profilePartial?: Partial<UserProfile>;
  profileComplete: boolean;
};

export type ApplyToJobInput = {
  jobId: string;
};

export type MarkMatchedInput = {
  applicationId: string;
};

export type EventLogInput = {
    type: string;
    payload: Record<string, any>;
}
