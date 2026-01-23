
import { GoogleGenAI, Type } from "@google/genai";
import { ImageCategory, ProductData } from "./types";

// Interface for the product analysis result from Gemini
export interface ProductAnalysis {
  name: string;
  summary: string;
  features: string[];
  visualDescription: string;
}

// Analyze product info and extract key features using Gemini 3 Flash
export const analyzeProduct = async (productInfo: string): Promise<ProductAnalysis> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Analyze this Shopee product description and name. Extract 3-5 key selling points (features) and a concise visual description of the product for image generation. 
    Product Info: ${productInfo}
    Return as JSON with keys: "name", "summary", "features" (array of strings), "visualDescription".`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          summary: { type: Type.STRING },
          features: { type: Type.ARRAY, items: { type: Type.STRING } },
          visualDescription: { type: Type.STRING }
        },
        required: ["name", "summary", "features", "visualDescription"]
      }
    }
  });

  // Ensure we return a typed object from JSON response
  const text = response.text || "{}";
  return JSON.parse(text) as ProductAnalysis;
};

// Generate product images using Gemini 2.5 Flash Image model
export const generateProductImage = async (
  category: ImageCategory,
  productData: ProductData,
  style: string
): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  let promptSuffix = "";
  switch (category) {
    case ImageCategory.COVER:
      promptSuffix = `A professional commercial product photography cover in ${style} style. High contrast, clean lighting, centered product, e-commerce catalog look. 8k resolution, photorealistic.`;
      break;
    case ImageCategory.INFOGRAPHIC:
      promptSuffix = `A product infographic showing the product with 3 icons representing these features: ${productData.features.join(", ")}. Minimalist background, professional marketing layout.`;
      break;
    case ImageCategory.CLOSE_UP:
      promptSuffix = `Macro extreme close-up shot of the product focusing on its material texture, stitching, and high-quality details. Soft bokeh background, professional studio lighting.`;
      break;
    case ImageCategory.LIFESTYLE_A:
      promptSuffix = `Lifestyle photography of the product being used by a person inside a cozy home environment. Warm natural light coming through a window, realistic living room or kitchen setting.`;
      break;
    case ImageCategory.LIFESTYLE_B:
      promptSuffix = `Lifestyle photography of the product in an outdoor nature setting (park, garden, or beach). Bright sunny day, organic textures, adventurous and fresh feel.`;
      break;
    case ImageCategory.LIFESTYLE_C:
      promptSuffix = `Lifestyle photography of the product in a professional urban or office setting. Modern architecture, clean lines, corporate or city background, sophisticated lighting.`;
      break;
    case ImageCategory.SIZE_CHART:
      promptSuffix = `A product size comparison shot. The product placed next to a common object like a smartphone or held in a human hand for scale. Clear visibility of dimensions.`;
      break;
    case ImageCategory.SOCIAL_PROOF:
      promptSuffix = `A scene showing the product nicely packaged as received by a customer, with a warm, authentic aesthetic. Suggesting high quality and customer satisfaction.`;
      break;
    case ImageCategory.TUTORIAL:
      promptSuffix = `A clean visual guide or step-by-step arrangement showing how to use the product or what items come in the box as gifts. Organized and clear.`;
      break;
  }

  const prompt = `Generate a new ${category} image. Product: ${productData.name}. Description: ${productData.description}. Style requirements: ${promptSuffix}. Use the provided source images to ensure the product looks accurate and consistent.`;

  // Filter and format images for multimodal input (Ensuring we only send base64 data)
  const imageParts = productData.images
    .filter(img => img && img.includes('base64'))
    .slice(0, 3) // Limit to 3 images to manage payload size
    .map(img => {
      const parts = img.split(',');
      const mimePart = parts[0];
      const dataPart = parts[1];
      const mimeType = mimePart.match(/:(.*?);/)?.[1] || 'image/png';
      return {
        inlineData: {
          data: dataPart,
          mimeType: mimeType
        }
      };
    });

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        ...imageParts,
        { text: prompt }
      ],
    },
    config: {
      imageConfig: {
        aspectRatio: "1:1"
      }
    }
  });

  // Extract the generated image from parts
  if (response.candidates && response.candidates[0]?.content?.parts) {
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
  }

  throw new Error("Failed to generate image");
};
