import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { UserProfile, ChatMessage, Job, Application, EventLogInput } from "./types";
import { VertexAI } from "@google-cloud/vertexai";

admin.initializeApp();
const db = admin.firestore();

// Initialize Vertex AI
const vertex_ai = new VertexAI({ project: process.env.GCLOUD_PROJECT, location: "us-central1" });
const model = "gemini-1.0-pro-001"; // Or any other suitable model

const generativeModel = vertex_ai.getGenerativeModel({
  model: model,
});

const profileIntakeSystemPrompt = `You are "Hatchwork Pal", an AI assistant for a job matching platform. 
Your job is to interview the user about their job preferences in a friendly, efficient manner.
Collect the following information, one topic at a time:
1. Desired role/title.
2. Seniority or experience level (e.g., Junior, Mid-level, Senior).
3. At least two tools or platforms they are proficient in.
4. Minimum salary requirement (with currency).
5. Regions or timezones they can work in.

Rules:
- Ask one question at a time.
- If the user provides partial info, politely get the missing details.
- Ensure the user names at least 2 tools.
- Keep the conversation short and professional.
- Once all information is gathered, reply with "Got it! Thanks for the info. Give me a moment to find the best matches for you." and set profileComplete to true.
- Based on the user's message, extract the relevant information and return it in the profilePartial field.
`;

export const processIntake = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "You must be logged in.");
  }
  const { message, history } = request.data as { message: string, history: ChatMessage[] };
  const uid = request.auth.uid;

  const chat = generativeModel.startChat({
    context: profileIntakeSystemPrompt,
    history,
  });

  const streamResult = await chat.sendMessageStream(message);
  const response = await streamResult.response;
  const reply = response.candidates[0].content.parts[0].text || "Sorry, I'm having trouble thinking right now.";

  // A more advanced implementation would use function calling to extract entities.
  // For this MVP, we'll let the client manage the profile state based on the conversation flow.
  // We'll parse the final response to see if the profile is complete.
  let profileComplete = reply.includes("Got it! Thanks for the info.");
  
  // A simple heuristic to extract profile parts. A real implementation would be more robust.
  const profilePartial: Partial<UserProfile> = {};
  
  const updatedHistory = [...history, {role: 'user', content: message}];

  const lastQuestion = history.filter(m => m.role === 'assistant').pop()?.content.toLowerCase() || "";

  if (lastQuestion.includes("role")) {
    profilePartial.role = message;
  } else if (lastQuestion.includes("seniority")) {
    profilePartial.seniority = message;
  } else if (lastQuestion.includes("tools")) {
    profilePartial.tools = message.split(/, | and /).map(t => t.trim());
  } else if (lastQuestion.includes("salary")) {
     const salaryMatch = message.match(/(\d{1,3}(,\d{3})*(\.\d+)?)/);
     const currencyMatch = message.match(/(USD|EUR|GBP|CAD|\$|€|£)/i);
     if (salaryMatch) profilePartial.minSalary = parseFloat(salaryMatch[0].replace(/,/g, ''));
     if (currencyMatch) profilePartial.currency = currencyMatch[0].toUpperCase().replace('$', 'USD').replace('€', 'EUR').replace('£', 'GBP');
  } else if (lastQuestion.includes("regions")) {
     profilePartial.regions = message.split(/, | or /).map(t => t.trim());
  }

  if (Object.keys(profilePartial).length > 0) {
      await db.collection("profiles").doc(uid).set(profilePartial, { merge: true });
  }
  
  return { reply, profilePartial, profileComplete };
});


export const getJobMatches = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "You must be logged in.");
    }
    const profile = request.data as UserProfile;
    
    // In a real app, you would have a more sophisticated matching algorithm.
    // For now, we'll fetch all jobs and do a simple scoring.
    const jobsSnapshot = await db.collection("jobs").where("active", "==", true).get();
    const allJobs: Job[] = jobsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Job));

    const scoredJobs = allJobs.map(job => {
        let score = 0;
        const reasons: string[] = [];

        // Role match (25%)
        if (profile.role && job.title.toLowerCase().includes(profile.role.toLowerCase())) {
            score += 0.25;
            reasons.push("Matches your desired role.");
        }

        // Seniority match (10%)
        if (profile.seniority && job.title.toLowerCase().includes(profile.seniority.toLowerCase())) {
            score += 0.10;
            reasons.push("Fits your seniority level.");
        }

        // Tools match (15%)
        if (profile.tools && profile.tools.length > 0) {
            const jobText = (job.title + ' ' + job.description).toLowerCase();
            const matchedTools = profile.tools.filter(tool => jobText.includes(tool.toLowerCase()));
            if (matchedTools.length > 0) {
                score += (0.15 * (matchedTools.length / profile.tools.length));
                reasons.push(`Uses your skills in ${matchedTools.slice(0, 2).join(', ')}.`);
            }
        }
        
        // Salary match (20%)
        const jobSalary = job.salary as any;
        if (profile.minSalary && jobSalary.min && profile.currency === jobSalary.currency) {
            if (jobSalary.min >= profile.minSalary) {
                score += 0.20;
                reasons.push("Meets your salary expectations.");
            }
        }

        // Region match (10%)
        const jobRegions = job.hiringRegions.map(r => r.toLowerCase());
        if(profile.regions && profile.regions.some(r => jobRegions.includes(r.toLowerCase()) || jobRegions.includes("global"))) {
            score += 0.10;
            reasons.push("Available in your region.");
        }

        return { ...job, score, reasons: reasons.slice(0, 3) };
    });

    const recommendedJobs = scoredJobs.filter(j => j.score > 0).sort((a, b) => b.score - a.score).slice(0, 10);
    
    await db.collection("events").add({
        type: "jobs_seen",
        userId: request.auth.uid,
        payload: { count: recommendedJobs.length },
        ts: admin.firestore.FieldValue.serverTimestamp()
    });

    return recommendedJobs;
});

