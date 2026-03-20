import { generateObject } from "@rork-ai/toolkit-sdk";
import { z } from "zod";

import { createTRPCRouter, publicProcedure } from "../create-context";

const weeklyPlanSchema = z.object({
  summary: z.string(),
  weakAreas: z.array(z.string()),
  actions: z.array(z.string()),
  days: z.array(
    z.object({
      day: z.string(),
      focus: z.string(),
      duration: z.string(),
      topics: z.array(z.string()),
    }),
  ),
});

export const studyRouter = createTRPCRouter({
  health: publicProcedure.query(() => ({ ok: true, scope: "study" })),
  saveNote: publicProcedure
    .input(
      z.object({
        userId: z.string(),
        title: z.string(),
        content: z.string(),
      }),
    )
    .mutation(({ input }) => {
      return {
        success: true,
        noteId: `note-${input.userId}`,
        title: input.title,
      };
    }),
  generateTimetable: publicProcedure
    .input(
      z.object({
        extractedText: z.string().min(10),
      }),
    )
    .mutation(async ({ input }) => {
      console.log("[backend.study.generateTimetable] start", input.extractedText.slice(0, 120));

      const result = await generateObject({
        messages: [
          {
            role: "user",
            content:
              "You are an AI study planner. Analyze the uploaded syllabus, timetable or notes text and generate a structured weekly study timetable from Monday to Sunday. Keep the output realistic for a student, include focused subjects/topics and recommended duration per day. Input text: " +
              input.extractedText,
          },
        ],
        schema: weeklyPlanSchema,
      });

      return {
        success: true,
        ...result,
      };
    }),
});
