import { z } from 'zod';

/**
 * GeoMap question schema for validation
 */
export const geoMapQuestionSchema = z.object({
  answer: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  toleranceKm: z.number().min(0).max(10000).default(100),
  prompt: z.string().optional(),
  explanation: z.string().optional(),
});

/**
 * GeoMap submission schema for validation
 */
export const geoMapSubmissionSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  distanceKm: z.number().min(0),
  score: z.number().min(0).max(15),
});

export type GeoMapQuestion = z.infer<typeof geoMapQuestionSchema>;
export type GeoMapSubmission = z.infer<typeof geoMapSubmissionSchema>;