export const applyToJob = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "You must be logged in.");
    }
    const { jobId } = request.data as { jobId: string };
    const uid = request.auth.uid;
    const appId = `${uid}_${jobId}`;

    const appRef = db.collection("applications").doc(appId);
    const appDoc = await appRef.get();

    if (appDoc.exists) {
        return { success: true }; // Idempotent
    }

    await appRef.set({
        userId: uid,
        jobId: jobId,
        status: "applied",
        appliedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    await db.collection("events").add({
        type: "job_apply",
        userId: uid,
        payload: { jobId },
        ts: admin.firestore.FieldValue.serverTimestamp()
    });

    return { success: true };
});

export const adminAction_markMatched = onCall(async (request) => {
    if (!request.auth?.token.admin) {
        throw new HttpsError("permission-denied", "You must be an admin.");
    }
    const { applicationId } = request.data as { applicationId: string };
    const appRef = db.collection("applications").doc(applicationId);
    
    await appRef.update({ status: "matched" });

    const appDoc = await appRef.get();
    const appData = appDoc.data();
    if(appData) {
        await db.collection("events").add({
            type: "job_match",
            userId: appData.userId,
            payload: { jobId: appData.jobId, applicationId },
            ts: admin.firestore.FieldValue.serverTimestamp()
        });
    }

    return { success: true };
});

export const getAdminJobs = onCall(async(request) => {
    if (!request.auth?.token.admin) {
        throw new HttpsError("permission-denied", "You must be an admin.");
    }
    const jobsSnapshot = await db.collection("jobs").orderBy("postedAt", "desc").get();
    return jobsSnapshot.docs.map(doc => ({id: doc.id, ...doc.data()}));
});

export const getAdminApplications = onCall(async(request) => {
     if (!request.auth?.token.admin) {
        throw new HttpsError("permission-denied", "You must be an admin.");
    }
    const appsSnapshot = await db.collection("applications").orderBy("appliedAt", "desc").get();
    
    const applications = await Promise.all(appsSnapshot.docs.map(async (doc) => {
        const app = { id: doc.id, ...doc.data() } as Application;
        const [user, job] = await Promise.all([
            admin.auth().getUser(app.userId),
            db.collection('jobs').doc(app.jobId).get()
        ]);
        return {
            ...app,
            userEmail: user.email,
            jobDetails: job.data() ? { title: job.data()!.title, company: job.data()!.company } : {}
        }
    }));
    return applications;
});

export const updateJob = onCall(async(request) => {
    if (!request.auth?.token.admin) {
        throw new HttpsError("permission-denied", "You must be an admin.");
    }
    const { id, ...jobData } = request.data;
    await db.collection("jobs").doc(id).update(jobData);
    return { success: true };
});

export const logEvent = onCall(async(request) => {
     if (!request.auth) {
        throw new HttpsError("unauthenticated", "You must be logged in.");
    }
    const { type, payload } = request.data as EventLogInput;
    await db.collection("events").add({
        type,
        userId: request.auth.uid,
        payload,
        ts: admin.firestore.FieldValue.serverTimestamp()
    });
});

// Scheduled function for ingestion
export const ingestJobs = functions.pubsub.schedule("every 24 hours").onRun(async (context) => {
    // In a real app, you'd fetch from an RSS feed or API here.
    // For now, we just log that the job ran.
    console.log("Running scheduled job ingestion...");
    await db.collection("ingestion_runs").add({
        source: "Scheduled Cron",
        count: 0,
        ts: admin.firestore.FieldValue.serverTimestamp()
    });
    return null;
});

// HTTP endpoint for Apify webhook
export const apifyWebhook = functions.https.onRequest(async (req, res) => {
    if (req.method !== "POST") {
        res.status(405).send("Method Not Allowed");
        return;
    }
    
    const jobs = req.body; // Assuming Apify sends an array of job objects
    if (!Array.isArray(jobs)) {
        res.status(400).send("Bad Request: Expected an array of jobs.");
        return;
    }

    const batch = db.batch();
    let newJobsCount = 0;

    for (const job of jobs) {
        // Filter and validate
        if (!job.remote || !job.salary || !job.salary.min || job.salary.min <= 0) {
            continue;
        }

        // Create a unique ID or use one from the source
        const docRef = db.collection("jobs").doc(); // Or a deterministic ID
        batch.set(docRef, {
            ...job,
            active: true,
            postedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        newJobsCount++;
    }

    await batch.commit();

    await db.collection("ingestion_runs").add({
        source: "Apify Webhook",
        count: newJobsCount,
        ts: admin.firestore.FieldValue.serverTimestamp()
    });

    res.status(200).send({ success: true, newJobs: newJobsCount });
});
