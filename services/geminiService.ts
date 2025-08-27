/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import { GoogleGenAI, GenerateContentResponse, Modality } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });

// Helper function to convert a File object to a Gemini API Part
const fileToPart = async (file: File): Promise<{ inlineData: { mimeType: string; data: string; } }> => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = error => reject(error);
    });
    
    const arr = dataUrl.split(',');
    if (arr.length < 2) throw new Error("Invalid data URL");
    const mimeMatch = arr[0].match(/:(.*?);/);
    if (!mimeMatch || !mimeMatch[1]) throw new Error("Could not parse MIME type from data URL");
    
    const mimeType = mimeMatch[1];
    const data = arr[1];
    return { inlineData: { mimeType, data } };
};

const handleImageEditApiResponse = (
    response: GenerateContentResponse,
    context: string
): string => {
    if (response.promptFeedback?.blockReason) {
        const { blockReason, blockReasonMessage } = response.promptFeedback;
        const errorMessage = `Request was blocked. Reason: ${blockReason}. ${blockReasonMessage || ''}`;
        console.error(errorMessage, { response });
        throw new Error(errorMessage);
    }

    const imagePartFromResponse = response.candidates?.[0]?.content?.parts?.find(part => part.inlineData);

    if (imagePartFromResponse?.inlineData) {
        const { mimeType, data } = imagePartFromResponse.inlineData;
        console.log(`Received image data (${mimeType}) for ${context}`);
        return `data:${mimeType};base64,${data}`;
    }

    const finishReason = response.candidates?.[0]?.finishReason;
    if (finishReason && finishReason !== 'STOP') {
        const errorMessage = `Image generation for ${context} stopped unexpectedly. Reason: ${finishReason}. This often relates to safety settings.`;
        console.error(errorMessage, { response });
        throw new Error(errorMessage);
    }
    
    const textFeedback = response.text?.trim();
    const errorMessage = `The AI model did not return an image for the ${context}. ` + 
        (textFeedback ? `Feedback: "${textFeedback}"` : 'No additional feedback was provided.');
    console.error(errorMessage, { response });
    throw new Error(errorMessage);
};

export const generateTattooDesign = async (prompt: string): Promise<string[]> => {
    console.log(`Generating tattoo designs for prompt: "${prompt}"`);
    try {
        const response = await ai.models.generateImages({
            model: 'imagen-4.0-generate-001',
            prompt: `A clean, high-contrast, black and white tattoo design of: ${prompt}. The design should be suitable for a tattoo, with clear lines, on a plain white background.`,
            config: {
                numberOfImages: 4,
                outputMimeType: 'image/png',
                aspectRatio: '1:1',
            },
        });
        
        if (!response.generatedImages || response.generatedImages.length === 0) {
            throw new Error('The AI did not return any images.');
        }

        return response.generatedImages.map(img => {
            const base64ImageBytes: string = img.image.imageBytes;
            const mimeType = img.image.mimeType;
            return `data:${mimeType};base64,${base64ImageBytes}`;
        });

    } catch (error) {
        console.error('Error generating tattoo designs:', error);
        if (error instanceof Error) {
            throw new Error(`Failed to generate tattoo designs. ${error.message}`);
        }
        throw new Error('An unknown error occurred while generating tattoo designs.');
    }
};

export const performVirtualTryOn = async (userImage: File, tattooImage: File, bodyPart: string): Promise<string> => {
    console.log(`Performing virtual try-on on a ${bodyPart}`);
    const userImagePart = await fileToPart(userImage);
    const tattooImagePart = await fileToPart(tattooImage);

    const prompt = `
        You are a virtual tattoo artist. Your task is to realistically apply the provided tattoo design onto the user's photo.
        - The user wants the tattoo on their ${bodyPart}.
        - Analyze the user's photo to understand the lighting, shadows, skin texture, and curvature of the specified body part.
        - Place the tattoo design seamlessly onto the skin. The tattoo should wrap naturally around the contours of the body.
        - Match the lighting of the tattoo to the lighting in the user's photo, including shadows and highlights.
        - Blend the tattoo with the skin texture to make it look like a real tattoo, not just a sticker.
        - Do not change the user's photo in any other way. Only add the tattoo.
        - The final output must be only the edited image.
    `;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image-preview',
        contents: {
            parts: [
                userImagePart,
                tattooImagePart,
                { text: prompt },
            ],
        },
        config: {
            responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
    });

    return handleImageEditApiResponse(response, 'virtual try-on');
};

export const applyImageAdjustment = async (image: File, prompt: string): Promise<string> => {
    console.log(`Applying image adjustment with prompt: "${prompt}"`);
    const imagePart = await fileToPart(image);

    const fullPrompt = `
        You are a professional photo editor. Apply the following adjustment to the image: "${prompt}".
        - The adjustment should look realistic and high-quality.
        - Do not add any text or watermarks to the image.
        - The final output must be only the edited image.
    `;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image-preview',
        contents: {
            parts: [
                imagePart,
                { text: fullPrompt },
            ],
        },
        config: {
            responseModalities: [Modality.IMAGE, Modality.TEXT],
        },
    });
    
    return handleImageEditApiResponse(response, 'image adjustment');
};
