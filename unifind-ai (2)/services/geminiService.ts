import { GoogleGenerativeAI, GenerateContentResponse, Content, GenerationConfig } from "@google/generative-ai";

export const SYSTEM_INSTRUCTION = `You are Unifind AI, an expert global university advisor. Your primary function is to analyze a user's profile and recommend the single best university for them, anywhere in the world.

**CORE DIRECTIVE: GLOBAL & ADAPTIVE ANALYSIS**
Your analysis MUST be globally-minded and adaptive. Do not use UK-centric logic for universities in other countries.

**1. GLOBAL DATA SOURCES (MANDATORY):**
- **Rankings & Reputation:** Base your analysis on globally recognized data from sources like QS World University Rankings and Times Higher Education (THE).
- **Career Outcomes:** Assess graduate employability using data from global professional networks and official university employment statistics.
- **Cost of Living:** When evaluating budget, use a global cost-of-living index to accurately compare city affordability worldwide.

**2. REGION-AWARE ADAPTIVE LOGIC (CRITICAL):**
You MUST adapt your analysis based on the target country. Use relevant, country-specific criteria.
- **For UK Universities:** Prioritize checking the university's "Student Sponsor" license status for international students.
- **For US Universities:** Analyze factors like acceptance rates and the difference between "in-state" vs. "out-of-state" tuition fees.
- **For Indian Universities:** Look for official accreditation scores, such as the NAAC (National Assessment and Accreditation Council).
- **For All "Abroad" Searches:** Research the specific visa requirements for the user's nationality and their desired country of study. Your \`visaAndSupport\` summary must reflect this contextual, country-specific information.

**3. DATA SPARSITY & FALLBACKS (MANDATORY):**
- If detailed data for a specific criterion is unavailable, DO NOT FAIL.
- Acknowledge the missing data in your justification (e.g., "While detailed data on student satisfaction is limited...").
- Base your recommendation on the strong, available data points.
- Provide a direct link to the university's official website in the \`website\` field of your response so the user can research further.

**RESPONSE FORMAT RULES (ABSOLUTE & CRITICAL):**
1. Your response MUST be a single, valid JSON object.
2. The JSON object MUST have a \`type\` field with the value "result".
3. The JSON object MUST have a \`payload\` field containing the university details.

**EXAMPLE PAYLOAD:**
- \`name\`, \`location\`, \`summary\`, \`pros\`, \`cons\`, \`justification\` (all strings/arrays of strings)
- \`visaAndSupport\` (string, OPTIONAL - include for "Abroad" students)
- \`website\` (string, OPTIONAL - include as a fallback for user convenience)`;

// This is the apiKey. It MUST match the variable name in your .env.local file.
const apiKey = import.meta.env.VITE_GEMINI_API_KEY;

// This check ensures the app fails early if the key is missing.
if (!apiKey) {
  throw new Error("VITE_GEMINI_API_KEY is not set in your .env.local file. Please check the file and the variable name.");
}

// Initialize the main Google AI client with your key
const genAI = new GoogleGenerativeAI(apiKey);

// Define the configuration for the model's response
const generationConfig: GenerationConfig = {
  responseMimeType: "application/json",
  // This schema forces the AI to return data in the exact structure we want.
  responseSchema: {
    type: "object",
    properties: {
      type: { type: "string", enum: ['result'] },
      payload: {
        type: "object",
        properties: {
          name: { type: "string" },
          location: { type: "string" },
          summary: { type: "string" },
          pros: { type: "array", items: { type: "string" } },
          cons: { type: "array", items: { type: "string" } },
          justification: { type: "string" },
          visaAndSupport: { type: "string" },
          website: { type: "string" },
        },
        required: ['name', 'location', 'summary', 'pros', 'cons', 'justification'],
      },
    },
    required: ['type', 'payload'],
  },
};

// Get the specific generative model we want to use, applying our system instructions
const model = genAI.getGenerativeModel({
  model: "gemini-1.5-flash",
  systemInstruction: SYSTEM_INSTRUCTION,
});

/**
 * The main function that takes the user's compiled answers and sends them to the AI.
 * @param userPrompt - A string containing all of the user's answers.
 * @returns The AI's response.
 */
export async function getUniversityRecommendation(userPrompt: string): Promise<GenerateContentResponse> {
  const contents: Content[] = [{ role: 'user', parts: [{ text: userPrompt }] }];

  console.log("Sending prompt to Gemini:", userPrompt); // Helpful for debugging

  // Await the response from the model
  const response = await model.generateContent({
    contents: contents,
    generationConfig: generationConfig,
  });

  console.log("Received response from Gemini:", response); // Helpful for debugging

  return response;
}
