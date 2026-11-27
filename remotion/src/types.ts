import { z } from "zod";

export const CaptionSchema = z.object({ text: z.string(), startMs: z.number(), endMs: z.number() });
export type Caption = z.infer<typeof CaptionSchema>;

export const ShortVideoPropsSchema = z.object({
  clipSrc: z.string(),
  captions: z.array(CaptionSchema),
  hookLine1: z.string().optional().default(""),
  hookLine2: z.string().optional().default(""),
  durationInSeconds: z.number(),
  // ponytail: marca/presets se validan al componer (estilo.ts), no con zod
  marca: z.record(z.unknown()),
  presets: z.array(z.record(z.unknown())),
});
export type ShortVideoProps = z.infer<typeof ShortVideoPropsSchema>;
