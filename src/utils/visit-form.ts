/** The form that belongs to a visit: a first visit is a First Assessment, a follow-up is an Assessment. */
export function formKeyForVisit(visitType: string | null | undefined): 'firstAssessment' | 'assessment' | null {
  if (visitType === 'FIRST_VISIT') return 'firstAssessment';
  if (visitType === 'FOLLOW_UP') return 'assessment';
  return null;
}
