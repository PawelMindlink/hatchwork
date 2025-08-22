import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { UserProfile, ChatMessage, Job, Application, EventLogInput } from "./types";
import { VertexAI } from "@google-cloud/vertexai";
import * as crypto from 'crypto';

admin.initializeApp();
const db = admin.firestore();

// Initialize Vertex AI
const vertex_ai = new VertexAI({ project: process.env.GCLOUD_PROJECT, location: "us-central1" });
const model = "gemini-1.5-flash-001";

const generativeModel = vertex_ai.getGenerativeModel({
  model: model,
  systemInstruction: {
    parts: [{
      text: `You are "Hatchwork Pal", an AI assistant for a job matching platform. 
Your job is to interview the user about their job preferences in a friendly, efficient manner.
Your goal is to collect all of the following information, one topic at a time:
- Desired role/title.
- Seniority or experience level (e.g., Junior, Mid-level, Senior).
- At least two tools or platforms they are proficient in.
- Minimum salary requirement (with currency).
- Regions or timezones they can work in.

Rules:
- Ask one question at a time.
- If the user provides partial info, politely get the missing details.
- Ensure the user names at least 2 tools.
- Keep the conversation short and professional.
- Once all information is gathered, reply with "Got it! Thanks for the info. Give me a moment to find the best matches for you." and call the 'finishConversation' function.
- Do not make up information. If the user's answer is ambiguous, ask for clarification.
- For salary, extract both the numeric value and the currency code (USD, EUR, GBP, PLN). Normalize symbols like $ to USD, € to EUR, £ to GBP.
`
    }],
    role: "model"
  },
  tools: [{
    functionDeclarations: [{
      name: "updateProfile",
      description: "Updates the user's job profile with the extracted information.",
      parameters: {
        type: "OBJECT",
        properties: {
          role: { type: "STRING", description: "The user's desired job role or title." },
          seniority: { type: "STRING", description: "The user's seniority or experience level (e.g., Junior, Mid-level, Senior)." },
          tools: { type: "ARRAY", description: "A list of tools or platforms the user is proficient in.", items: { type: "STRING" } },
          minSalary: { type: "NUMBER", description: "The user's minimum salary requirement." },
          currency: { type: "STRING", description: "The currency for the salary (e.g., USD, EUR, GBP, PLN)." },
          regions: { type: "ARRAY", description: "A list of regions or timezones the user can work in.", items: { type: "STRING" } },
        },
        required: []
      }
    },
    {
        name: "finishConversation",
        description: "Call this function when all required profile information has been collected.",
        parameters: {
            type: "OBJECT",
            properties: {}
        }
    }]
  }]
});


export const processIntake = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "You must be logged in.");
  }
  const { message, history } = request.data as { message: string, history: ChatMessage[] };
  const uid = request.auth.uid;

  const chat = generativeModel.startChat({
    history: history.map(h => ({...h, parts: [{text: h.content}]}))
  });

  const streamResult = await chat.sendMessageStream(message);
  const response = await streamResult.response;

  const toolCalls = response.candidates[0].content.parts.filter(part => part.functionCall);
  let profilePartial: Partial<UserProfile> = {};
  let profileComplete = false;

  if (toolCalls.length > 0) {
    const call = toolCalls[0].functionCall;
    if (call.name === 'updateProfile' && call.args) {
        profilePartial = call.args as Partial<UserProfile>;
        
        // Normalize currency
        if (typeof profilePartial.minSalary === 'string') {
             const salaryStr = profilePartial.minSalary.toLowerCase();
             const numMatch = salaryStr.match(/(\d{1,3}(,\d{3})*(\.\d+)?)/);
             if (numMatch) profilePartial.minSalary = parseFloat(numMatch[0].replace(/,/g, ''));
             
             if (salaryStr.includes('$') || salaryStr.includes('usd')) profilePartial.currency = 'USD';
             else if (salaryStr.includes('€') || salaryStr.includes('eur')) profilePartial.currency = 'EUR';
             else if (salaryStr.includes('£') || salaryStr.includes('gbp')) profilePartial.currency = 'GBP';
             else if (salaryStr.includes('pln')) profilePartial.currency = 'PLN';
        }

        if(Object.keys(profilePartial).length > 0) {
            await db.collection("profiles").doc(uid).set(profilePartial, { merge: true });
        }
    }
     if (call.name === 'finishConversation') {
        const userProfileDoc = await db.collection("profiles").doc(uid).get();
        const finalProfile = userProfileDoc.data() as UserProfile;
        // Final validation check
        if (finalProfile.role && finalProfile.seniority && finalProfile.tools && finalProfile.tools.length >= 2 && finalProfile.minSalary && finalProfile.currency && finalProfile.regions) {
            profileComplete = true;
        }
     }
  }
  
  const textPart = response.candidates[0].content.parts.find(part => part.text);
  const reply = textPart?.text || "Sorry, I'm having trouble thinking right now.";
  
  return { reply, profilePartial, profileComplete };
});


