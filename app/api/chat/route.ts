import {
    convertToModelMessages,
    createUIMessageStream,
    JsonToSseTransformStream,
    smoothStream,
    streamText,
} from 'ai';
import { google } from '@ai-sdk/google';

export const maxDuration = 60;

export async function POST(req: Request) {
    const { id, message, selectedChatModel } = await req.json();
    const modelId = selectedChatModel || 'gemini-1.5-flash';

    const stream = createUIMessageStream({
        execute: ({ writer }) => {
            const result = streamText({
                model: google(modelId),
                messages: convertToModelMessages([message]),
                experimental_transform: smoothStream({ chunking: 'word' }),
            });

            result.consumeStream();
            writer.merge(result.toUIMessageStream({ sendReasoning: true }));
        },
        generateId: () => crypto.randomUUID(),
    });

    return new Response(stream.pipeThrough(new JsonToSseTransformStream()));
}