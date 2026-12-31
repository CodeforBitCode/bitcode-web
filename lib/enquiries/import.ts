import { z } from "zod/v4";
import { enquirySubmissionSchema } from "./validation";

export const importLimit = 500;
export const importSchema = z
  .array(enquirySubmissionSchema)
  .min(1)
  .max(importLimit);