export const getJobMatches = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "You must be logged in.");
    }
    const profile = (await db.collection('profiles').doc(request.auth.uid).get()).data() as UserProfile;
    if (!profile) {
        throw new HttpsError('not-found', 'Profile not found.');
    }
    
    // In a real app, you would have a more sophisticated matching algorithm.
    // For now, we'll fetch all jobs and do a simple scoring.
    const jobsSnapshot = await db.collection("jobs").where("active", "==", true).get();
    
    const allJobs: Job[] = jobsSnapshot.docs
      .map(doc => ({ id: doc.id, ...doc.data() } as Job))
      // Pre-filter by salary and currency
      .filter(job => 
          job.salary.currency === profile.currency && 
          job.salary.min >= (profile.minSalary || 0)
      );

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
        
        // Salary match (20%) - Already pre-filtered, so all passing jobs get this score
        score += 0.20;
        reasons.push("Meets your salary expectations.");

        // Region match (10%)
        const jobRegions = job.hiringRegions.map(r => r.toLowerCase());
        if(profile.regions && profile.regions.some(r => jobRegions.includes(r.toLowerCase()) || jobRegions.includes("global"))) {
            score += 0.10;
            reasons.push("Available in your region.");
        }
        
        // Placeholder for English/AI and Values (15% + 5%)
        score += 0.15 + 0.05;

        return { ...job, score, reasons: reasons.slice(0, 3) };
    });

    const recommendedJobs = scoredJobs.filter(j => j.score > 0).sort((a, b) => b.score - a.score).slice(0, 10);
    
    await logEventInternal(request.auth.uid, {
        type: "jobs_seen",
        payload: { count: recommendedJobs.length },
    });

    return recommendedJobs;
});

export const applyToJob = onCall(async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "You must be logged in.");
    }
    if (request.auth.token.firebase.sign_in_provider === 'anonymous') {
        throw new HttpsError("failed-precondition", "auth/upgrade-required");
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

    await logEventInternal(uid, {
        type: "job_apply",
        payload: { jobId },
    });

    return { success: true };
});

