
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
  active: boolean;
  postedAt: any; // Firestore Timestamp
  reasons?: string[];
  score?: number;
  remote: boolean;
  employmentType: 'permanent';
  sourceUrl?: string;
};

export type ChatMessage = {
  role: 'user' | 'model'; // Vertex AI uses 'model' for assistant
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

export type EventLogInput = {
    type: string;
    payload: Record<string, any>;
}
