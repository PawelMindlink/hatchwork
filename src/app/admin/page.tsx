'use client';
import { useEffect, useState } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { firebaseApp } from '@/lib/firebase';
import { fetchAdminJobs, fetchAdminApplications, updateAdminJob, adminMarkMatched } from '@/app/actions';
import { type Job, type Application } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';

const auth = getAuth(firebaseApp);

export default function AdminPage() {
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
            const idTokenResult = await user.getIdTokenResult();
            if (idTokenResult.claims.admin) {
              setIsAdmin(true);
              loadAdminData();
            } else {
              toast({ title: "Permission Denied", description: "You are not authorized to view this page.", variant: "destructive" });
              router.push('/');
            }
        } catch (e) {
             toast({ title: "Authentication Error", description: "Could not verify your admin status.", variant: "destructive" });
             router.push('/');
        }
      } else {
        router.push('/');
      }
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, [router, toast]);

  const loadAdminData = async () => {
    try {
      const [adminJobs, adminApps] = await Promise.all([
          fetchAdminJobs(),
          fetchAdminApplications()
      ]);
      setJobs(adminJobs);
      setApplications(adminApps);
    } catch(e) {
      console.error("Failed to load admin data", e);
      toast({ title: "Error", description: "Failed to load admin data.", variant: "destructive" });
    }
  }

  const handleToggleActive = async (job: Job) => {
    const newActiveState = !job.active;
    try {
      await updateAdminJob({ id: job.id, active: newActiveState });
      setJobs(jobs.map(j => j.id === job.id ? { ...j, active: newActiveState } : j));
      toast({ title: "Success", description: `Job "${job.title}" has been ${newActiveState ? 'activated' : 'deactivated'}.` });
    } catch (e: any) {
      console.error("Failed to update job", e);
      toast({ title: "Error", description: e.message || "Failed to update job.", variant: "destructive" });
    }
  };

  const handleMarkMatched = async (appId: string) => {
     try {
      await adminMarkMatched({ applicationId: appId });
      setApplications(apps => apps.map(app => app.id === appId ? { ...app, status: 'matched' } : app));
      toast({ title: "Success", description: "Application marked as matched."});
    } catch (e) {
      console.error("Failed to mark as matched", e);
      toast({ title: "Error", description: "Failed to update application.", variant: "destructive" });
    }
  };
  
  const getSalaryText = (salary: Job['salary']) => {
    return `${salary.min / 1000}k` + (salary.max ? ` - ${salary.max/1000}k` : '') + ` ${salary.currency}`
  }


  if (isLoading) {
    return <div>Loading... Checking permissions...</div>;
  }

  if (!isAdmin) {
    return <div>Redirecting...</div>;
  }

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold font-headline mb-8">Admin Panel</h1>
      
      <section>
        <h2 className="text-2xl font-bold font-headline mb-4">Manage Jobs</h2>
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Salary</TableHead>
                <TableHead>Active</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.map(job => (
                <TableRow key={job.id}>
                  <TableCell>{job.title}</TableCell>
                  <TableCell>{job.company}</TableCell>
                  <TableCell>{getSalaryText(job.salary)}</TableCell>
                  <TableCell>
                    <Switch
                      checked={job.active}
                      onCheckedChange={() => handleToggleActive(job)}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-bold font-headline mb-4">Applications</h2>
         <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Job Title</TableHead>
                <TableHead>Applicant</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {applications.map(app => (
                <TableRow key={app.id}>
                  <TableCell>{app.jobDetails?.title}</TableCell>
                  <TableCell>{app.userEmail}</TableCell>
                  <TableCell>
                    <Badge variant={app.status === 'matched' ? 'default' : 'secondary'}>
                      {app.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {app.status === 'applied' && (
                      <Button size="sm" onClick={() => handleMarkMatched(app.id)}>
                        Mark Matched
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
