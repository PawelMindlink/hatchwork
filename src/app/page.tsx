'use client';

import { useState, useEffect } from 'react';
import { getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { ProfileIntakeChat } from '@/components/profile-intake-chat';
import { JobBoard } from '@/components/job-board';
import { Logo } from '@/components/logo';
import { type Job } from '@/lib/jobs';
import { firebaseApp } from '@/lib/firebase';
import { getRecommendedJobs } from '@/app/actions';
import { type UserProfile } from '@/lib/types';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

const auth = getAuth(firebaseApp);

export default function Page() {
  const [profile, setProfile] = useState<UserProfile>({});
  const [isProfileComplete, setIsProfileComplete] = useState(false);
  const [recommendedJobs, setRecommendedJobs] = useState<Job[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      if (!user) {
        signInAnonymously(auth).catch((error) => {
          console.error("Anonymous sign-in failed", error);
        });
      }
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleProfileComplete = async (finalProfile: UserProfile) => {
    setProfile(finalProfile);
    setIsLoading(true);
    try {
      const jobs = await getRecommendedJobs(finalProfile);
      setRecommendedJobs(jobs);
      setIsProfileComplete(true);
    } catch (error) {
      console.error("Failed to get recommended jobs:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = () => {
    auth.signOut();
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <header className="p-4 sm:p-6 sticky top-0 bg-background/80 backdrop-blur-sm z-10 border-b">
        <div className="container mx-auto flex items-center justify-between gap-3">
           <div className="flex items-center gap-3">
            <Logo />
            <h1 className="text-2xl font-headline font-bold text-primary">Hatchwork</h1>
          </div>
           <div className="flex items-center gap-4">
            {user && !user.isAnonymous && <Button variant="ghost" onClick={handleSignOut}>Sign Out</Button>}
            <Link href="/admin">
              <Button variant="outline">Admin</Button>
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1 flex flex-col items-center p-4 sm:p-6">
        <div className="container mx-auto w-full">
          {isLoading ? (
            <p>Loading...</p>
          ) : !isProfileComplete ? (
            <ProfileIntakeChat onComplete={handleProfileComplete} />
          ) : (
            <JobBoard initialJobs={recommendedJobs} profile={profile} />
          )}
        </div>
      </main>
    </div>
  );
}
