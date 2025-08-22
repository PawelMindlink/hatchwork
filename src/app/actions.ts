'use server';

import { profileIntake, type ProfileIntakeInput, type ProfileIntakeOutput } from '@/ai/flows/profile-intake';

export async function runProfileIntake(input: ProfileIntakeInput): Promise<ProfileIntakeOutput> {
  return profileIntake(input);
}
