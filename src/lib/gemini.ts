import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function simulateExecution(code: string, language: string) {
  const model = "gemini-3-flash-preview";
  const imageModel = "gemini-2.5-flash-image";
  
  // Check if code contains graphics-related keywords
  const lowercaseCode = code.toLowerCase();
  const isGraphics = lowercaseCode.includes('gl') || 
                    lowercaseCode.includes('glut') || 
                    lowercaseCode.includes('graphics.h') || 
                    lowercaseCode.includes('sdl') || 
                    lowercaseCode.includes('sfml') ||
                    lowercaseCode.includes('canvas') ||
                    lowercaseCode.includes('getcontext') ||
                    lowercaseCode.includes('pygame') ||
                    lowercaseCode.includes('turtle') ||
                    lowercaseCode.includes('pyopengl') ||
                    lowercaseCode.includes('javafx') ||
                    lowercaseCode.includes('swing') ||
                    lowercaseCode.includes('awt');

  const response = await ai.models.generateContent({
    model,
    contents: `Simulate the execution of the following ${language} code. 
    Provide the exact output that would appear in a standard console/terminal.
    If there are errors, provide the error message as it would appear.
    Only return the output text, nothing else.
    
    Code:
    \`\`\`${language}
    ${code}
    \`\`\``,
    config: {
      temperature: 0,
    }
  });

  let output = response.text || "No output.";
  let imageUrl: string | undefined;

  if (isGraphics) {
    // Generate a visual representation of the graphics code
    const imageResponse = await ai.models.generateContent({
      model: imageModel,
      contents: {
        parts: [
          {
            text: `Generate a high-quality screenshot of a window showing the visual output of this ${language} graphics code. 
            The window should look like a standard OpenGL/GLUT or graphics window on a desktop.
            The code is:
            \`\`\`${language}
            ${code}
            \`\`\``,
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "4:3",
          imageSize: "1K"
        }
      }
    });

    for (const part of imageResponse.candidates[0].content.parts) {
      if (part.inlineData) {
        imageUrl = `data:image/png;base64,${part.inlineData.data}`;
        break;
      }
    }
  }

  return { output, imageUrl };
}
