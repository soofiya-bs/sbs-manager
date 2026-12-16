import type { Tables } from "@/lib/supabase/database.types";

const CRITERIA = [
  ["concept_clarity", "Concept clarity"],
  ["implementation", "Implementation"],
  ["problem_solving", "Problem solving"],
  ["communication", "Communication"],
] as const;

export function ScorecardView({ scorecard, compact }: { scorecard: Tables<"review_scorecards">; compact?: boolean }) {
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap gap-2">
        {CRITERIA.map(([key, label]) => (
          <span key={key} className="bg-brand-50 text-brand-800 rounded-lg px-2.5 py-1">
            {label} <span className="font-semibold">{scorecard[key]}/5</span>
          </span>
        ))}
      </div>
      <p className="whitespace-pre-line">{scorecard.summary}</p>
      {!compact && scorecard.strengths && (
        <p className="whitespace-pre-line">
          <span className="font-medium">Strengths: </span>
          {scorecard.strengths}
        </p>
      )}
      {scorecard.improvements && (
        <p className="whitespace-pre-line">
          <span className="font-medium">To improve: </span>
          {scorecard.improvements}
        </p>
      )}
      {!scorecard.visible_to_student && <p className="text-muted text-xs">Not shared with the student.</p>}
    </div>
  );
}
