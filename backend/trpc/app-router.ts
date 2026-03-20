import { createTRPCRouter } from "./create-context";
import { studyRouter } from "./routes/study";

export const appRouter = createTRPCRouter({
  study: studyRouter,
});

export type AppRouter = typeof appRouter;
