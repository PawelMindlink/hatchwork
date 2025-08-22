
export type UserProfile = {
  role?: string;
  seniority?: string;
  tools?: string[];
  minSalary?: number;
  currency?: string;
  regions?: string[];
  [key: string]: any;
};

export type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  salary: string;
  description: string;
  tags: string[];
  reasons?: string[];
  score?: number;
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
