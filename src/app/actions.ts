'use server';

import { functions } from '@/lib/firebase';
import { httpsCallable } from 'firebase/functions';
import { type Job } from '@/lib/jobs';
import { 
  type UserProfile, 
  type ProfileIntakeInput, 
  type ProfileIntakeOutput,
  type ApplyToJobInput,
  type MarkMatchedInput,
  type Application,
  type EventLogInput
} from '@/lib/types';

// Define HttpsCallable functions for each backend function
const processIntake = httpsCallable<ProfileIntakeInput, ProfileIntakeOutput>(functions, 'processIntake');
const getJobs = httpsCallable<UserProfile, Job[]>(functions, 'getJobMatches');
const apply = httpsCallable<ApplyToJobInput, { success: boolean }>(functions, 'applyToJob');
const markMatched = httpsCallable<MarkMatchedInput, { success: boolean }>(functions, 'adminAction-markMatched');
const getAdminJobs = httpsCallable<void, Job[]>(functions, 'getAdminJobs');
const getAdminApplications = httpsCallable<void, Application[]>(functions, 'getAdminApplications');
const updateJob = httpsCallable<Partial<Job> & {id: string}, { success: boolean }>(functions, 'updateJob');
const log = httpsCallable<EventLogInput, { success: boolean }>(functions, 'logEvent');
const whoamiCallable = httpsCallable<void, { providerId: string, email?: string, uid?: string }>(functions, 'whoami');

// Exported server actions that call the backend functions
export async function runProfileIntake(input: ProfileIntakeInput): Promise<ProfileIntakeOutput> {
  const result = await processIntake(input);
  return result.data;
}

export async function getRecommendedJobs(profile: UserProfile): Promise<Job[]> {
    const result = await getJobs(profile);
    return result.data;
}

export async function applyToJob(input: ApplyToJobInput): Promise<{ success: boolean }> {
    const result = await apply(input);
    return result.data;
}

export async function adminMarkMatched(input: MarkMatchedInput): Promise<{ success: boolean }> {
    const result = await markMatched(input);
    return result.data;
}

export async function fetchAdminJobs(): Promise<Job[]> {
    const result = await getAdminJobs();
    return result.data;
}

export async function fetchAdminApplications(): Promise<Application[]> {
    const result = await getAdminApplications();
    return result.data;
}

export async function updateAdminJob(job: Partial<Job> & {id: string}): Promise<{ success: boolean }> {
    const result = await updateJob(job);
    return result.data;
}

export async function logEvent(input: EventLogInput) {
    try {
        await log(input);
    } catch(e) {
        // Don't block user flow if event logging fails
        console.warn("Event logging failed", e)
    }
}

export async function whoami() {
    const result = await whoamiCallable();
    return result.data;
}
