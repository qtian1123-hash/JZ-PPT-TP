import { GoogleGenAI, Type } from "@google/genai";

/**
 * Converts a Blob/File to a Base64 string for the API
 */
const fileToGenerativePart = async (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      // Remove data url prefix (e.g. "data:image/jpeg;base64,")
      const base64Data = base64String.split(',')[1];
      resolve(base64Data);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

/**
 * Analyzes the image to determine the correct rotation based on text orientation.
 * Returns the degrees needed to rotate the image to be upright (0, 90, 180, 270).
 */
export const detectOrientation = async (file: File): Promise<number> => {
  // Check for API Key at runtime inside the function to avoid top-level crash
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.warn("Gemini API Key is missing. Skipping AI orientation detection.");
    return 0;
  }

  try {
    // Initialize client only when needed
    const ai = new GoogleGenAI({ apiKey });
    const base64Data = await fileToGenerativePart(file);

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: file.type || "image/jpeg",
              data: base64Data,
            },
          },
          {
            text: "Analyze the text direction in this image. Return a JSON object with a single field 'rotationNeeded'. The value should be one of [0, 90, 180, 270]. This value represents the degrees clockwise the image must be rotated to be readable and upright. If it is already upright, return 0.",
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            rotationNeeded: {
              type: Type.INTEGER,
              description: "Degrees clockwise to rotate: 0, 90, 180, or 270",
            },
          },
          required: ["rotationNeeded"],
        },
      },
    });

    const result = JSON.parse(response.text || "{}");
    // Ensure result is valid
    const rot = result.rotationNeeded;
    if ([0, 90, 180, 270].includes(rot)) {
      return rot;
    }
    return 0;

  } catch (error: any) {
    // Check for Quota Exceeded (429) or Resource Exhausted
    const isQuotaError = 
      error.status === 429 || 
      error.status === 'RESOURCE_EXHAUSTED' ||
      (error.message && (error.message.includes('429') || error.message.includes('RESOURCE_EXHAUSTED')));

    if (isQuotaError) {
      // Throw specific error so App.tsx can disable AI for the rest of the batch
      throw new Error("QUOTA_EXCEEDED");
    }

    console.error("Gemini Orientation Detection Error:", error);
    return 0; // Fallback to no rotation for other errors
  }
};