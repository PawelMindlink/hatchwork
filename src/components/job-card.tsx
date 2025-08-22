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

type JobCardProps = {
  job: Job;
  onRemove: (jobId: string) => void;
};

export function JobCard({ job, onRemove }: JobCardProps) {
  const [isSkipped, setIsSkipped] = useState(false);

  const handleSkip = () => {
    setIsSkipped(true);
    setTimeout(() => onRemove(job.id), 300);
  };
  
  const handleApply = (email: string) => {
    console.log(`Applying to ${job.title} with email ${email}`);
    handleSkip();
  }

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
          <span>{job.salary}</span>
        </div>
        {job.reason && (
          <div className="flex items-start text-sm text-primary">
            <Sparkles className="w-4 h-4 mr-2 mt-0.5 flex-shrink-0" />
            <span className="font-medium">{job.reason}</span>
          </div>
        )}
        <div className="flex flex-wrap gap-2 pt-2">
            {job.tags.slice(0, 3).map(tag => <Badge key={tag} variant="secondary">{tag}</Badge>)}
        </div>
      </CardContent>
      <CardFooter className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={handleSkip}>
          <XCircle className="w-4 h-4 mr-2" />
          Skip
        </Button>
        <ApplyDialog onApply={handleApply} jobTitle={job.title}/>
      </CardFooter>
    </Card>
  );
}

function ApplyDialog({ onApply, jobTitle }: { onApply: (email: string) => void, jobTitle: string }) {
  const [email, setEmail] = useState('');
  const [open, setOpen] = useState(false);
  const { toast } = useToast();

  const handleSubmit = () => {
    if (email.match(/^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/)) {
      onApply(email);
      toast({
        title: "Application Sent!",
        description: `Your application for ${jobTitle} has been submitted.`,
      });
      setOpen(false);
    } else {
        toast({
            title: "Invalid Email",
            description: "Please enter a valid email address.",
            variant: "destructive"
        })
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button className="bg-accent hover:bg-accent/90 text-accent-foreground">
          <CheckCircle className="w-4 h-4 mr-2" />
          Apply
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Apply for {jobTitle}</AlertDialogTitle>
          <AlertDialogDescription>
            Enter your email to apply. We'll use this to track your applications and keep you updated.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Input 
          type="email" 
          placeholder="your.email@example.com" 
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleSubmit} disabled={!email}>Submit Application</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