export const adminAction_markMatched = onCall({
    enforceAppCheck: false, // Or true, depending on your needs
    }, async (request) => {
    if (request.auth?.token.admin !== true) {
        throw new HttpsError("permission-denied", "You must be an admin.");
    }
    const { applicationId } = request.data as { applicationId: string };
    const appRef = db.collection("applications").doc(applicationId);
    
    await appRef.update({ status: "matched" });

    const appDoc = await appRef.get();
    const appData = appDoc.data();
    if(appData) {
        await logEventInternal(appData.userId, {
            type: "job_match",
            payload: { jobId: appData.jobId, applicationId },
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
    const { id, ...jobData } = request.data as Partial<Job> & {id: string};

    // Validation guard
    if (jobData.active === true) {
      const currentData = (await db.collection("jobs").doc(id).get()).data() as Job;
      const dataToValidate = { ...currentData, ...jobData }; // merge for full validation
      if (!dataToValidate.salary || typeof dataToValidate.salary.min !== 'number' || dataToValidate.salary.min <= 0 || !dataToValidate.salary.currency) {
        throw new HttpsError("invalid-argument", "Cannot activate a job with an invalid salary.");
      }
    }

    await db.collection("jobs").doc(id).update(jobData);
    return { success: true };
});

async function logEventInternal(uid: string, event: EventLogInput) {
     await db.collection("events").add({
        ...event,
        userId: uid,
        ts: admin.firestore.FieldValue.serverTimestamp()
    });
}

export const logEvent = onCall(async(request) => {
     if (!request.auth) {
        throw new HttpsError("unauthenticated", "You must be logged in.");
    }
    const data = request.data as EventLogInput;
    await logEventInternal(request.auth.uid, data);
    return { success: true };
});

const doIngestion = async () => {
    // In a real app, you'd fetch from an RSS feed or API here.
    // For now, we just log that the job ran.
    console.log("Running scheduled job ingestion...");
    await db.collection("ingestion_runs").add({
        source: "Scheduled Cron",
        count: 0,
        ts: admin.firestore.FieldValue.serverTimestamp()
    });
    return null;
}

// Scheduled function for ingestion
export const ingestJobs = functions.pubsub.schedule("every 24 hours").onRun(doIngestion);

// Callable function for manual ingestion
export const ingestPullOnce = onCall(async(request) => {
    if (!request.auth?.token.admin) {
        throw new HttpsError("permission-denied", "You must be an admin.");
    }
    return await doIngestion();
});


// HTTP endpoint for Apify webhook
export const apifyWebhook = functions.https.onRequest(async (req, res) => {
    if (req.method !== "POST") {
        res.status(405).send("Method Not Allowed");
        return;
    }
    
    const jobs = req.body; 
    if (!Array.isArray(jobs)) {
        res.status(400).send("Bad Request: Expected an array of jobs.");
        return;
    }

    const batch = db.batch();
    let newJobsCount = 0;
    let droppedJobsCount = 0;
    const allowedCurrencies = ['USD', 'EUR', 'GBP', 'PLN'];

    for (const job of jobs) {
        // Filter and validate
        const salary = job.salary;
        if (!job.remote || !salary || typeof salary.min !== 'number' || salary.min <= 0 || !allowedCurrencies.includes(salary.currency) || !job.sourceUrl) {
            droppedJobsCount++;
            continue;
        }

        // Create a unique, deterministic ID
        const id = crypto.createHash('sha1').update(job.sourceUrl.toLowerCase()).digest('hex');
        const docRef = db.collection("jobs").doc(id);

        const docSnapshot = await docRef.get();
        const isNew = !docSnapshot.exists;

        const jobPayload: Partial<Job> = {
            ...job,
            active: true,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        };

        if (isNew) {
            jobPayload.postedAt = admin.firestore.FieldValue.serverTimestamp();
            newJobsCount++;
        }

        batch.set(docRef, jobPayload, { merge: true });
    }

    await batch.commit();

    await db.collection("ingestion_runs").add({
        source: "Apify Webhook",
        count: newJobsCount,
        dropped: droppedJobsCount,
        ts: admin.firestore.FieldValue.serverTimestamp()
    });

    res.status(200).send({ success: true, newJobs: newJobsCount, droppedJobs: droppedJobsCount });
});


// Auth helper functions
export const whoami = onCall((request) => {
    if (!request.auth) {
        return { providerId: 'anonymous' };
    }
    return {
        providerId: request.auth.token.firebase.sign_in_provider,
        email: request.auth.token.email,
        uid: request.auth.uid
    };
});
