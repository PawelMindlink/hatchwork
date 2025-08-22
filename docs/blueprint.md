# **App Name**: Hatchwork

## Core Features:

- Profile Intake Chatbot: AI-powered chat to collect job seeker's role preferences and experience using Vertex AI, functioning as a tool to extract structured information and update profile.
- Job Card Display: Clean display of scraped jobs with the title, location, salary and Apply/Skip buttons to allow one-click application or removal.
- Automated job aggregation: Apify integration and automated daily scrapes to collect candidate-friendly roles that support salary transparency
- Email Authentication and Application: Apply an applicant to a given job using Email-only authentication to associate their activity, as well as deduplicate requests
- Job Recommendation Engine: Provide job recommendations sorted using a deterministic scoring function, including a reason why the job is applicable.
- Firebase Admin: Firebase Admin panel provides an administrative interface to track scraped results and mark matches between applicants and potential employers
- Minimal Metrics: Minimal funnel metrics that record chat conversions as well as match rate on applications

## Style Guidelines:

- Primary: #6200EE, providing authority and suggesting the LLM running the intake.
- Background: #E1D7F5 as the barely-there background; a calm canvas allowing each applicant's unique background to stand out
- Accent: #FF6F61, providing the user Apply CTA an active request to kickstart the recommendation flow
- Body font: 'Inter', a grotesque-style sans-serif font for clear and neutral text. Headline Font: 'Space Grotesk', a proportional sans-serif font that works well for impactful titles
- Line icons of various weights to depict various meanings that will be displayed in key action locations of the site.
- Minimalist layout, whitespace, line icons