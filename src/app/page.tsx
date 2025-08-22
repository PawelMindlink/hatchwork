'use client';

import { useState } from 'react';
import { ProfileIntakeChat } from '@/components/profile-intake-chat';
import { JobBoard } from '@/components/job-board';
import { Logo } from '@/components/logo';
import { type Job, getRecommendedJobs } from '@/lib/jobs';

export type UserProfile = {
  desiredRole?: string;
  yearsOfExperience?: number;
  skills?: string[];
  [key: string]: any;
};

export default function Page() {
  const [profile, setProfile] = useState<UserProfile>({});
  const [isProfileComplete, setIsProfileComplete] = useState(false);
  const [recommendedJobs, setRecommendedJobs] = useState<Job[]>([]);

  const handleProfileComplete = (finalProfile: UserProfile) => {
    setProfile(finalProfile);
    const jobs = getRecommendedJobs(finalProfile);
    setRecommendedJobs(jobs);
    setIsProfileComplete(true);
  };

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <header className="p-4 sm:p-6 sticky top-0 bg-background/80 backdrop-blur-sm z-10 border-b">
        <div className="container mx-auto flex items-center gap-3">
          <Logo />
          <h1 className="text-2xl font-headline font-bold text-primary">Hatchwork</h1>
        </div>
      </header>
      <main className="flex-1 flex flex-col items-center p-4 sm:p-6">
        <div className="container mx-auto w-full">
          {!isProfileComplete ? (
            <ProfileIntakeChat onComplete={handleProfileComplete} />
          ) : (
            <JobBoard initialJobs={recommendedJobs} />
          )}
        </div>
      </main>
    </div>
  );
}
