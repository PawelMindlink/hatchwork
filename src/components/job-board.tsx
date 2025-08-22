'use client';

import { useState } from 'react';
import { type Job } from '@/lib/jobs';
import { JobCard } from './job-card';
import { getRecommendedJobs } from '@/app/actions';
import { type UserProfile } from '@/lib/types';
import { Button } from '@/components/ui/button';

type JobBoardProps = {
  initialJobs: Job[];
  profile: UserProfile;
};

export function JobBoard({ initialJobs, profile }: JobBoardProps) {
  const [jobs, setJobs] = useState(initialJobs);
  const [isLoading, setIsLoading] = useState(false);

  const handleRemoveJob = (jobId: string) => {
    setJobs((prevJobs) => prevJobs.filter((job) => job.id !== jobId));
  };

  const handleFindMore = async () => {
    setIsLoading(true);
    try {
      // Here you might add pagination or just fetch a new batch
      const newJobs = await getRecommendedJobs(profile);
      // Filter out jobs that are already being shown
      const currentJobIds = new Set(jobs.map(j => j.id));
      const filteredNewJobs = newJobs.filter(j => !currentJobIds.has(j.id));
      setJobs(prev => [...prev, ...filteredNewJobs]);
    } catch (error) {
      console.error("Failed to fetch more jobs", error);
    } finally {
      setIsLoading(false);
    }
  }
  
  return (
    <div className="w-full">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold font-headline text-primary">Your Recommended Jobs</h2>
        <p className="text-muted-foreground mt-2">Based on your profile, here are some roles you might like.</p>
      </div>
      
      {jobs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} onRemove={handleRemoveJob} />
            ))}
        </div>
      ) : (
        <div className="text-center py-16 px-6 bg-card rounded-lg shadow-lg max-w-md mx-auto">
          <h3 className="text-2xl font-bold font-headline">All Jobs Reviewed!</h3>
          <p className="text-muted-foreground mt-2">You've gone through all your recommendations. Check back later for new opportunities!</p>
          <Button onClick={handleFindMore} disabled={isLoading} className="mt-4">
            {isLoading ? "Searching..." : "Find More Jobs"}
          </Button>
        </div>
      )}
    </div>
  );
}
