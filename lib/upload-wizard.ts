export type UploadStep = 1 | 2 | 3 | 4 | 5

/** Where the Upload Wizard reopens for a job. OCR never starts here: only the user starts it. */
export function resumeStep(job: { status: string; currentStep: number }): UploadStep {
  if (job.status === "uploaded" || job.status === "completed") return 1
  if (job.status === "awaiting_review") return job.currentStep === 4 ? 4 : 3
  return 2
}
