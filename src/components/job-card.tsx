'use client';

import { useState } from 'react';
import { type Job } from '@/lib/jobs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MapPin, DollarSign, CheckCircle, XCircle, Sparkles } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Input } from './ui/input';
import { useToast } from '@/hooks/use-toast';
import { getAuth, linkWithCredential, EmailAuthProvider } from 'firebase/auth';
import { firebaseApp } from '@/lib/firebase';
import { applyToJob, logEvent, whoami } from '@/app/actions';

const auth = getAuth(firebaseApp);

type JobCardProps = {
  job: Job;
  onRemove: (jobId: string) => void;
};

export function JobCard({ job, onRemove }: JobCardProps) {
  const [isSkipped, setIsSkipped] = useState(false);
  const [isApplied, setIsApplied] = useState(false);

  const handleSkip = () => {
    setIsSkipped(true);
    logEvent({ type: 'job_pass', payload: { jobId: job.id } });
    setTimeout(() => onRemove(job.id), 300);
  };
  
  const handleApply = async () => {
    try {
      await applyToJob({ jobId: job.id });
      setIsApplied(true);
      logEvent({type: 'job_apply', payload: {jobId: job.id}})
      setTimeout(() => onRemove(job.id), 300);
      toast({
        title: "Application Sent!",
        description: `Your application for ${job.title} has been submitted.`,
      });
    } catch(error: any) {
        if(error.code === 'functions/failed-precondition' && error.details === 'auth/upgrade-required') {
            // This case is handled by the ApplyDialog showing the modal.
            // No toast needed here.
            return;
        }
      console.error("Apply failed", error);
      toast({
        title: "Application Failed",
        description: error.message || "There was an error submitting your application.",
        variant: "destructive"
      });
    }
  }

  const { toast } = useToast();
  
  const salaryText = ` ${job.salary.min/1000}k` + (job.salary.max ? ` - ${job.salary.max/1000}k` : '') + ` ${job.salary.currency}`

  return (
    <Card className={`transition-all duration-300 ${isSkipped ? 'opacity-0 scale-95' : 'opacity-100 scale-100'} flex flex-col`}>
      <CardHeader>
        <CardTitle className="font-headline text-lg">{job.title}</CardTitle>
        <CardDescription>{job.company}</CardDescription>
      </CardHeader>
      <CardContent className="flex-grow space-y-4">
        <div className="flex items-center text-sm text-muted-foreground">
          <MapPin className="w-4 h-4 mr-2" />
          <span>{job.location}</span>
        </div>
        <div className="flex items-center text-sm text-muted-foreground">
          <DollarSign className="w-4 h-4 mr-2" />
          <span>{salaryText}</span>
        </div>
         {job.reasons && job.reasons.length > 0 && (
          <div className="space-y-2 text-sm text-primary pt-2">
            <div className="flex items-start font-medium">
                <Sparkles className="w-4 h-4 mr-2 mt-0.5 flex-shrink-0" />
                <span>Why it's a match:</span>
            </div>
            <ul className="list-disc pl-8 space-y-1 text-muted-foreground">
              {job.reasons.map((reason, i) => <li key={i}>{reason}</li>)}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap gap-2 pt-2">
            {job.tags.slice(0, 3).map(tag => <Badge key={tag} variant="secondary">{tag}</Badge>)}
        </div>
      </CardContent>
      <CardFooter className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={handleSkip} disabled={isApplied}>
          <XCircle className="w-4 h-4 mr-2" />
          Skip
        </Button>
        <ApplyDialog onApply={handleApply} jobTitle={job.title} isApplied={isApplied}/>
      </CardFooter>
    </Card>
  );
}

function ApplyDialog({ onApply, jobTitle, isApplied }: { onApply: () => Promise<void>, jobTitle: string, isApplied: boolean }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  
  const handleOpenChange = async (isOpen: boolean) => {
    if (isLoading) return;
    if (!isOpen) {
        setOpen(false);
        return;
    }
    
    // Check user auth status before deciding what to do
    try {
        const userStatus = await whoami();
        if (userStatus.providerId === 'anonymous') {
            // User is anonymous, show the upgrade dialog
            setOpen(true);
        } else {
            // User is already logged in, just apply directly
            setIsLoading(true);
            await onApply();
            setIsLoading(false);
        }
    } catch (e) {
        console.error("Failed to check user status", e);
        toast({ title: "Error", description: "Could not verify your session. Please try again.", variant: "destructive" });
    }
  }
  
  const handleSubmit = async () => {
    const user = auth.currentUser;
    if (!user || !user.isAnonymous) {
        // This should not happen if the dialog is shown correctly
        toast({ title: "Error", description: "You are not signed in anonymously.", variant: "destructive" });
        return;
    }

    if (!email.match(/^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/)) {
      toast({ title: "Invalid Email", description: "Please enter a valid email address.", variant: "destructive" });
      return;
    }
     if (password.length < 6) {
      toast({ title: "Invalid Password", description: "Password must be at least 6 characters.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      const credential = EmailAuthProvider.credential(email, password);
      await linkWithCredential(user, credential);
      // After linking, retry the application
      await onApply(); 
      setOpen(false);
    } catch (error: any) {
      toast({
        title: "Account Upgrade Failed",
        description: error.code === 'auth/email-already-in-use' 
          ? "An account with this email already exists. Please sign in." 
          : error.message || "Could not create your account.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        <Button className="bg-accent hover:bg-accent/90 text-accent-foreground" disabled={isApplied || isLoading}>
          {isApplied ? <><CheckCircle className="w-4 h-4 mr-2" />Applied</> : <><CheckCircle className="w-4 h-4 mr-2" />Apply</>}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Apply for {jobTitle}</AlertDialogTitle>
          <AlertDialogDescription>
            Create an account to apply. We'll use your email to track your applications and keep you updated.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-4">
          <Input 
            type="email" 
            placeholder="your.email@example.com" 
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input 
            type="password" 
            placeholder="Create a password" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleSubmit} disabled={isLoading || !email || !password}>
            {isLoading ? 'Applying...' : 'Submit Application'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
